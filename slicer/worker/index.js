// The slicer's own Worker (printyours-slicer): one Durable Object that owns
// one container, so there's never more than one running or being billed.
//
// Only the main site's Worker reaches this, through a service binding; it has
// no public address (wrangler.jsonc). See slicer/README.md.
//
//   GET  /status                      -> { on, usage, limits }
//   GET  /result?sha256&type&...      -> an earlier answer, or 404
//   POST /slice?type&...              -> the file as the body, sliced now
import { DurableObject } from "cloudflare:workers";
import { LIMITS, ANSWER_SECONDS, IDLE_SECONDS, START_SECONDS, WORST_SECONDS, add, current, dayOf, hasRoom } from "./usage.js";

const MAX_BYTES = 90 * 1024 * 1024; // as MAX_FILE_MB in src/lib/limits.js
const KEEP_DAYS = 60; // how long answers are remembered
const json = (obj, status = 200) => Response.json(obj, { status });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// Raise this when slicer/profiles/ or the slicer change, so old answers go.
const VERSION = 1;

export default {
  fetch(request, env) {
    return env.SLICER.get(env.SLICER.idFromName("slicer")).fetch(request);
  },
};

export class Slicer extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.waiting = 0;
    this.last = Promise.resolve();
    ctx.storage.sql.exec("CREATE TABLE IF NOT EXISTS results (key TEXT PRIMARY KEY, answer TEXT NOT NULL, at INTEGER NOT NULL)");
    ctx.storage.sql.exec("CREATE TABLE IF NOT EXISTS visitors (day TEXT, who TEXT, n INTEGER NOT NULL, PRIMARY KEY (day, who))");
  }

  keyOf(sha256, q) {
    return [VERSION, sha256, q.get("type"), q.get("quality"), q.get("material"), Number(q.get("scale") || 1)].join("|");
  }

  remembered(key) {
    const row = this.ctx.storage.sql.exec("SELECT answer FROM results WHERE key = ?", key).toArray()[0];
    return row ? JSON.parse(row.answer) : null;
  }

  room() {
    return hasRoom(this.ctx.storage.kv.get("usage"), this.ctx.storage.kv.get("since") ?? null, Date.now());
  }

  async fetch(request) {
    const url = new URL(request.url);
    const q = url.searchParams;
    if (url.pathname === "/status") {
      return json({ on: this.room(), usage: current(this.ctx.storage.kv.get("usage"), Date.now()), limits: LIMITS });
    }
    if (url.pathname === "/result") {
      const found = this.remembered(this.keyOf(q.get("sha256"), q));
      return found ? json(found) : json({ ok: false, reason: "unknown" }, 404);
    }
    if (url.pathname === "/slice" && request.method === "POST") return this.slice(request, q);
    return json({ ok: false, reason: "bad-request" }, 404);
  }

  async slice(request, q) {
    const size = Number(request.headers.get("x-size") || request.headers.get("content-length"));
    if (!(size > 0) || size > MAX_BYTES) return json({ ok: false, reason: "file-size" }, 413);
    if (this.waiting > LIMITS.queue) return json({ ok: false, reason: "busy" }, 503);
    if (!this.room()) return json({ ok: false, reason: "cap" }, 503);
    if (!this.countVisitor(request.headers.get("x-visitor") || "unknown")) return json({ ok: false, reason: "visitor-cap" }, 429);

    // One at a time. The file isn't read until its turn, so a queue of big
    // files never sits in memory.
    this.waiting += 1;
    const turn = this.last;
    let done;
    this.last = new Promise((r) => (done = r));
    try {
      await turn;
      if (!this.room()) return json({ ok: false, reason: "cap" }, 503);
      return json(await this.run(request, q, size));
    } catch (err) {
      console.error("slice:", err.message);
      return json({ ok: false, reason: "down" }, 503);
    } finally {
      this.waiting -= 1;
      await this.ctx.storage.setAlarm(Date.now() + IDLE_SECONDS * 1000);
      done();
    }
  }

  async run(request, q, size) {
    // Whatever goes wrong from here, the alarm puts the container to sleep.
    await this.ctx.storage.setAlarm(Date.now() + WORST_SECONDS * 1000);
    await this.wake();
    const { readable, writable } = new FixedLengthStream(size);
    const sending = request.body.pipeTo(writable);
    sending.catch(() => {}); // the fetch below fails too, and says why
    const res = await this.ctx.container.getTcpPort(8080).fetch(`http://slicer/slice?${q}`, {
      method: "POST",
      body: readable,
      signal: AbortSignal.timeout(ANSWER_SECONDS * 1000),
    });
    const { sha256, peakMb, ...answer } = await res.json();
    console.log(JSON.stringify({ sliced: answer, peakMb, bytes: size }));
    // A slow file may only have been unlucky, so it can be tried again.
    if (sha256 && (answer.ok || answer.reason !== "too-slow")) {
      this.ctx.storage.sql.exec("INSERT OR REPLACE INTO results VALUES (?, ?, ?)", this.keyOf(sha256, q), JSON.stringify(answer), Date.now());
    }
    return answer;
  }

  // Starts the container if it's asleep and waits until it answers.
  async wake() {
    const c = this.ctx.container;
    if (!c.running) {
      this.settle(); // it stopped by itself: count that time first
      this.ctx.storage.kv.put("since", Date.now());
      c.start({
        image: c.images.base,
        instance: { vcpu: 1, memoryMib: 4096, diskMb: 4000 },
        enableInternet: false,
      });
    }
    const until = Date.now() + START_SECONDS * 1000;
    while (Date.now() < until) {
      try {
        const res = await c.getTcpPort(8080).fetch("http://slicer/", { signal: AbortSignal.timeout(2000) });
        await res.body?.cancel();
        if (res.ok) return;
      } catch {
        // Still starting.
      }
      await sleep(250);
    }
    throw new Error("the slicer didn't start");
  }

  // Adds the container's awake time so far to the day's and month's totals.
  settle() {
    const since = this.ctx.storage.kv.get("since");
    if (!since) return;
    const now = Date.now();
    this.ctx.storage.kv.put("usage", add(this.ctx.storage.kv.get("usage"), (now - since) / 1000, now));
    this.ctx.storage.kv.delete("since");
  }

  countVisitor(who) {
    const day = dayOf(Date.now());
    const sql = this.ctx.storage.sql;
    const n = sql.exec("SELECT n FROM visitors WHERE day = ? AND who = ?", day, who).toArray()[0]?.n ?? 0;
    if (n >= LIMITS.perVisitorDay) return false;
    sql.exec("INSERT INTO visitors VALUES (?, ?, 1) ON CONFLICT (day, who) DO UPDATE SET n = n + 1", day, who);
    return true;
  }

  // Nobody has sliced for a while (or something hung): sleep, and tidy up.
  async alarm() {
    if (this.waiting) return this.ctx.storage.setAlarm(Date.now() + WORST_SECONDS * 1000);
    if (this.ctx.container.running) await this.ctx.container.destroy();
    this.settle();
    this.ctx.storage.sql.exec("DELETE FROM visitors WHERE day < ?", dayOf(Date.now()));
    this.ctx.storage.sql.exec("DELETE FROM results WHERE at < ?", Date.now() - KEEP_DAYS * 86_400_000);
  }
}

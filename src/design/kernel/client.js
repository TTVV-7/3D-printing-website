// The page's side of the kernel worker (worker.js). Builds go one at a time:
// while one runs, only the newest request waits, so dragging a slider asks
// for the latest value and never a queue of stale ones. A request overtaken
// that way resolves to null.

export function createKernel({ onStatus = () => {} } = {}) {
  let worker = null;
  let status = "loading";
  let seq = 0;
  const waiting = new Map();
  let running = null;
  let queued = null;

  const setStatus = (s, message = null) => {
    status = s;
    onStatus(s, message);
  };

  try {
    worker = new Worker(new URL("./worker.js", import.meta.url), { type: "module" });
  } catch (err) {
    setStatus("failed", String(err?.message ?? err));
  }

  function send(msg) {
    return new Promise((resolve, reject) => {
      const id = ++seq;
      waiting.set(id, { resolve, reject });
      worker.postMessage({ ...msg, seq: id });
    });
  }

  function pump() {
    if (running || !queued || status !== "ready") return;
    const job = queued;
    queued = null;
    running = job;
    send({ type: "build", doc: job.doc, upTo: job.upTo }).then(
      (result) => {
        running = null;
        job.resolve(result);
        pump();
      },
      (err) => {
        running = null;
        job.reject(err);
        pump();
      },
    );
  }

  worker?.addEventListener("message", (event) => {
    const msg = event.data;
    if (msg.type === "ready") {
      setStatus("ready");
      pump();
      return;
    }
    if (msg.type === "fatal") {
      setStatus("failed", msg.message);
      for (const { reject } of waiting.values()) reject(new Error(msg.message));
      waiting.clear();
      return;
    }
    const job = waiting.get(msg.seq);
    if (!job) return;
    waiting.delete(msg.seq);
    if (msg.type === "built") job.resolve(msg.result);
    else if (msg.type === "exported") job.resolve({ bodies: msg.bodies, issues: msg.issues });
    else job.reject(new Error(msg.message ?? "The kernel failed."));
  });
  worker?.addEventListener("error", (event) => {
    setStatus("failed", event.message || "The geometry engine didn't start.");
  });

  return {
    get status() {
      return status;
    },
    // The bodies and sketches for a design (the first `upTo` features of it,
    // if given): resolves to the result, or null if a newer build took its
    // place before it started.
    build(doc, { upTo = null } = {}) {
      if (!worker || status === "failed") return Promise.reject(new Error("The geometry engine isn't running."));
      if (queued) queued.resolve(null);
      return new Promise((resolve, reject) => {
        queued = { doc, upTo, resolve, reject };
        pump();
      });
    },
    // Each body's closed mesh, for STL and 3MF: [{ id, vertices, triangles, volume, bbox }].
    // `split`: bodies coloured by layer come as one slab per band (for a 3MF).
    async meshes(doc, { split = false } = {}) {
      if (!worker || status === "failed") throw new Error("The geometry engine isn't running.");
      while (status === "loading") await new Promise((r) => setTimeout(r, 100));
      if (status !== "ready") throw new Error("The geometry engine isn't running.");
      return send({ type: "export", doc, split });
    },
    dispose() {
      worker?.terminate();
      worker = null;
    },
  };
}

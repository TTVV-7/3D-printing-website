import { useEffect, useState } from "react";
import { ArrowLeft, Check, Copy, Layers, Loader2, PenTool, Repeat2, Send, Trash2 } from "lucide-react";
import { fetchMe } from "../account/client.js";
import { WorkViewer } from "../components/WorkViewer.jsx";
import { work } from "../work.js";

const PRINTS = work.filter((item) => item.gallery);

// The page's starting data, written in by the Worker: { items, next } for the
// list, { post } for one design, { missing } for one that's gone. Without it
// (the dev server) the page asks the API instead.
function startData() {
  try {
    return JSON.parse(document.getElementById("gallery-data")?.textContent || "null");
  } catch {
    return null;
  }
}
const slugOfPath = () => location.pathname.replace(/^\/gallery\/?/, "").replace(/\/$/, "") || null;

function Picture({ post, className }) {
  return post.picture ? (
    <img src={post.picture} alt={post.title} loading="lazy" width="512" height="512" className={`aspect-square w-full bg-paper object-cover ${className ?? ""}`} />
  ) : (
    <div className={`flex aspect-square w-full items-center justify-center bg-paper text-ink/25 ${className ?? ""}`}>
      <PenTool size={40} />
    </div>
  );
}

const meta = (p) => [p.size, p.parts > 1 && `${p.parts} parts`, p.remixes > 0 && `${p.remixes} ${p.remixes === 1 ? "remix" : "remixes"}`].filter(Boolean).join(" · ");

// Photos of real prints from the shop (work.js entries marked `gallery`),
// kept apart from the designs above, which open in the editor.
function Prints() {
  const [open, setOpen] = useState(null);
  if (!PRINTS.length) return null;
  return (
    <div className="mt-12 border-t border-ink/10 pt-10">
      <h2 className="text-2xl font-bold sm:text-3xl">Off our printers.</h2>
      <p className="mt-2 text-ink/60">Photos of real prints we've made.</p>
      <ul className="mt-6 grid gap-4 sm:grid-cols-2">
        {PRINTS.map((item, i) => (
          <li key={item.photo}>
            <button
              type="button"
              onClick={() => setOpen(i)}
              aria-label={`Open photo: ${item.title}`}
              className="group block w-full cursor-zoom-in overflow-hidden rounded-2xl bg-white text-left ring-1 ring-ink/10 transition hover:-translate-y-0.5 hover:shadow-lg"
            >
              <img src={item.photo} alt={item.alt} loading="lazy" style={item.focus ? { objectPosition: item.focus } : undefined} className="aspect-square w-full bg-paper object-cover" />
              <div className="px-4 py-3">
                <p className="truncate font-semibold group-hover:text-flame">{item.title}</p>
                <p className="mt-0.5 truncate text-xs text-ink/55">{item.kind}</p>
              </div>
            </button>
          </li>
        ))}
      </ul>
      {open !== null && <WorkViewer items={PRINTS} index={open} onIndex={setOpen} onClose={() => setOpen(null)} quote={false} />}
    </div>
  );
}

function List({ start }) {
  const [items, setItems] = useState(start?.items ?? null);
  const [next, setNext] = useState(start?.next ?? null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const load = async (before) => {
    setLoading(true);
    try {
      const res = await fetch(`/api/gallery${before ? `?before=${encodeURIComponent(before)}` : ""}`);
      const body = await res.json();
      if (!res.ok) throw new Error(body.error || "The gallery didn't answer.");
      setItems((had) => (before ? [...(had ?? []), ...body.items] : body.items));
      setNext(body.next);
    } catch (err) {
      setError(err.message);
      setItems((had) => had ?? []);
    } finally {
      setLoading(false);
    }
  };
  useEffect(() => {
    if (!start) load();
  }, [start]);
  return (
    <>
      <section className="bg-ink pb-12 pt-28 text-white sm:pt-32">
        <div className="container-page">
          <p className="eyebrow text-flame">Gallery</p>
          <h1 className="mt-3 text-4xl font-bold sm:text-5xl">Made in the editor.</h1>
          <p className="mt-3 max-w-2xl text-white/70">Parts and gifts people designed on this site and chose to share. Open any one in the editor to change it and make it yours, or have it printed in Vancouver and shipped anywhere in Canada.</p>
          <div className="mt-6 flex flex-wrap items-center gap-x-4 gap-y-3">
            <a href="/design/" className="btn-primary inline-flex h-11 px-5">
              <PenTool size={16} /> Design your own
            </a>
            <p className="text-sm text-white/60">Made something in the editor? Post it here with File › Post to the gallery. It's free.</p>
          </div>
        </div>
      </section>
      <section className="min-h-[50vh] bg-paper py-10 sm:py-14">
        <div className="container-page">
          {items === null ? (
            <Loader2 className="mx-auto animate-spin text-ink/40" />
          ) : items.length ? (
            <ul className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
              {items.map((p) => (
                <li key={p.slug}>
                  <a href={`/gallery/${p.slug}`} className="group block overflow-hidden rounded-2xl bg-white ring-1 ring-ink/10 transition hover:-translate-y-0.5 hover:shadow-lg">
                    <Picture post={p} />
                    <div className="px-4 py-3">
                      <p className="truncate font-semibold group-hover:text-flame">{p.title}</p>
                      <p className="mt-0.5 truncate text-xs text-ink/55">{meta(p) || " "}</p>
                    </div>
                  </a>
                </li>
              ))}
            </ul>
          ) : (
            <div className="rounded-2xl bg-white p-8 text-center ring-1 ring-ink/10">
              <p className="font-semibold">{error || "Nothing posted yet."}</p>
              <p className="mt-1 text-sm text-ink/60">Make something in the editor, then File › Post to the gallery. Designs stay private unless you post them.</p>
            </div>
          )}
          {next && (
            <div className="mt-8 text-center">
              <button type="button" onClick={() => load(next)} disabled={loading} className="btn-outline-dark h-10 px-5 text-sm">
                {loading && <Loader2 size={15} className="animate-spin" />} Show more
              </button>
            </div>
          )}
          <Prints />
        </div>
      </section>
    </>
  );
}

function Item({ slug, start }) {
  const [post, setPost] = useState(start?.post ?? null);
  const [missing, setMissing] = useState(Boolean(start?.missing));
  const [canRemove, setCanRemove] = useState(false);
  const [removed, setRemoved] = useState(false);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => {
    let live = true;
    (async () => {
      // The page came with the post; whether it can be taken down from here
      // is only worth asking when someone is signed in (its maker, or an admin).
      if (start?.post && !(await fetchMe()).user) return;
      const res = await fetch(`/api/gallery/item?slug=${encodeURIComponent(slug)}`, { credentials: "same-origin" }).catch(() => null);
      if (!live || !res) return;
      if (res.status === 404) return setMissing(true);
      const body = await res.json().catch(() => ({}));
      if (body.post) {
        const { data: _data, ...rest } = body.post;
        setPost((had) => had ?? rest);
        setCanRemove(Boolean(body.post.canRemove));
      }
    })();
    return () => {
      live = false;
    };
  }, [slug, start]);

  async function remove() {
    setError("");
    const res = await fetch(`/api/gallery?slug=${encodeURIComponent(slug)}`, { method: "DELETE", credentials: "same-origin" }).catch(() => null);
    if (res?.ok) setRemoved(true);
    else setError("It couldn't be taken down. Try again in a moment.");
  }

  if (missing || removed) {
    return (
      <section className="min-h-[60vh] bg-paper pb-16 pt-32">
        <div className="container-page max-w-xl">
          <h1 className="text-3xl font-bold">{removed ? "Taken down" : "Not in the gallery"}</h1>
          <p className="mt-2 text-ink/60">{removed ? "It's private again. The design is still in your editor and your account." : "Its maker may have taken it down."}</p>
          <a href="/gallery/" className="btn-outline-dark mt-6 inline-flex h-10 px-4 text-sm">
            <ArrowLeft size={15} /> See the gallery
          </a>
        </div>
      </section>
    );
  }
  if (!post) return <Loader2 className="mx-auto mt-40 animate-spin text-ink/40" />;
  return (
    <section className="bg-paper pb-16 pt-24 sm:pt-28">
      <div className="container-page">
        <a href="/gallery/" className="inline-flex items-center gap-1.5 text-sm font-medium text-ink/60 hover:text-ink">
          <ArrowLeft size={15} /> Gallery
        </a>
        <div className="mt-5 grid gap-8 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] md:items-start">
          <div className="overflow-hidden rounded-3xl bg-white ring-1 ring-ink/10">
            <Picture post={post} />
          </div>
          <div>
            <p className="eyebrow text-flame">Made in the editor</p>
            <h1 className="mt-2 text-3xl font-bold sm:text-4xl">{post.title}</h1>
            {meta(post) && <p className="mt-2 flex items-center gap-2 font-mono text-sm text-ink/55"><Layers size={14} /> {meta(post)}</p>}
            {post.note && <p className="mt-4 whitespace-pre-line text-ink/80">{post.note}</p>}
            <div className="mt-6 flex flex-wrap gap-3">
              <a href={`/design/?remix=${encodeURIComponent(post.slug)}`} className="btn-primary h-11 px-5">
                <Repeat2 size={17} /> Open it in the editor
              </a>
              <a href={`/design/?remix=${encodeURIComponent(post.slug)}&quote=1`} className="btn-outline-dark h-11 px-5">
                <Send size={15} /> Get it printed
              </a>
            </div>
            <p className="mt-3 text-sm text-ink/55">Opening it gives you your own copy: change sizes, colours or text, and nothing you do touches this one.</p>
            <div className="mt-6 flex flex-wrap items-center gap-3 border-t border-ink/10 pt-5 text-sm">
              <button
                type="button"
                onClick={() => navigator.clipboard?.writeText(location.href).then(() => setCopied(true), () => {})}
                className="inline-flex items-center gap-1.5 font-medium text-ink/70 hover:text-ink"
              >
                {copied ? <Check size={15} className="text-green-600" /> : <Copy size={15} />} {copied ? "Link copied" : "Copy link"}
              </button>
              {canRemove && (
                <button type="button" onClick={remove} className="inline-flex items-center gap-1.5 font-medium text-red-700 hover:text-red-800">
                  <Trash2 size={15} /> Take it down
                </button>
              )}
              {error && <span className="text-red-700">{error}</span>}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

export function GalleryPage() {
  const [start] = useState(startData);
  const slug = slugOfPath();
  return slug ? <Item slug={slug} start={start} /> : <List start={start} />;
}

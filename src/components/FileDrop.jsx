import { useEffect, useRef, useState } from "react";
import { UploadCloud, File as FileIcon, X, AlertCircle } from "lucide-react";
import { clsx } from "clsx";
import { MAX_FILE_MB } from "../lib/limits.js";
import { PHOTO_EXTENSIONS, extensionOf, withPhotoExtension } from "../lib/photos.js";

// Matches the limits enforced by api/quote-upload.js.
export const ACCEPTED = [
  ".stl", ".3mf", ".obj", ".step", ".stp", ".gcode", ".zip",
  ...PHOTO_EXTENSIONS, ".pdf", ".svg", ".ai", ".eps",
];
export const MAX_FILES = 5;

function formatSize(bytes) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

// A small preview of an attached photo. One the browser can't show (HEIC,
// outside Safari) keeps the file icon.
function Thumb({ file }) {
  const [url, setUrl] = useState(null);
  useEffect(() => {
    if (!PHOTO_EXTENSIONS.includes(extensionOf(file.name))) return;
    const u = URL.createObjectURL(file);
    setUrl(u);
    return () => URL.revokeObjectURL(u);
  }, [file]);
  if (!url) return <FileIcon size={14} className="flex-shrink-0 text-flame" />;
  return <img src={url} alt="" onError={() => setUrl(null)} className="h-8 w-8 flex-shrink-0 rounded-md object-cover" />;
}

const hasFiles = (e) => Array.from(e.dataTransfer?.types ?? []).includes("Files");

// `big`: a taller box with larger words, for the top of the home page.
export function FileDrop({ files, onChange, disabled, big }) {
  const inputRef = useRef(null);
  const boxRef = useRef(null);
  const [dragging, setDragging] = useState(false);
  const [rejected, setRejected] = useState([]);

  function accept(incoming) {
    const problems = [];
    const next = [...files];

    for (const file of incoming.map(withPhotoExtension)) {
      if (next.length >= MAX_FILES) {
        problems.push(`${file.name}: limit is ${MAX_FILES} files`);
        continue;
      }
      if (!ACCEPTED.includes(extensionOf(file.name))) {
        problems.push(`${file.name}: unsupported file type`);
        continue;
      }
      if (file.size > MAX_FILE_MB * 1024 * 1024) {
        problems.push(`${file.name}: over ${MAX_FILE_MB} MB`);
        continue;
      }
      if (next.some((f) => f.name === file.name && f.size === file.size)) continue;
      next.push(file);
    }

    setRejected(problems);
    onChange(next);
  }

  // Files can land anywhere on the form, not just in the box. Dropped elsewhere
  // on the page they do nothing: left alone, the browser would open the photo
  // in place of the site.
  const latest = useRef(null);
  latest.current = { accept, disabled };
  useEffect(() => {
    const area = boxRef.current.closest("form") ?? boxRef.current;
    const over = (e) => {
      if (!hasFiles(e)) return;
      e.preventDefault();
      if (!latest.current.disabled) setDragging(true);
    };
    const leave = (e) => { if (!area.contains(e.relatedTarget)) setDragging(false); };
    const drop = (e) => {
      if (!hasFiles(e)) return;
      e.preventDefault();
      // The design editor takes dropped files too, behind its quote form.
      e.stopPropagation();
      setDragging(false);
      if (!latest.current.disabled) latest.current.accept(Array.from(e.dataTransfer.files));
    };
    const ignore = (e) => { if (hasFiles(e)) e.preventDefault(); };
    area.addEventListener("dragover", over);
    area.addEventListener("dragleave", leave);
    area.addEventListener("drop", drop);
    window.addEventListener("dragover", ignore);
    window.addEventListener("drop", ignore);
    return () => {
      area.removeEventListener("dragover", over);
      area.removeEventListener("dragleave", leave);
      area.removeEventListener("drop", drop);
      window.removeEventListener("dragover", ignore);
      window.removeEventListener("drop", ignore);
    };
  }, []);

  const open = () => !disabled && inputRef.current?.click();

  return (
    <div className="space-y-2">
      <div
        ref={boxRef}
        onClick={open}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") { e.preventDefault(); open(); }
        }}
        role="button"
        tabIndex={0}
        className={clsx(
          "rounded-2xl border-2 border-dashed px-4 text-center cursor-pointer transition-colors",
          "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-flame",
          files.length ? "py-4" : big ? "py-12 sm:py-16" : "py-9",
          dragging ? "border-flame bg-flame-100/60" : "border-ink/15 bg-paper/60 hover:border-flame/60",
          disabled && "opacity-50 pointer-events-none",
        )}
      >
        {!files.length && <UploadCloud size={26} className={clsx("mx-auto mb-2", dragging ? "text-flame" : "text-ink/40")} />}
        <p className={clsx("font-display font-semibold", files.length ? "text-base" : "text-lg", dragging && "text-flame")}>{dragging ? "Drop to add" : files.length ? "Add another file" : "Drop your file here"}</p>
        {!files.length && <span className="btn-primary mt-3 h-10 px-5 text-sm">Choose a file</span>}
        {!files.length && (
          <p className="mt-3 text-xs text-ink/50">
            STL or 3MF for a price right away. STEP, OBJ, ZIP, photos and sketches work too.
            <span className="block">Up to {MAX_FILES} files, {MAX_FILE_MB} MB each</span>
          </p>
        )}
        <input
          ref={inputRef}
          type="file"
          multiple
          accept={ACCEPTED.join(",")}
          className="hidden"
          onChange={(e) => { accept(Array.from(e.target.files || [])); e.target.value = ""; }}
        />
      </div>

      {files.length > 0 && (
        <ul className="space-y-1.5">
          {files.map((file) => (
            <li key={`${file.name}-${file.size}`} className="flex items-center gap-2.5 rounded-xl border border-ink/10 bg-white px-3 py-2">
              <Thumb file={file} />
              <span className="flex-1 truncate text-sm">{file.name}</span>
              <span className="flex-shrink-0 text-xs text-ink/45">{formatSize(file.size)}</span>
              <button
                type="button"
                onClick={() => onChange(files.filter((f) => f !== file))}
                className="flex-shrink-0 text-ink/30 hover:text-red-500"
                aria-label={`Remove ${file.name}`}
                data-track="Remove file"
              >
                <X size={14} />
              </button>
            </li>
          ))}
        </ul>
      )}

      {rejected.length > 0 && (
        <ul className="space-y-1">
          {rejected.map((p) => (
            <li key={p} className="flex items-start gap-1.5 text-xs text-amber-700">
              <AlertCircle size={12} className="mt-0.5 flex-shrink-0" /> {p}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

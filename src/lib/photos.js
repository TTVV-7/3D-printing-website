// The photo types customers can attach to a request. The quote form, the upload
// route and the firm price all read this list, so a type added here works in
// all of them.
const TYPES = {
  ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".jfif": "image/jpeg",
  ".png": "image/png", ".webp": "image/webp", ".gif": "image/gif", ".avif": "image/avif",
  ".heic": "image/heic", ".heif": "image/heif",
};

export const PHOTO_TYPES = TYPES;
export const PHOTO_EXTENSIONS = Object.keys(TYPES);

export function extensionOf(name) {
  const i = String(name || "").lastIndexOf(".");
  return i === -1 ? "" : name.slice(i).toLowerCase();
}

export const isPhoto = (name) => PHOTO_EXTENSIONS.includes(extensionOf(name));

// Some apps hand over a dropped photo without an ending on its name, which the
// upload needs: add the one that goes with its type.
export function withPhotoExtension(file) {
  if (extensionOf(file.name)) return file;
  const ext = PHOTO_EXTENSIONS.find((x) => TYPES[x] === file.type);
  return ext ? new File([file], `${file.name || "photo"}${ext}`, { type: file.type, lastModified: file.lastModified }) : file;
}

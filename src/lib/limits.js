// The biggest file the quote form takes. Cloudflare refuses requests over
// 100 MB before the site sees them, so this leaves some room under that.
export const MAX_FILE_MB = 90;
export const MAX_FILE_BYTES = MAX_FILE_MB * 1024 * 1024;

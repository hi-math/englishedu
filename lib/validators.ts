export const ALLOWED_MIME = new Set([
  "audio/webm",
  "audio/webm;codecs=opus",
  "audio/ogg",
  "audio/mpeg",
  "audio/mp4",
]);
export const MAX_BYTES = 20 * 1024 * 1024;

export function isAllowed(mime?: string | null) {
  if (!mime) return false;
  const m = mime.split(";")[0].trim().toLowerCase();
  return ALLOWED_MIME.has(m);
}

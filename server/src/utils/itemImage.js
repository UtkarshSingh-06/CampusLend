/** Hosts that serve generic/random photos — never treat as item-specific images */
const PLACEHOLDER_HOSTS = [
  'picsum.photos',
  'fastly.picsum.photos',
  'placehold.co',
  'placeholder.com',
  'via.placeholder.com',
  'loremflickr.com',
  'source.unsplash.com',
];

export function isPlaceholderImageUrl(url) {
  if (!url || typeof url !== 'string') return true;
  if (isLocalUploadPath(url)) return false;
  try {
    const host = new URL(url.trim()).hostname.toLowerCase();
    return PLACEHOLDER_HOSTS.some((block) => host === block || host.endsWith(`.${block}`));
  } catch {
    return true;
  }
}

/** CampusLend-hosted listing photos from POST /api/uploads */
export function isLocalUploadPath(url) {
  const trimmed = String(url).trim();
  return trimmed.startsWith('/uploads/') && !trimmed.includes('..');
}

/** Returns a safe http(s) or /uploads URL, or undefined (use category artwork). */
export function sanitizeImageUrl(url) {
  if (url === undefined || url === null) return undefined;
  const trimmed = String(url).trim();
  if (!trimmed || isPlaceholderImageUrl(trimmed)) return undefined;
  if (isLocalUploadPath(trimmed)) return trimmed;
  try {
    const parsed = new URL(trimmed);
    if (!['http:', 'https:'].includes(parsed.protocol)) return undefined;
    return trimmed;
  } catch {
    return undefined;
  }
}
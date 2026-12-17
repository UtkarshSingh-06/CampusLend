/** Shared imageUrl rule: optional http(s) URL or /uploads/… path */
export function isValidItemImageUrl(value) {
  if (value === '' || value === null || value === undefined) return true;
  const trimmed = String(value).trim();
  if (!trimmed) return true;
  if (trimmed.startsWith('/uploads/') && !trimmed.includes('..')) return true;
  try {
    const u = new URL(trimmed);
    return ['http:', 'https:'].includes(u.protocol);
  } catch {
    return false;
  }
}
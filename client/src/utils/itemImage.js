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
  if (url.startsWith('/uploads/') || url.startsWith('blob:')) return false;
  try {
    const host = new URL(url.trim()).hostname.toLowerCase();
    return PLACEHOLDER_HOSTS.some((block) => host === block || host.endsWith(`.${block}`));
  } catch {
    return true;
  }
}

export function resolveItemImageUrl(imageUrl) {
  if (!imageUrl || isPlaceholderImageUrl(imageUrl)) return undefined;
  const trimmed = imageUrl.trim();
  if (trimmed.startsWith('/uploads/') || trimmed.startsWith('blob:')) return trimmed;
  try {
    const u = new URL(trimmed);
    if (!['http:', 'https:'].includes(u.protocol)) return undefined;
    return trimmed;
  } catch {
    return undefined;
  }
}
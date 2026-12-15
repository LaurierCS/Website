export const BUCKET_LIMITS = new Map([
  ['event-media', 1200], ['team-images', 800], ['company-logos', 800],
  ['guest-photos', 800], ['site-media', 800], ['event-photos', 1600],
]);

export function skipBeforeConversion({ bucket, path, size, format, pages = 1, width, height }) {
  if (bucket === 'event-media' && path.split('/').includes('docs')) return 'document folder';
  if (format === 'gif' && pages > 1) return 'animated GIF';
  const sideLimit = BUCKET_LIMITS.get(bucket);
  if (size < 150_000 && Math.max(width ?? 0, height ?? 0) <= sideLimit) return 'already small';
  return null;
}

export function skipsForSavings(originalSize, convertedSize) {
  return convertedSize > originalSize * 0.8;
}

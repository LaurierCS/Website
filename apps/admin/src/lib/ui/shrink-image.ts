/** Converts uploaded pictures to smaller WebP files before they reach Storage. */
import imageCompression from 'browser-image-compression';
import type { Bucket } from '../server/storage';
import type { CheckedImage } from './images';

const MAX_SIDE: Readonly<Record<Bucket, number>> = {
  'event-media': 1200,
  'event-photos': 1600,
  'team-images': 800,
  'guest-photos': 800,
  'company-logos': 800,
  'site-media': 800,
};

/** GIF animation is meaningful content, so preserve the original animated file. */
export async function shrinkImage(bucket: Bucket, image: CheckedImage): Promise<CheckedImage> {
  if (image.file.type === 'image/gif') return image;

  // Fail closed: if the browser cannot decode or encode the image, don't upload its uncompressed original.
  const webp = await imageCompression(image.file, {
    maxWidthOrHeight: MAX_SIDE[bucket],
    fileType: 'image/webp',
    initialQuality: 0.8,
    // Keep this upload path self-contained; the library's worker mode fetches its worker bundle from a CDN.
    useWebWorker: false,
  });
  if (webp.type !== 'image/webp') throw new Error('This browser could not convert the picture to WebP.');
  const file = new File([webp], `${image.file.name.replace(/\.[^.]+$/, '')}.webp`, { type: 'image/webp' });
  return { file, extension: 'webp' };
}

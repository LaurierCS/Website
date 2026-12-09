/**
 * Turning a chosen photo and the part an exec picked on it into the photo that is uploaded, in the shape the site
 * shows it in, so every one of a kind is saved the same size and shape.
 */
import type { CheckedImage } from './images';

/** The part of the photo to keep, in the photo's own pixels, as the cropper reports it. */
export type CropArea = Readonly<{ x: number; y: number; width: number; height: number }>;

/**
 * The shapes a photo is cropped to, and the size each is saved at: sharp where the site shows it without a heavy
 * download. A square for team and guest photos, which show in a circle; 4:5 for the room poster, the shape of its
 * spot on the clubhouse wall and of the club's portrait posts, so the same file fits both.
 */
export const CROP_SHAPES = {
  square: { width: 600, height: 600 },
  poster: { width: 960, height: 1200 },
} as const;

export type CropShape = keyof typeof CROP_SHAPES;

/**
 * The cropped photo as a JPEG of its shape's size. JPEG because every browser can make one; some can't make WebP.
 * @throws Error when the browser can't read the photo or draw it.
 */
export async function cropPhoto(image: CheckedImage, area: CropArea, shape: CropShape): Promise<CheckedImage> {
  const { width, height } = CROP_SHAPES[shape];
  const photo = await createImageBitmap(image.file);
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext('2d');
  if (!context) throw new Error('This browser cannot draw the photo.');

  // JPEG has no transparency, so a see-through PNG gets a white background instead of a black one.
  context.fillStyle = 'white';
  context.fillRect(0, 0, width, height);
  context.drawImage(photo, area.x, area.y, area.width, area.height, 0, 0, width, height);
  photo.close();

  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.9));
  if (!blob) throw new Error('The cropped photo could not be made.');
  // Keep the chosen file's name, so the form can say which photo it is. It is our own JPEG of a set size, so it
  // always passes `checkImage`'s type and size rules.
  const name = `${image.file.name.replace(/\.[^.]+$/, '')}.jpg`;
  return { file: new File([blob], name, { type: 'image/jpeg' }), extension: 'jpg' };
}

/**
 * The framed part of a logo as a PNG of `size`. PNG keeps a logo's see-through background, and any of the frame
 * past the logo's edges (when it was zoomed out) stays see-through too.
 * @throws Error when the browser can't read the logo or draw it.
 */
export async function cropLogo(
  image: CheckedImage,
  area: CropArea,
  size: Readonly<{ width: number; height: number }>,
): Promise<CheckedImage> {
  const logo = await createImageBitmap(image.file);
  const canvas = document.createElement('canvas');
  canvas.width = size.width;
  canvas.height = size.height;
  const context = canvas.getContext('2d');
  if (!context) throw new Error('This browser cannot draw the logo.');
  context.drawImage(logo, area.x, area.y, area.width, area.height, 0, 0, size.width, size.height);
  logo.close();

  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'));
  if (!blob) throw new Error('The framed logo could not be made.');
  const name = `${image.file.name.replace(/\.[^.]+$/, '')}.png`;
  return { file: new File([blob], name, { type: 'image/png' }), extension: 'png' };
}

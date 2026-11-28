/**
 * Getting a camera photo ready to upload: shrunk in the browser so its longest side is at most 2400px, saved as
 * JPEG, and measured. A 12 MB phone photo becomes about 1 MB, which is still sharp on a big screen, and the
 * library knows its shape before the file ever loads.
 */
import imageCompression from 'browser-image-compression';
import { ACCEPTED_IMAGE_TYPES, checkImage, IMAGE_TYPE_NAMES, type CheckedImage } from './images';

export const LONGEST_SIDE_PX = 2400;

export type PreparedPhoto = Readonly<{ image: CheckedImage; width: number; height: number }>;

export type PhotoPreparation = { kind: 'ready'; photo: PreparedPhoto } | { kind: 'rejected'; reason: string };

/**
 * The photo shrunk, as a JPEG, with its size in pixels; or why it can't be used, in plain words. The size limit
 * applies to the shrunk file, so a large original from a camera is fine.
 */
export async function preparePhoto(file: File): Promise<PhotoPreparation> {
  if (!ACCEPTED_IMAGE_TYPES.split(',').includes(file.type)) {
    return { kind: 'rejected', reason: `${file.name} isn't a photo we can use. Choose a ${IMAGE_TYPE_NAMES}.` };
  }
  let shrunk: Blob;
  try {
    // The library also turns the photo the right way up when the camera saved it sideways.
    shrunk = await imageCompression(file, {
      maxWidthOrHeight: LONGEST_SIDE_PX,
      fileType: 'image/jpeg',
      initialQuality: 0.85,
      useWebWorker: true,
    });
  } catch {
    return { kind: 'rejected', reason: `${file.name} couldn't be opened. It may be damaged; try exporting it again.` };
  }
  const bitmap = await createImageBitmap(shrunk);
  const { width, height } = bitmap;
  bitmap.close();

  // Uploads get a random name, so this one is never seen.
  const check = checkImage(new File([shrunk], 'photo.jpg', { type: 'image/jpeg' }));
  if (check.kind === 'rejected') return check;
  return { kind: 'ready', photo: { image: check.image, width, height } };
}

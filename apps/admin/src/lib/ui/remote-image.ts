/** Loading a picture that's already saved, so it can be framed again without uploading it from the computer. */
import { checkImage, type CheckedImage } from './images';

/**
 * The picture at `url` as a checked image named `name`.
 * @throws Error when it can't be downloaded or isn't a picture the admin accepts.
 */
export async function imageFromUrl(url: string, name: string): Promise<CheckedImage> {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`The picture couldn't be downloaded (${response.status}).`);
  const blob = await response.blob();
  const check = checkImage(new File([blob], name, { type: blob.type }));
  if (check.kind === 'rejected') throw new Error(check.reason);
  return check.image;
}

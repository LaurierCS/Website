/**
 * Where people check in on the site, and the QR code that takes them there with the code already filled in, so
 * scanning is one step and typing the code is the fallback.
 */
import { create } from 'qrcode';

/** The address as the slide card prints it, short enough to read from the back of a room. */
export const CHECKIN_ADDRESS = 'lauriercs.org/checkin';

/** The link a QR code opens: the check-in page with `code` filled in. */
export function checkinLink(code: string): string {
  return `https://${CHECKIN_ADDRESS}?p=${encodeURIComponent(code)}`;
}

/**
 * A QR code as one SVG path on a `size` by `size` grid, one unit per square, with no quiet zone (the card's white
 * frame is the quiet zone). Medium error correction survives a glare spot on a projector screen.
 */
export function qrPath(text: string): Readonly<{ size: number; path: string }> {
  const { size, data } = create(text, { errorCorrectionLevel: 'M' }).modules;
  let path = '';
  for (let row = 0; row < size; row += 1) {
    for (let column = 0; column < size; column += 1) {
      if (data[row * size + column]) path += `M${column} ${row}h1v1h-1z`;
    }
  }
  return { size, path };
}

/**
 * The check-in slide card's measurements, in pixels on its 960-wide design. The card scales with the space it is
 * shown in, so each size is turned into a share of the card's width; the PNG is drawn from the same card, so the
 * preview and the image always match (the image leaves out the dark background). Changing the card's look is a change here.
 */

const DESIGN_WIDTH = 960;

export const SLIDE_CARD = {
  height: 353,
  radius: 28,
  padX: 49,
  padY: 35,
  gap: 39,
  qrFrame: 265,
  qrFrameRadius: 25,
  qr: 240,
  textGap: 7,
  label: 23,
  labelSpacing: '0.16em',
  address: 39,
  /** The address sits in a taller box than its text, which leaves the gap above "Code". */
  addressBox: 109,
  code: 78,
  codeSpacing: '0.12em',
} as const;

/** A design size as a share of the card's width, for CSS: `cardSize(39)` is `4.0625cqw`. */
export function cardSize(px: number): string {
  return `${(px / DESIGN_WIDTH) * 100}cqw`;
}

/** The card's height for its width, so the preview keeps the design's shape. */
export const SLIDE_CARD_ASPECT = `${DESIGN_WIDTH} / ${SLIDE_CARD.height}`;

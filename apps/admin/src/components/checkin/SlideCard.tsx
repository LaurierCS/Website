/**
 * The card for an event's intro slide: a QR code that checks people in with the code already filled in, and the
 * address and code for anyone who would rather type. It fills the width it is given and keeps its shape, so the
 * same card is the preview on the tab and the PNG pasted into the slides.
 */
import { type Ref, useMemo } from 'react';
import { CHECKIN_ADDRESS, checkinLink, qrPath } from '../../lib/checkin/checkin-link';
import { cardSize, SLIDE_CARD, SLIDE_CARD_ASPECT } from './slide-card';

type SlideCardProps = {
  code: string;
  /** The card itself, to draw it as an image. */
  ref?: Ref<HTMLDivElement>;
};

export function SlideCard({ code, ref }: SlideCardProps) {
  const qr = useMemo(() => qrPath(checkinLink(code)), [code]);

  return (
    // The outer box is the size container the card's measurements are shares of.
    <div className="@container w-full">
      <div
        ref={ref}
        className="flex items-center bg-slide font-display text-white"
        style={{
          aspectRatio: SLIDE_CARD_ASPECT,
          borderRadius: cardSize(SLIDE_CARD.radius),
          padding: `${cardSize(SLIDE_CARD.padY)} ${cardSize(SLIDE_CARD.padX)}`,
          gap: cardSize(SLIDE_CARD.gap),
        }}
      >
        <div
          className="grid shrink-0 place-items-center bg-white"
          style={{
            width: cardSize(SLIDE_CARD.qrFrame),
            height: cardSize(SLIDE_CARD.qrFrame),
            borderRadius: cardSize(SLIDE_CARD.qrFrameRadius),
          }}
        >
          <svg
            role="img"
            aria-label={`QR code that checks people in with the code ${code}`}
            viewBox={`0 0 ${qr.size} ${qr.size}`}
            shapeRendering="crispEdges"
            className="fill-ink"
            style={{ width: cardSize(SLIDE_CARD.qr), height: cardSize(SLIDE_CARD.qr) }}
          >
            <path d={qr.path} />
          </svg>
        </div>
        <div className="grid min-w-0 content-center" style={{ gap: cardSize(SLIDE_CARD.textGap) }}>
          <p
            className="font-bold text-pink uppercase"
            style={{ fontSize: cardSize(SLIDE_CARD.label), letterSpacing: SLIDE_CARD.labelSpacing }}
          >
            Check in
          </p>
          <p
            className="font-extrabold"
            style={{ fontSize: cardSize(SLIDE_CARD.address), minHeight: cardSize(SLIDE_CARD.addressBox) }}
          >
            {CHECKIN_ADDRESS}
          </p>
          <p className="font-bold text-muted" style={{ fontSize: cardSize(SLIDE_CARD.label) }}>
            Code
          </p>
          <p
            className="leading-none font-extrabold text-yellow"
            style={{ fontSize: cardSize(SLIDE_CARD.code), letterSpacing: SLIDE_CARD.codeSpacing }}
          >
            {code}
          </p>
        </div>
      </div>
    </div>
  );
}

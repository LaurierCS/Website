/**
 * The card for an event's intro slide: a QR code that checks people in with the code already filled in, and the
 * address and code for anyone who would rather type. It fills the width it is given and keeps its shape, so the
 * same card is the preview on the tab and the PNG pasted into the slides (the PNG without its dark background).
 */
import { type Ref, useMemo } from 'react';
import { qrPath } from '../../lib/checkin/checkin-link';
import { cardSize, SLIDE_CARD, SLIDE_CARD_ASPECT } from './slide-card';

type SlideCardProps = {
  link: string;
  label: string;
  address: string;
  bottomLine: string;
  bottomLineLabel?: string;
  /** The card itself, to draw it as an image. */
  ref?: Ref<HTMLDivElement>;
};

export function SlideCard({ link, label, address, bottomLine, bottomLineLabel, ref }: SlideCardProps) {
  const qr = useMemo(() => qrPath(link), [link]);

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
            aria-label={
              label === 'CHECK IN'
                ? `QR code that checks people in with the code ${bottomLine}`
                : `QR code for https://${address}`
            }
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
            {label}
          </p>
          <p
            className="font-extrabold"
            style={{ fontSize: cardSize(SLIDE_CARD.address), minHeight: cardSize(SLIDE_CARD.addressBox) }}
          >
            {address}
          </p>
          {bottomLineLabel ? (
            <>
              <p className="font-bold text-muted" style={{ fontSize: cardSize(SLIDE_CARD.label) }}>{bottomLineLabel}</p>
              <p className="leading-none font-extrabold text-yellow" style={{ fontSize: cardSize(SLIDE_CARD.code), letterSpacing: SLIDE_CARD.codeSpacing }}>{bottomLine}</p>
            </>
          ) : (
            <p className="font-bold text-muted" style={{ fontSize: cardSize(SLIDE_CARD.label) }}>{bottomLine}</p>
          )}
        </div>
      </div>
    </div>
  );
}

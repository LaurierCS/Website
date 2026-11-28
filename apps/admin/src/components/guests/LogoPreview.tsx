/**
 * How a company's logo will look in one place on the site: filling a speaker's face once they're picked (a white
 * circle with a dashed ring in the company's colour), or on the back of their card (a white pill on a ribbon in
 * the company's colour). The logo fills the place's box (`LOGO_FRAMES`). `area` shows just the part being framed
 * while the cropper is open; without it the picture shows whole. These copy the site's look, so a change to it
 * there is made here too.
 */
import type { LogoPlace } from '../../types/company';
import { framedPictureStyle, type LogoArea } from './logo-frame';

type LogoPreviewProps = {
  place: LogoPlace;
  /** The logo, or null when there isn't one yet. */
  src: string | null;
  area?: LogoArea;
  /** The company's colour, `#rrggbb`. */
  colour: string;
};

export function LogoPreview({ place, src, area, colour }: LogoPreviewProps) {
  if (place === 'face') {
    return (
      <span
        role="img"
        aria-label="The logo in a speaker's face"
        className="relative m-1.5 grid size-16 place-items-center rounded-full bg-white"
      >
        <span style={{ borderColor: colour }} className="absolute -inset-1.5 rounded-full border-3 border-dashed" />
        <FramedLogo src={src} area={area} className="size-full rounded-full" />
      </span>
    );
  }
  return (
    <span
      role="img"
      aria-label="The logo on the back of a card"
      style={{ backgroundColor: colour }}
      className="flex w-60 max-w-full justify-center rounded-md py-3"
    >
      <span className="grid h-16 place-items-center rounded-full bg-white px-6">
        <FramedLogo src={src} area={area} className="h-12 w-36" />
      </span>
    </span>
  );
}

/** The logo in its box: the framed part when there's an `area`, the whole picture fitted in when there isn't. */
function FramedLogo({ src, area, className }: { src: string | null; area?: LogoArea; className: string }) {
  if (!src) {
    return <span className={`${className} grid place-items-center text-xs font-bold text-ink-2`}>No logo</span>;
  }
  return (
    <span className={`${className} relative overflow-hidden`}>
      <img
        src={src}
        alt=""
        style={area ? framedPictureStyle(area) : undefined}
        className={area ? 'absolute max-w-none' : 'size-full object-contain'}
      />
    </span>
  );
}

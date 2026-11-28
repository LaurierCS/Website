/**
 * Framing a company's logo for one place on the site before it's kept: the logo sits under a window the shape of
 * that place's box (`LOGO_FRAMES`). It opens with the whole logo fitted inside the frame, so a long one (a wordmark)
 * isn't cut off. Drag it to move it (it snaps to the middle, with a guide line, when it gets close) and zoom in to cut
 * away empty space round it or far out to fit a long one; Centre and Fit whole logo put it back. The preview below
 * shows it in that place as it's moved. It is the browser's own modal dialog, so focus stays inside and Escape
 * cancels; on phones it sits at the bottom of the screen. Render it only while framing.
 */
import { useEffect, useId, useRef, useState } from 'react';
import Cropper from 'react-easy-crop';
import { usePreviewUrl } from '../../hooks/usePreviewUrl';
import { type CropArea, cropLogo } from '../../lib/ui/crop-image';
import type { CheckedImage } from '../../lib/ui/images';
import type { LogoPlace } from '../../types/company';
import { Button } from '../ui/Button';
import { fitZoom, type LogoArea, snapToCentre } from './logo-frame';
import { LOGO_FRAMES } from './logo-places';
import { LogoPreview } from './LogoPreview';

// Below 1 the logo shrinks inside the frame; this far, so even a long wordmark fits a round frame whole.
const MIN_ZOOM = 0.1;
const MAX_ZOOM = 4;

type LogoCropDialogProps = {
  place: LogoPlace;
  image: CheckedImage;
  /** The company's colour, `#rrggbb`, for the previews. */
  colour: string;
  onCropped: (image: CheckedImage) => void;
  /** Called with why it failed, in words for the person, when the logo can't be framed. */
  onFailed: (reason: string) => void;
  onCancel: () => void;
};

export function LogoCropDialog({ place, image, colour, onCropped, onFailed, onCancel }: LogoCropDialogProps) {
  const frame = LOGO_FRAMES[place];
  const dialog = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const zoomId = useId();
  const logoUrl = usePreviewUrl(image.file);
  const [position, setPosition] = useState({ x: 0, y: 0 });
  const [snapped, setSnapped] = useState({ x: true, y: true });
  const [zoom, setZoom] = useState(1);
  // The logo's size on screen at zoom 1 and the frame's, once the cropper has measured them, to fit the logo whole.
  const [mediaSize, setMediaSize] = useState<{ width: number; height: number } | null>(null);
  const [frameSize, setFrameSize] = useState<{ width: number; height: number } | null>(null);
  const [moved, setMoved] = useState(false);
  const fit = mediaSize && frameSize ? Math.max(MIN_ZOOM, fitZoom(mediaSize, frameSize)) : null;
  // Until it's touched, the logo sits whole in the middle of the frame.
  const shownZoom = moved || fit === null ? zoom : fit;
  const [pixels, setPixels] = useState<CropArea | null>(null);
  const [shown, setShown] = useState<LogoArea | undefined>(undefined);
  const [cropping, setCropping] = useState(false);

  // A modal <dialog> can only be opened from code. Closing it on cleanup lets React's dev double-mount reopen it.
  useEffect(() => {
    const element = dialog.current;
    element?.showModal();
    return () => element?.close();
  }, []);

  async function keepFrame(chosen: CropArea) {
    setCropping(true);
    try {
      onCropped(await cropLogo(image, chosen, frame.size));
    } catch {
      onFailed("That logo couldn't be framed. Try saving it as a PNG or JPG first, then choose it again.");
    }
  }

  return (
    <dialog
      ref={dialog}
      aria-labelledby={titleId}
      onCancel={(event) => {
        // Escape asks to cancel; the parent decides, so the dialog never closes on its own mid-frame.
        event.preventDefault();
        if (!cropping) onCancel();
      }}
      className="mx-auto mt-auto mb-0 w-full max-w-none border-0 bg-transparent p-0 text-white backdrop:bg-deep/70 sm:mb-auto sm:max-w-lg"
    >
      <div className="grid gap-4 rounded-t-card border border-line bg-card px-5 pt-5 pb-7 shadow-(--shadow-float) sm:rounded-card sm:px-7 sm:py-6">
        <h2 id={titleId} className="text-2xl font-extrabold">
          {`Frame the logo for ${frame.where}`}
        </h2>
        <p className="text-sm text-text-2">
          Drag to move it. Zoom in to cut away empty space round it, or out to give it some room.
        </p>

        {/* White under the logo, as it sits on the site, so the empty space round it shows as it will there. */}
        <div className="relative h-56 overflow-hidden rounded-field bg-white sm:h-64">
          {logoUrl && (
            <Cropper
              image={logoUrl}
              crop={position}
              zoom={shownZoom}
              minZoom={MIN_ZOOM}
              maxZoom={MAX_ZOOM}
              aspect={frame.aspect}
              cropShape={frame.shape}
              restrictPosition={false}
              showGrid={false}
              onCropChange={(next) => {
                const snap = snapToCentre(next);
                setPosition(snap.position);
                setSnapped(snap.snapped);
              }}
              onZoomChange={(next) => {
                setMoved(true);
                setZoom(next);
              }}
              onInteractionStart={() => {
                if (!moved && fit !== null) setZoom(fit);
                setMoved(true);
              }}
              onMediaLoaded={(media) => setMediaSize({ width: media.width, height: media.height })}
              onCropSizeChange={setFrameSize}
              onCropComplete={(percentages, chosen) => {
                setShown(percentages);
                setPixels(chosen);
              }}
            />
          )}
          {/* Guide lines through the middle while the logo is caught there. */}
          {snapped.x && <span aria-hidden="true" className="pointer-events-none absolute inset-y-0 left-1/2 w-px bg-blue" />}
          {snapped.y && <span aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-1/2 h-px bg-blue" />}
        </div>

        <div className="grid gap-2">
          <label htmlFor={zoomId} className="font-display font-bold">
            Zoom
          </label>
          <input
            id={zoomId}
            type="range"
            min={MIN_ZOOM}
            max={MAX_ZOOM}
            step={0.01}
            value={shownZoom}
            onChange={(event) => {
              setMoved(true);
              setZoom(Number(event.target.value));
            }}
            className="w-full accent-pink"
          />
          <div className="flex flex-wrap gap-2">
            <Button
              variant="quiet"
              size="small"
              onClick={() => {
                setPosition({ x: 0, y: 0 });
                setSnapped({ x: true, y: true });
              }}
            >
              Centre
            </Button>
            <Button
              variant="quiet"
              size="small"
              disabled={fit === null}
              onClick={() => {
                setPosition({ x: 0, y: 0 });
                setSnapped({ x: true, y: true });
                if (fit !== null) setZoom(fit);
              }}
            >
              Fit whole logo
            </Button>
          </div>
        </div>

        <LogoPreview place={place} src={logoUrl} area={shown} colour={colour} />

        <div className="mt-1 grid grid-cols-2 gap-3 sm:flex sm:justify-end">
          <Button variant="quiet" size="small" onClick={onCancel} disabled={cropping}>
            Cancel
          </Button>
          {/* Off until the cropper has measured the logo and reported the part to keep. */}
          <Button
            variant="primary"
            size="small"
            disabled={pixels === null || cropping}
            onClick={() => pixels && void keepFrame(pixels)}
          >
            {cropping ? 'Framing…' : 'Use this framing'}
          </Button>
        </div>
      </div>
    </dialog>
  );
}

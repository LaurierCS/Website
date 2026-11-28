/**
 * One of a company's logos, for one place on the site (`place`): how it looks there now (or will once saved), a way
 * to choose one, and a way to frame it again: the logo just chosen, the saved one, or (with none) the logo it falls
 * back on, so a logo can be tightened or reframed for this place without finding the file again. Every logo is
 * framed before it's kept. Nothing is uploaded here: the field reports a `PictureChange` and saving applies it.
 */
import { Crop, RotateCcw, Trash, Upload } from 'lucide-react';
import { useId, useState } from 'react';
import { useShownPicture } from '../../hooks/useShownPicture';
import {
  ACCEPTED_IMAGE_TYPES,
  checkImage,
  type CheckedImage,
  IMAGE_RULES,
  type PictureChange,
} from '../../lib/ui/images';
import { imageFromUrl } from '../../lib/ui/remote-image';
import { Button } from '../ui/Button';
import { buttonClasses } from '../ui/button-styles';
import { FieldError } from '../ui/FieldError';
import type { LogoPlace } from '../../types/company';
import { LogoCropDialog } from './LogoCropDialog';
import { LOGO_FRAMES } from './logo-places';
import { LogoPreview } from './LogoPreview';

type LogoFieldProps = {
  place: LogoPlace;
  /** The logo saved now, if any. */
  currentUrl: string | null;
  /** The logo the site shows here while this one isn't set (the card uses the face logo), if any. */
  fallbackUrl?: string | null;
  /** The company's colour, `#rrggbb`, for the previews. */
  colour: string;
  value: PictureChange;
  onChange: (change: PictureChange) => void;
};

export function LogoField({ place, currentUrl, fallbackUrl = null, colour, value, onChange }: LogoFieldProps) {
  const inputId = useId();
  const problemId = useId();
  const shownUrl = useShownPicture(currentUrl, value);
  const borrowed = shownUrl === null && fallbackUrl !== null;
  // Framing again starts from the logo chosen, the saved one, or the one this place borrows.
  const startUrl = currentUrl ?? fallbackUrl;
  const [problem, setProblem] = useState<string | null>(null);
  // The logo as it was chosen, before framing, so framing it again starts from the whole picture.
  const [original, setOriginal] = useState<CheckedImage | null>(null);
  const [toFrame, setToFrame] = useState<CheckedImage | null>(null);
  const [loading, setLoading] = useState(false);

  function choose(file: File | undefined) {
    if (!file) return;
    const check = checkImage(file);
    if (check.kind === 'rejected') {
      setProblem(check.reason);
      return;
    }
    setProblem(null);
    setOriginal(check.image);
    setToFrame(check.image);
  }

  async function frameAgain() {
    if (original) {
      setToFrame(original);
      return;
    }
    if (!startUrl) return;
    setLoading(true);
    try {
      const saved = await imageFromUrl(startUrl, 'logo.png');
      setOriginal(saved);
      setToFrame(saved);
    } catch {
      setProblem("The saved logo couldn't be opened to frame again. Choose the file instead.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <fieldset className="grid gap-3">
      <legend className="mb-2 font-display text-base font-bold text-white">{LOGO_FRAMES[place].label}</legend>
      <LogoPreview place={place} src={shownUrl ?? fallbackUrl} colour={colour} />
      {borrowed && <p className="text-sm text-text-2">Uses the face logo until you frame one for here.</p>}
      <div className="flex flex-wrap gap-2">
        <label
          htmlFor={inputId}
          className={`${buttonClasses('quiet', 'small')} w-fit cursor-pointer focus-within:shadow-(--focus-ring)`}
        >
          <Upload aria-hidden="true" className="size-4" />
          {shownUrl ? 'Choose a different logo' : 'Choose a logo'}
          <input
            id={inputId}
            type="file"
            accept={ACCEPTED_IMAGE_TYPES}
            aria-describedby={problem ? problemId : undefined}
            className="sr-only"
            onChange={(event) => {
              choose(event.target.files?.[0]);
              // Clear it so choosing the same file again still counts as a change.
              event.target.value = '';
            }}
          />
        </label>
        {(shownUrl ?? fallbackUrl) && (
          <Button
            variant="quiet"
            size="small"
            icon={<Crop aria-hidden="true" className="size-4" />}
            disabled={loading}
            onClick={() => void frameAgain()}
          >
            {loading ? 'Opening…' : 'Frame again'}
          </Button>
        )}
        {value.kind !== 'keep' && currentUrl ? (
          <Button
            variant="quiet"
            size="small"
            icon={<RotateCcw aria-hidden="true" className="size-4" />}
            onClick={() => {
              setOriginal(null);
              onChange({ kind: 'keep' });
            }}
          >
            Keep the saved logo
          </Button>
        ) : (
          shownUrl && (
            <Button
              variant="danger-quiet"
              size="small"
              icon={<Trash aria-hidden="true" className="size-4" />}
              onClick={() => {
                setOriginal(null);
                // A new logo with nothing saved before goes back to none; a saved logo is marked for removal.
                onChange(currentUrl ? { kind: 'remove' } : { kind: 'keep' });
              }}
            >
              Remove the logo
            </Button>
          )
        )}
      </div>
      <p className="text-sm text-text-2">{`${IMAGE_RULES} A PNG with a see-through background looks best.`}</p>
      {problem && <FieldError id={problemId}>{problem}</FieldError>}
      {toFrame && (
        <LogoCropDialog
          place={place}
          image={toFrame}
          colour={colour}
          onCropped={(image) => {
            setToFrame(null);
            onChange({ kind: 'replace', image });
          }}
          onFailed={(reason) => {
            setToFrame(null);
            setProblem(reason);
          }}
          onCancel={() => setToFrame(null)}
        />
      )}
    </fieldset>
  );
}

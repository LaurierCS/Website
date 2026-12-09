/**
 * "Card for the slides": the check-in card as it will look on the intro slide, ready to copy straight into Google
 * Slides or save as a PNG. It follows the code, so after "New code" the card here is already the new one.
 */
import { Check, Copy, Download } from 'lucide-react';
import { useEffect, useId, useRef, useState } from 'react';
import { copyCardImage, downloadCardImage } from '../../lib/checkin/card-image';
import { Button } from '../ui/Button';
import { SlideCard } from './SlideCard';

// How long "Copied" shows before the button goes back to "Copy image".
const COPIED_MS = 2000;

type SlideCardPanelProps = {
  link: string | null;
  label: string;
  address: string;
  bottomLine: string;
  bottomLineLabel?: string;
  title: string;
  description: string;
  fileName: string;
  emptyText: string;
  copyButtonLabel?: string;
  downloadButtonLabel?: string;
  showDescriptionOnPhone?: boolean;
};

type CardAction = 'idle' | 'copied' | 'copy-failed' | 'download-failed';

const FAILURES: Readonly<Partial<Record<CardAction, string>>> = {
  'copy-failed': "The card couldn't be copied. Download it instead, then add the PNG to the slide.",
  'download-failed': "The card couldn't be saved. Try again.",
};

export function SlideCardPanel({
  link,
  label,
  address,
  bottomLine,
  bottomLineLabel,
  title,
  description,
  fileName,
  emptyText,
  copyButtonLabel,
  downloadButtonLabel,
  showDescriptionOnPhone = false,
}: SlideCardPanelProps) {
  const titleId = useId();
  const card = useRef<HTMLDivElement>(null);
  const [action, setAction] = useState<CardAction>('idle');
  const failure = FAILURES[action];

  useEffect(() => {
    if (action !== 'copied') return;
    const timer = setTimeout(() => setAction('idle'), COPIED_MS);
    return () => clearTimeout(timer);
  }, [action]);

  function copy() {
    if (!card.current) return;
    copyCardImage(card.current).then(
      () => setAction('copied'),
      () => setAction('copy-failed'),
    );
  }

  function download() {
    if (!card.current) return;
    setAction('idle');
    downloadCardImage(card.current, `${fileName}.png`).catch(() => setAction('download-failed'));
  }

  return (
    <section aria-labelledby={titleId} className="grid grid-cols-1 content-start gap-4 rounded-card bg-slate px-5 py-5 sm:px-7 sm:py-6.5">
      <div className="grid gap-1">
        <h2 id={titleId} className="text-xl font-extrabold sm:text-2xl">
          {title}
        </h2>
        <p className={`text-sm text-muted ${showDescriptionOnPhone ? '' : 'max-sm:hidden'}`}>
          {description}
        </p>
      </div>
      {link === null ? (
        <p className="rounded-field border-2 border-dashed border-line px-5 py-8 text-center text-sm text-muted">
          {emptyText}
        </p>
      ) : (
        <>
          <SlideCard
            ref={card}
            link={link}
            label={label}
            address={address}
            bottomLine={bottomLine}
            bottomLineLabel={bottomLineLabel}
          />
          <div className="grid grid-cols-2 gap-3 sm:flex">
            <Button
              variant="primary"
              size="small"
              icon={
                action === 'copied' ? (
                  <Check aria-hidden="true" className="size-4" />
                ) : (
                  <Copy aria-hidden="true" className="size-4" />
                )
              }
              onClick={copy}
              aria-label={copyButtonLabel}
            >
              {action === 'copied' ? 'Copied' : 'Copy image'}
            </Button>
            <Button variant="quiet" size="small" icon={<Download aria-hidden="true" className="size-4" />} onClick={download} aria-label={downloadButtonLabel}>
              {/* One piece of text, so the button's gap doesn't land inside "Download PNG". */}
              <span>
                Download <span className="max-sm:hidden">PNG</span>
              </span>
            </Button>
          </div>
          {/* The button's new label isn't read out by itself, so the copy is announced here. */}
          <p role="status" className="sr-only">
            {action === 'copied' ? 'Card copied. Paste it into the slide.' : ''}
          </p>
          {failure && (
            <p role="alert" className="text-sm font-medium text-danger-soft">
              {failure}
            </p>
          )}
        </>
      )}
    </section>
  );
}

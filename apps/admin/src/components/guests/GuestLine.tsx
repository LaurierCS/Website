/**
 * One guest signed into the guest book: their headshot pasted on the line, name and role, their company, when they
 * last spoke (in orange when they're on no event yet) with how many events and photos they're in, their link, and
 * Edit and Delete. Below laptop width the line keeps only Edit, with the company and when they spoke under the
 * name, and deleting is done from the guest's own page. The guest just saved
 * gets a highlighter stroke across their line.
 */
import { ExternalLink, PenLine, Trash2 } from 'lucide-react';
import { motion } from 'motion/react';
import { generatePath, Link } from 'react-router';
import { PATHS } from '../../paths';
import type { GuestBookLine } from '../../types/guest';
import { BOOK_COLUMNS } from './book-columns';
import { CompanyMark } from './CompanyMark';
import { spokeLine, usesLine } from './guest-words';

const ROUND_ACTION =
  'grid size-11 shrink-0 place-items-center rounded-full transition-[background-color,translate,scale] duration-(--dur-fast) active:scale-97 motion-reduce:transition-none';

type GuestLineProps = {
  line: GuestBookLine;
  /** True for the guest who was just saved, to mark their line. */
  justSaved: boolean;
  onDelete: () => void;
};

export function GuestLine({ line, justSaved, onDelete }: GuestLineProps) {
  const { guest, company, events, photos, lastSpoke } = line;
  const uses = usesLine(events, photos);
  const spoke = spokeLine(lastSpoke);
  // Not on an event yet is something to fix, so it's said in orange.
  const spokeTone = lastSpoke === null ? 'text-orange' : 'text-white';

  return (
    <li
      className={`relative grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-x-4 border-b-2 border-line py-3.5 pr-1 sm:pr-3 lg:gap-x-5 ${BOOK_COLUMNS}`}
    >
      {justSaved && (
        <motion.span
          aria-hidden="true"
          className="absolute inset-y-1.5 -left-2 right-0 origin-left rounded-field bg-yellow/15"
          initial={{ scaleX: 0 }}
          animate={{ scaleX: 1 }}
          transition={{ duration: 0.6, ease: 'easeOut', delay: 0.2 }}
        />
      )}
      <Headshot url={guest.pictureUrl} name={guest.name} />
      <div className="relative min-w-0">
        <p className="font-display text-xl font-extrabold break-words sm:text-2xl">{guest.name}</p>
        {guest.title && <p className="text-sm break-words text-text-2">{guest.title}</p>}
        <p className="mt-1 flex min-w-0 items-center gap-1.5 font-display text-xs font-bold text-text-2 lg:hidden">
          <CompanyMark company={company} />
          <span className={`shrink-0 ${lastSpoke === null ? 'text-orange' : ''}`}>{`· ${spoke}`}</span>
        </p>
      </div>
      <p className="relative hidden min-w-0 font-display font-bold lg:block">
        <CompanyMark company={company} />
      </p>
      <p className="relative hidden font-display lg:grid">
        <span className={`text-sm font-bold ${spokeTone}`}>{spoke}</span>
        <span className="text-xs font-bold text-text-2">{uses}</span>
      </p>
      <div className="relative flex justify-end gap-2">
        {guest.linkUrl && (
          <a
            href={guest.linkUrl}
            target="_blank"
            rel="noreferrer"
            aria-label={`Open ${guest.name}'s link`}
            className={`${ROUND_ACTION} hidden border-2 border-line hover:bg-slate lg:grid`}
          >
            <ExternalLink aria-hidden="true" className="size-4.5" />
          </a>
        )}
        <Link
          to={generatePath(PATHS.editGuest, { id: guest.id })}
          aria-label={`Edit ${guest.name}`}
          className={`${ROUND_ACTION} bg-yellow text-ink hover:-translate-y-0.5`}
        >
          <PenLine aria-hidden="true" className="size-4.5" />
        </Link>
        <button
          type="button"
          aria-label={`Delete ${guest.name}`}
          onClick={onDelete}
          className={`${ROUND_ACTION} hidden border-2 border-danger-soft text-danger-soft hover:bg-slate lg:grid`}
        >
          <Trash2 aria-hidden="true" className="size-4.5" />
        </button>
      </div>
    </li>
  );
}

/** Their headshot pasted onto the line like a small print, or their initial when there isn't one. */
function Headshot({ url, name }: { url: string | null; name: string }) {
  const shape = 'relative size-14 shrink-0 rounded-md border-3 border-white shadow-(--shadow-cutout) sm:size-16';
  if (url) return <img src={url} alt="" className={`${shape} object-cover`} />;
  return (
    <span aria-hidden="true" className={`${shape} grid place-items-center bg-pink font-display text-2xl font-extrabold text-ink`}>
      {name.charAt(0)}
    </span>
  );
}

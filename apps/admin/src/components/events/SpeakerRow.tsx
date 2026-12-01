/**
 * One speaker in the Speakers panel: their place in the running order, face, name and the line under it, with
 * buttons to move them up or down and to take them off. On a phone the row keeps just the face and name, with the
 * buttons on a line of their own under them, so nothing is crowded. A team member gets a Team tag: the site's
 * speaker cards show guests only for now, so the panel says that once, above the list.
 */
import { ArrowDown, ArrowUp, X } from 'lucide-react';
import type { EventHost } from '../../types/event-host';
import { Tag } from '../ui/Tag';
import { SpeakerFace } from './SpeakerFace';

const ICON_BUTTON = 'grid size-11 shrink-0 place-items-center rounded-field border-2 border-line text-text-2 transition-[color,border-color,transform] duration-150 hover:border-muted hover:text-white active:scale-97 disabled:opacity-40 disabled:hover:border-line';

type SpeakerRowProps = {
  host: EventHost;
  place: number;
  count: number;
  /** Just moved and not saved yet, so it stands out. */
  moved: boolean;
  onMove: (by: -1 | 1) => void;
  onRemove: () => void;
};

export function SpeakerRow({ host, place, count, moved, onMove, onRemove }: SpeakerRowProps) {
  return (
    <li
      className={`grid grid-cols-[auto_minmax(0,1fr)] items-center gap-2.5 rounded-field border-2 bg-deep px-2.5 py-2 sm:flex sm:gap-3 sm:px-3 ${moved ? 'border-yellow' : 'border-transparent'}`}
    >
      <span className={`hidden w-5 text-center font-display text-lg font-extrabold sm:block ${moved ? 'text-yellow' : 'text-muted'}`}>{place}</span>
      <SpeakerFace host={host} size="row" />
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <p className="truncate font-display text-lg font-bold text-white">{host.name}</p>
          {host.kind === 'team' && <Tag tone="added">Team</Tag>}
        </div>
        {host.subtitle && <p className="hidden truncate text-sm text-text-2 sm:block">{host.subtitle}</p>}
      </div>
      <div className="col-span-2 flex justify-end gap-2 sm:contents">
        <button type="button" aria-label={`Move ${host.name} up`} disabled={place === 1} onClick={() => onMove(-1)} className={ICON_BUTTON}>
          <ArrowUp aria-hidden="true" className="size-4.5" />
        </button>
        <button type="button" aria-label={`Move ${host.name} down`} disabled={place === count} onClick={() => onMove(1)} className={ICON_BUTTON}>
          <ArrowDown aria-hidden="true" className="size-4.5" />
        </button>
        <button type="button" aria-label={`Remove ${host.name}`} onClick={onRemove} className={ICON_BUTTON}>
          <X aria-hidden="true" className="size-4.5" />
        </button>
      </div>
    </li>
  );
}

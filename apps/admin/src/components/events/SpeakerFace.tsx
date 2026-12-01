/**
 * A speaker's face in the Speakers panel: their headshot, or their initials, in a ring of their company's colour
 * (a team member's ring is LCS pink). Decorative: their name is always written beside it.
 */
import type { EventHost } from '../../types/event-host';

const SIZES = { row: 'size-11.5 text-base', choice: 'size-10 text-sm' } as const;

type SpeakerFaceProps = { host: EventHost; size: keyof typeof SIZES };

export function SpeakerFace({ host, size }: SpeakerFaceProps) {
  const initials = host.name
    .split(/\s+/)
    .slice(0, 2)
    .map((word) => word.charAt(0))
    .join('');
  return (
    <span
      aria-hidden="true"
      style={host.colour ? { borderColor: host.colour } : undefined}
      className={`grid shrink-0 place-items-center overflow-hidden rounded-full border-3 border-pink bg-card font-display font-extrabold ${SIZES[size]}`}
    >
      {host.pictureUrl ? <img src={host.pictureUrl} alt="" className="size-full object-cover" /> : initials}
    </span>
  );
}

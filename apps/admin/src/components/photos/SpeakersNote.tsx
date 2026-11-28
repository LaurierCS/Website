/**
 * Why there's no one to tag on a photo yet: it has no event, its event has no speakers (they're set in Guests),
 * the speakers are still loading, or they couldn't be loaded. Nothing once there are speakers to pick from.
 */
import { Link } from 'react-router';
import { PATHS } from '../../paths';
import type { Speakers } from '../../types/speakers';

export function SpeakersNote({ speakers }: { speakers: Speakers }) {
  switch (speakers.status) {
    case 'ready':
      return null;
    case 'loading':
      return <p className="text-sm text-text-2">Loading the speakers…</p>;
    case 'failed':
      return <p className="text-sm text-danger-soft">The speakers couldn't be loaded.</p>;
    case 'no-event':
      return <p className="text-sm text-text-2">Set the event first to tag its speakers.</p>;
    case 'none-yet':
      return (
        <p className="text-sm text-text-2">
          {'No speakers on this event yet. Add them in '}
          <Link to={PATHS.guests} className="font-bold text-yellow underline underline-offset-4 hover:text-white">
            Guests
          </Link>
          {', under Speaks at.'}
        </p>
      );
  }
}

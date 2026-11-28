/**
 * How many photos a guest is tagged in, on their edit page, so deleting them doesn't come as a surprise. With any,
 * it links to their photos on Photos (the Speakers view, scrolled to them), to see or put them in order.
 */
import { Link2 } from 'lucide-react';
import { Link } from 'react-router';
import { photoViewPath } from '../photos/photo-views';

type GuestPhotosCardProps = { guestId: string; photos: number };

export function GuestPhotosCard({ guestId, photos }: GuestPhotosCardProps) {
  return (
    <section aria-label="Their photos" className="grid gap-1 rounded-card bg-card p-5">
      <h2 className="font-display text-lg font-extrabold">Their photos</h2>
      {photos === 0 ? (
        <p className="text-sm text-text-2">Not tagged in any photos yet.</p>
      ) : (
        <Link
          to={photoViewPath('speakers', guestId)}
          className="inline-flex w-fit items-center gap-1.5 text-sm font-bold text-yellow underline underline-offset-4 transition-colors duration-(--dur-fast) hover:text-white"
        >
          <Link2 aria-hidden="true" className="size-4" />
          {`Tagged in ${photos} ${photos === 1 ? 'photo' : 'photos'}`}
        </Link>
      )}
    </section>
  );
}

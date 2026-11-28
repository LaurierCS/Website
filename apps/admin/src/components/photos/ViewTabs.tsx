/**
 * The tabs above the photo wall: by event, the team credits, or by speaker. Each is a link that sets `?view=`, so
 * the view survives a refresh and the back button goes to the last one.
 */
import { Link } from 'react-router';
import { PHOTO_VIEW_LABELS, PHOTO_VIEWS, type PhotoView, photoViewPath } from './photo-views';

export function ViewTabs({ view }: { view: PhotoView }) {
  return (
    <nav aria-label="Ways to see the photos">
      <ul className="flex flex-wrap gap-2">
        {PHOTO_VIEWS.map((option) => (
          <li key={option}>
            <Link
              to={photoViewPath(option)}
              aria-current={option === view ? 'page' : undefined}
              className="inline-flex min-h-11 items-center rounded-full border-2 border-line px-4 font-display font-bold text-text-2 transition-colors duration-(--dur-fast) hover:text-white aria-[current=page]:border-yellow aria-[current=page]:bg-yellow aria-[current=page]:text-ink"
            >
              {PHOTO_VIEW_LABELS[option]}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}

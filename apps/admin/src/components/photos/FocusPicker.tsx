/**
 * The whole photo with its focus point on it: the part that matters, which spots with a fixed shape crop around.
 * Click the photo to move it there, or focus the photo and use the arrow keys.
 */
import type { KeyboardEvent, MouseEvent } from 'react';
import { focusAt, moveFocus, type Focus, type Photo } from '../../types/photo';

// How far one arrow key press moves the focus point, as a share of the photo.
const STEP = 0.05;

const ARROWS: Readonly<Record<string, readonly [number, number]>> = {
  ArrowLeft: [-STEP, 0],
  ArrowRight: [STEP, 0],
  ArrowUp: [0, -STEP],
  ArrowDown: [0, STEP],
};

type FocusPickerProps = {
  photo: Photo;
  focus: Focus;
  onChange: (focus: Focus) => void;
};

export function FocusPicker({ photo, focus, onChange }: FocusPickerProps) {
  const across = Math.round(focus.x * 100);
  const down = Math.round(focus.y * 100);

  const onClick = (click: MouseEvent<HTMLButtonElement>) => {
    const box = click.currentTarget.getBoundingClientRect();
    onChange(focusAt(click.clientX - box.left, click.clientY - box.top, box.width, box.height));
  };
  const onKeyDown = (key: KeyboardEvent<HTMLButtonElement>) => {
    const step = ARROWS[key.key];
    if (!step) return;
    key.preventDefault();
    onChange(moveFocus(focus, step[0], step[1]));
  };

  return (
    <figure className="grid gap-2">
      <button
        type="button"
        aria-label={`Focus point: ${across}% across, ${down}% down. Click the photo or use the arrow keys to move it.`}
        onClick={onClick}
        onKeyDown={onKeyDown}
        className="relative w-fit cursor-crosshair overflow-hidden rounded-card"
      >
        <img src={photo.url} alt="" width={photo.width} height={photo.height} className="block max-h-160 w-auto" />
        {/* Placed by the focus numbers, which can be anything from 0 to 100%, so it's an inline style. */}
        <span
          aria-hidden="true"
          style={{ left: `${across}%`, top: `${down}%` }}
          className="absolute size-11 -translate-1/2 rounded-full border-4 border-yellow bg-ink/30"
        />
      </button>
      <figcaption className="text-sm text-text-2">
        The photo is kept whole. Places with a fixed shape, like the speaker card, crop around the ring.
      </figcaption>
    </figure>
  );
}

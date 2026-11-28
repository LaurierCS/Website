/**
 * The Small, Medium and Large switch above the photo wall: three radio buttons drawn as one pill, the chosen size
 * filled in yellow.
 */
import { WALL_SIZE_LABELS, WALL_SIZES, type WallSize } from './wall-sizes';

type SizeSwitchProps = { size: WallSize; onChange: (size: WallSize) => void };

export function SizeSwitch({ size, onChange }: SizeSwitchProps) {
  return (
    <fieldset className="flex w-fit rounded-full border-2 border-line bg-card p-1">
      <legend className="sr-only">Photo size</legend>
      {WALL_SIZES.map((option) => (
        <label
          key={option}
          className="cursor-pointer rounded-full px-4 py-1.5 font-display font-bold text-text-2 transition-colors duration-(--dur-fast) hover:text-white has-checked:bg-yellow has-checked:text-ink has-focus-visible:shadow-(--focus-ring)"
        >
          <input
            type="radio"
            name="photo-size"
            value={option}
            checked={size === option}
            onChange={() => onChange(option)}
            className="sr-only"
          />
          {WALL_SIZE_LABELS[option]}
        </label>
      ))}
    </fieldset>
  );
}

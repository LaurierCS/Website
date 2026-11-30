/**
 * Picking a topic's icon: a few that suit most LCS topics, and a search through every Lucide icon by name
 * ("chart", "mic"). Each icon's drawing is downloaded only when it's shown, so the full list costs little.
 */
import { iconNames } from 'lucide-react/dynamic';
import { useState } from 'react';
import { SearchField } from '../ui/SearchField';
import { Sheet } from '../ui/Sheet';
import { TopicIcon } from './TopicIcon';

const SUGGESTED = ['code-xml', 'briefcase', 'graduation-cap', 'users', 'lightbulb', 'rocket', 'chart-line', 'mic', 'book-open', 'trophy', 'handshake', 'coffee'];
// Enough to scan in one go; a longer list means the search should be narrower.
const MOST_RESULTS = 60;

type IconPickerProps = {
  topic: string;
  current: string | null;
  onPick: (name: string | null) => void;
  onClose: () => void;
};

export function IconPicker({ topic, current, onPick, onClose }: IconPickerProps) {
  const [search, setSearch] = useState('');
  const words = search.trim().toLowerCase().split(/[\s-]+/).filter(Boolean);
  const found = words.length === 0 ? SUGGESTED : iconNames.filter((name) => words.every((word) => name.includes(word))).slice(0, MOST_RESULTS);

  return (
    <Sheet kicker="Topic icon" title={topic || 'New topic'} closeLabel="Close" onClose={onClose}>
      <SearchField label="Search icons" value={search} onChange={setSearch} placeholder="e.g. chart, mic, rocket" />
      <p className="font-display text-xs font-extrabold tracking-widest text-muted uppercase">{words.length === 0 ? 'Suggested' : `${found.length} found`}</p>
      {found.length === 0 ? (
        <p className="text-text-2">No icon has that in its name. Try a shorter word.</p>
      ) : (
        <ul className="grid grid-cols-4 gap-2 sm:grid-cols-6">
          {found.map((name) => (
            <li key={name}>
              <button
                type="button"
                aria-label={name}
                aria-pressed={name === current}
                title={name}
                onClick={() => onPick(name)}
                className="grid aspect-square w-full place-items-center rounded-field border-2 border-line text-text-2 transition-[color,border-color,transform] duration-150 hover:border-muted hover:text-white active:scale-97 aria-pressed:border-yellow aria-pressed:text-yellow"
              >
                <TopicIcon name={name} className="size-6" />
              </button>
            </li>
          ))}
        </ul>
      )}
      <button type="button" onClick={() => onPick(null)} className="w-fit font-display font-bold text-sky underline-offset-4 hover:underline">
        Use the default icon
      </button>
    </Sheet>
  );
}

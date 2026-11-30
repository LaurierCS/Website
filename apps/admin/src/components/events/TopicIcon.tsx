/**
 * A topic's Lucide icon, loaded by name when it's shown. No name, or a name Lucide doesn't have (say, one it
 * renamed), shows the default icon, the same one the site falls back to.
 */
import { Sparkles } from 'lucide-react';
import { DynamicIcon, type IconName, iconNames } from 'lucide-react/dynamic';

const KNOWN: ReadonlySet<string> = new Set(iconNames);

function isIconName(name: string): name is IconName {
  return KNOWN.has(name);
}

export function TopicIcon({ name, className }: { name: string | null; className: string }) {
  if (name === null || !isIconName(name)) return <Sparkles aria-hidden="true" className={className} />;
  return <DynamicIcon name={name} aria-hidden="true" className={className} fallback={() => <Sparkles aria-hidden="true" className={className} />} />;
}

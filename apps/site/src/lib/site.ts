/**
 * Where the site's links go: the sections of the home page and the club's accounts elsewhere. The header and the
 * phone menu both read these lists, so adding a page or an account is one entry here.
 */

/**
 * A section of the home page, linked from the header and from the page for an address that doesn't exist. The
 * link names the home page too (`/#events`), so it works from any page, like an event's; on the home page it just
 * scrolls to the section. `icon` is a Lucide icon's name, shown where the link has room for one. `short` is a
 * one-word name for where there's only room for that, like under a tile in a phone's dock.
 */
export type PageLink = Readonly<{ label: string; short: string; href: `/#${string}`; icon: string }>;

export const PAGE_LINKS: readonly PageLink[] = [
  { label: 'Events', short: 'Schedule', href: '/#events', icon: 'calendar' },
  { label: 'What we host', short: 'Events', href: '/#what-we-host', icon: 'mic' },
  { label: 'Resources', short: 'Resources', href: '/#resources', icon: 'folder-open' },
  { label: 'Team', short: 'Team', href: '/#team', icon: 'users' },
];

/** The accounts we link to. Each one has an icon of the same name in `components/ui/social-icons.ts`. */
export const SOCIAL_NAMES = ['instagram', 'discord', 'linkedin', 'github', 'youtube'] as const;
export type SocialName = (typeof SOCIAL_NAMES)[number];

/** One of the club's accounts: what it is called, and what a screen reader says for its icon-only link. */
export type SocialLink = Readonly<{ name: SocialName; label: string; description: string; href: string }>;

export const SOCIAL_LINKS: readonly SocialLink[] = [
  {
    name: 'instagram',
    label: 'Instagram',
    description: 'LCS on Instagram',
    href: 'https://www.instagram.com/laurier.cs/',
  },
  {
    name: 'discord',
    label: 'Discord',
    description: 'Join the LCS Discord',
    href: 'https://discord.gg/lauriercs',
  },
  {
    name: 'linkedin',
    label: 'LinkedIn',
    description: 'LCS on LinkedIn',
    href: 'https://www.linkedin.com/company/lauriercs',
  },
  {
    name: 'github',
    label: 'GitHub',
    description: 'LCS on GitHub',
    href: 'https://github.com/LaurierCS',
  },
  {
    name: 'youtube',
    label: 'YouTube',
    description: 'LCS on YouTube',
    href: 'https://www.youtube.com/@LaurierComputingSociety',
  },
];

/** One of the club's accounts by name. */
export function socialLink(name: SocialName): SocialLink {
  const link = SOCIAL_LINKS.find((candidate) => candidate.name === name);
  if (!link) throw new Error(`SOCIAL_LINKS has no ${name} entry.`);
  return link;
}

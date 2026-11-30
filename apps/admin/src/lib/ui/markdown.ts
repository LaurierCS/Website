/**
 * The little Markdown an event description may use: paragraphs, bold, italic, links and bullet lists. Anything
 * else (headings, images, HTML) shows as the text it was typed as, so the description can't break the page.
 */
import MarkdownIt from 'markdown-it';

// The "zero" preset turns every rule off; only the ones a description allows are turned back on. `html: false`
// escapes any HTML that is typed, and markdown-it refuses `javascript:` links on its own.
const markdown = new MarkdownIt('zero', { html: false, linkify: true }).enable(['emphasis', 'link', 'list', 'linkify', 'escape', 'entity']);

/** A description as safe HTML, for its preview. */
export function renderDescription(text: string): string {
  return markdown.render(text);
}

/** What a toolbar button does to the description. */
export const DESCRIPTION_FORMATS = ['bold', 'italic', 'link', 'list'] as const;
export type DescriptionFormat = (typeof DESCRIPTION_FORMATS)[number];

/** The text and what is selected in it, as a textarea has them. */
export type TextSelection = Readonly<{ text: string; start: number; end: number }>;

const WRAPS = { bold: '**', italic: '_' } as const;

/**
 * The description after a toolbar button: bold and italic wrap the selection, a link wraps it as the link's words
 * with the address selected to type over, and a list starts each selected line with "- ". The new selection
 * covers what was formatted, so typing carries on from there.
 */
export function applyFormat({ text, start, end }: TextSelection, format: DescriptionFormat): TextSelection {
  const before = text.slice(0, start);
  const selected = text.slice(start, end);
  const after = text.slice(end);
  switch (format) {
    case 'bold':
    case 'italic': {
      const mark = WRAPS[format];
      return { text: `${before}${mark}${selected}${mark}${after}`, start: start + mark.length, end: end + mark.length };
    }
    case 'link': {
      const words = selected || 'link text';
      const address = 'https://';
      const addressStart = start + words.length + 3;
      return { text: `${before}[${words}](${address})${after}`, start: addressStart, end: addressStart + address.length };
    }
    case 'list': {
      const lineStart = before.lastIndexOf('\n') + 1;
      const lines = text.slice(lineStart, end).split('\n');
      const listed = lines.map((line) => (line.startsWith('- ') ? line : `- ${line}`)).join('\n');
      return { text: `${text.slice(0, lineStart)}${listed}${after}`, start: lineStart, end: lineStart + listed.length };
    }
  }
}

/**
 * The little Markdown an event description may use: paragraphs, bold, italic, links and bullet lists, the same
 * as the admin's preview. Anything else (headings, images, HTML) shows as the text it was typed as.
 */
import MarkdownIt from 'markdown-it';

// The "zero" preset turns every rule off; only the ones a description allows are turned back on. `html: false`
// escapes any HTML that is typed, and markdown-it refuses `javascript:` links on its own.
const markdown = new MarkdownIt('zero', { html: false, linkify: true }).enable(['emphasis', 'link', 'list', 'linkify', 'escape', 'entity']);

/** A description as safe HTML. */
export function renderDescription(text: string): string {
  return markdown.render(text);
}

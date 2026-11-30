import { describe, expect, it } from 'vitest';
import { renderDescription } from '../../src/lib/markdown';

describe('an event description', () => {
  it('shows bold, italic, links, lists and paragraphs', () => {
    const html = renderDescription('Bring **questions** and _snacks_.\n\n- Pizza\n- [Slides](https://lauriercs.org/slides)');

    expect(html).toContain('<strong>questions</strong>');
    expect(html).toContain('<em>snacks</em>');
    expect(html).toContain('<li>Pizza</li>');
    expect(html).toContain('<a href="https://lauriercs.org/slides">Slides</a>');
  });

  it('shows headings, images and HTML as the text that was typed', () => {
    const html = renderDescription('# Big\n\n![cat](https://x.com/cat.png)\n\n<script>alert(1)</script>');

    expect(html).not.toContain('<h1>');
    expect(html).not.toContain('<img');
    expect(html).toContain('&lt;script&gt;');
  });

  it('refuses a javascript link', () => {
    expect(renderDescription('[click](javascript:alert(1))')).not.toContain('href');
  });
});

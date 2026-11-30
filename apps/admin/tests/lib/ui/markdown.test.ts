import { applyFormat, renderDescription } from '../../../src/lib/ui/markdown';

describe('a description', () => {
  it('shows bold, italic, links, lists and paragraphs', () => {
    const html = renderDescription('Bring **questions** and _snacks_.\n\n- Pizza\n- [Slides](https://lauriercs.org/slides)');

    expect(html).toContain('<strong>questions</strong>');
    expect(html).toContain('<em>snacks</em>');
    expect(html).toContain('<ul>\n<li>Pizza</li>');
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

describe('the description toolbar', () => {
  const text = 'Bring questions';

  it('wraps the selection in bold or italic and keeps it selected', () => {
    expect(applyFormat({ text, start: 6, end: 15 }, 'bold')).toEqual({ text: 'Bring **questions**', start: 8, end: 17 });
    expect(applyFormat({ text, start: 6, end: 15 }, 'italic')).toEqual({ text: 'Bring _questions_', start: 7, end: 16 });
  });

  it('turns the selection into a link with the address selected', () => {
    const linked = applyFormat({ text, start: 6, end: 15 }, 'link');

    expect(linked.text).toBe('Bring [questions](https://)');
    expect(linked.text.slice(linked.start, linked.end)).toBe('https://');
  });

  it('starts each selected line with a dash, once', () => {
    expect(applyFormat({ text: 'Pizza\n- Pop', start: 2, end: 9 }, 'list').text).toBe('- Pizza\n- Pop');
  });
});

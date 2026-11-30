import { getByRole } from '@testing-library/dom';
import { experimental_AstroContainer as AstroContainer } from 'astro/container';
import { JSDOM } from 'jsdom';
import { describe, expect, it } from 'vitest';
import NotFound from '../../src/components/not-found/NotFound.astro';
import { PAGE_LINKS } from '../../src/lib/site';

/** The page for an unknown address, as a visitor's browser gets it. */
async function renderNotFound(): Promise<HTMLElement> {
  const container = await AstroContainer.create();
  return new JSDOM(await container.renderToString(NotFound)).window.document.body;
}

describe('NotFound', () => {
  it('says there is no page here', async () => {
    expect(getByRole(await renderNotFound(), 'heading', { level: 1 }).textContent).toBe('We checked the lost and found.');
  });

  it("links to each of the home page's sections, like the header", async () => {
    const places = getByRole(await renderNotFound(), 'list', { name: 'Places on the site' });
    for (const page of PAGE_LINKS) {
      expect(getByRole(places, 'link', { name: page.label }).getAttribute('href')).toBe(page.href);
    }
  });

  it('links back home', async () => {
    expect(getByRole(await renderNotFound(), 'link', { name: 'Back home' }).getAttribute('href')).toBe('/');
  });

  it("keeps the box's pictures and words out of what a screen reader reads", async () => {
    const box = (await renderNotFound()).querySelector('section > [aria-hidden="true"]');
    expect(box?.textContent).toContain('Lost & found');
  });
});

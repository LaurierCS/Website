import { getAllByRole, getByRole, getByText, queryByRole, queryByText, within } from '@testing-library/dom';
import { experimental_AstroContainer as AstroContainer } from 'astro/container';
import { JSDOM } from 'jsdom';
import { describe, expect, it } from 'vitest';
import MtpSpotlight from '../../src/components/mtp/MtpSpotlight.astro';
import { MTP } from '../../src/content/mtp';
import type { MtpEdition, Speaker } from '../../src/lib/speakers';

const inBucket = (bucket: string, path: string) =>
  `https://example.supabase.co/storage/v1/object/public/${bucket}/${path}`;

const speaker = (name: string, role: string, company: string, links: Partial<Speaker> = {}): Speaker => ({
  name,
  role,
  company,
  linkedin: null,
  website: null,
  photo: inBucket('guest-photos', `${name}.jpg`),
  eventPhoto: inBucket('event-media', 'mtp/poster.png'),
  logo: inBucket('company-logos', `${company}.png`),
  cardLogo: inBucket('company-logos', `${company}-card.png`),
  colour: '#4285f4',
  ...links,
});

const EDITION: MtpEdition = {
  edition: 'Fall 2026',
  room: 'LH3094',
  speakers: [
    speaker('Sam Lee', 'Software Engineer', 'Google', { linkedin: 'https://www.linkedin.com/in/samlee/' }),
    speaker('Ria Shah', 'Analyst', 'RBC', { website: 'https://ria.dev' }),
    speaker('Jo Park', 'Product Owner', 'Google'),
  ],
};
const SPEAKERS = EDITION.speakers;

/** The spotlight as a visitor's browser gets it. */
async function renderSpotlight(speakers: readonly Speaker[] | null): Promise<HTMLElement> {
  const container = await AstroContainer.create();
  const edition = speakers && { ...EDITION, speakers };
  const html = await container.renderToString(MtpSpotlight, { props: { copy: MTP, edition } });
  return new JSDOM(html).window.document.body;
}

describe('MtpSpotlight', () => {
  it('sums the speakers up in a sentence: how many, and the companies they came from, each once', async () => {
    const page = await renderSpotlight(SPEAKERS);
    const sentence = getByText(page, /brought in/);
    expect(sentence.textContent?.replace(/\s+/g, ' ').trim()).toBe(
      'Fall 2026 brought in 3 speakers, from Google and RBC.',
    );
  });

  it("holds up each company's logo from its name, with the name itself left for screen readers", async () => {
    const page = await renderSpotlight(SPEAKERS);
    const google = getByText(page, 'Google', { selector: '[tabindex="0"] > span' }).parentElement;
    const logo = google?.querySelector('img');
    expect(logo?.getAttribute('src')).toBe(SPEAKERS[0]?.cardLogo);
    expect(logo?.getAttribute('alt')).toBe('');
  });

  it('shows the first speaker, and a face for each speaker to pick from, the first one picked', async () => {
    const page = await renderSpotlight(SPEAKERS);
    const shown = getByRole(page, 'group', { name: '1 of 3: Sam Lee' });
    expect(within(shown).getByRole('heading', { name: 'Sam Lee' })).toBeDefined();
    expect(within(shown).getByText('Software Engineer · Google')).toBeDefined();
    const faces = within(getByRole(page, 'list', { name: 'Pick a speaker' })).getAllByRole('button');
    expect(faces.map((face) => [face.getAttribute('aria-label'), face.getAttribute('aria-pressed')])).toEqual([
      ['Show Sam Lee, Google', 'true'],
      ['Show Ria Shah, RBC', 'false'],
      ['Show Jo Park, Google', 'false'],
    ]);
  });

  it('keeps the other speakers out of reach until stepped to', async () => {
    const page = await renderSpotlight(SPEAKERS);
    const slides = [...page.querySelectorAll<HTMLElement>('[data-speaker]')];
    expect(slides.map((slide) => slide.hasAttribute('inert'))).toEqual([false, true, true]);
  });

  it("counts each speaker's shot in the viewfinder by their place in the list", async () => {
    const page = await renderSpotlight(SPEAKERS);
    const slides = [...page.querySelectorAll<HTMLElement>('[data-speaker]')];
    expect(slides.map((slide) => within(slide).queryByText(/^\d+\/3$/)?.textContent?.trim())).toEqual([
      '1/3',
      '2/3',
      '3/3',
    ]);
  });

  it("links each speaker's LinkedIn and website, and leaves out the ones they don't have", async () => {
    const page = await renderSpotlight(SPEAKERS);
    const [sam, ria, jo] = [...page.querySelectorAll<HTMLElement>('[data-speaker]')];
    for (const connect of within(sam).getAllByRole('link', { name: /Connect with Sam Lee/ })) {
      expect(connect.getAttribute('href')).toBe('https://www.linkedin.com/in/samlee/');
      expect(connect.getAttribute('target')).toBe('_blank');
    }
    expect(within(ria).queryAllByRole('link', { name: /LinkedIn/ })).toEqual([]);
    for (const website of within(ria).getAllByRole('link', { name: "Ria Shah's website" })) {
      expect(website.getAttribute('href')).toBe('https://ria.dev');
    }
    expect(within(jo).queryAllByRole('link')).toEqual([]);
  });

  it("captions each speaker's print with the term and the room the event was in", async () => {
    const page = await renderSpotlight(SPEAKERS);
    const shown = getByRole(page, 'group', { name: '1 of 3: Sam Lee' });
    expect(within(shown).getByText('Meet the Professionals · Fall 2026')).toBeDefined();
    expect(within(shown).getByText('LH3094')).toBeDefined();
  });

  it('is the heading and the ask when there is no Meet the Professionals with speakers yet', async () => {
    const page = await renderSpotlight(null);
    expect(getByRole(page, 'heading', { name: MTP.title })).toBeDefined();
    expect(queryByText(page, /brought in/)).toBeNull();
    expect(getByRole(page, 'link', { name: new RegExp(MTP.pitch.action.label) })).toBeDefined();
  });

  it('steps back and on through the speakers with arrows', async () => {
    const page = await renderSpotlight(SPEAKERS);
    expect(getAllByRole(page, 'button', { name: 'Previous speaker' }).length).toBeGreaterThan(0);
    expect(getAllByRole(page, 'button', { name: 'Next speaker' }).length).toBeGreaterThan(0);
  });

  it('has no faces to pick from and no arrows with only one speaker', async () => {
    const page = await renderSpotlight(SPEAKERS.slice(0, 1));
    expect(queryByRole(page, 'list', { name: 'Pick a speaker' })).toBeNull();
    expect(queryByRole(page, 'button', { name: /speaker$/ })).toBeNull();
    expect(getByText(page, /brought in/).textContent?.replace(/\s+/g, ' ').trim()).toBe(
      'Fall 2026 brought in 1 speaker, from Google.',
    );
  });

  it('still asks people to speak at the next one when there are no speakers yet', async () => {
    const page = await renderSpotlight([]);
    expect(queryByRole(page, 'region', { name: 'Speakers' })).toBeNull();
    expect(getByRole(page, 'link', { name: new RegExp(MTP.pitch.action.label) }).getAttribute('href')).toBe(
      MTP.pitch.action.href,
    );
  });
});

import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createCompany, deleteCompany, listCompanies, updateCompany } from '../../src/lib/data/companies';
import { listGuestBook, listGuests } from '../../src/lib/data/guests';
import { UnavailableError } from '../../src/lib/server/errors';
import { cropLogo } from '../../src/lib/ui/crop-image';
import { imageFromUrl } from '../../src/lib/ui/remote-image';
import type { Company } from '../../src/types/company';
import type { Guest } from '../../src/types/guest';
import { mockAccess, SAM_ADMIN } from '../mocks/auth';
import { renderApp } from '../renderApp';

vi.mock('../../src/lib/auth/auth');
vi.mock('../../src/lib/data/companies');
vi.mock('../../src/lib/data/guests');
// The test browser can't draw on a canvas, so the logo's framing is faked here.
vi.mock('../../src/lib/ui/crop-image');
// Framing a saved logo again downloads it first; here it comes back as a file straight away.
vi.mock('../../src/lib/ui/remote-image');
// Nor can it measure a real image, which is how the cropper works out the frame. This stand-in reports a fixed
// frame when its button is pressed, the way the real one does once the logo has loaded. It matches `FRAME`.
vi.mock('react-easy-crop', async () => {
  const { createElement } = await import('react');
  return {
    default: ({ onCropComplete }: { onCropComplete: (area: unknown, pixels: unknown) => void }) =>
      createElement(
        'button',
        {
          type: 'button',
          onClick: () => onCropComplete({ x: 10, y: 0, width: 80, height: 100 }, { x: 40, y: 0, width: 300, height: 200 }),
        },
        'Pick this frame',
      ),
  };
});

const FRAME = { x: 40, y: 0, width: 300, height: 200 };
const LOGO_FILE = new File(['x'], 'rbc.png', { type: 'image/png' });
const FRAMED = { file: new File(['y'], 'rbc.png', { type: 'image/png' }), extension: 'png' };

const GOOGLE: Company = {
  id: '8b7c6d5e-4f3a-4b2c-9d1e-0f9a8b7c6d5e',
  name: 'Google',
  colour: '#4285f4',
  logoPath: 'logo-google.png',
  logoUrl: 'https://lcs.supabase.co/storage/v1/object/public/company-logos/logo-google.png',
  cardLogoPath: null,
  cardLogoUrl: null,
  link: null,
};
const RIPPLING: Company = {
  id: '9a8b7c6d-5e4f-4a3b-8c2d-1e0f9a8b7c6d',
  name: 'Rippling',
  colour: '#502d3c',
  logoPath: null,
  logoUrl: null,
  cardLogoPath: null,
  cardLogoUrl: null,
  link: null,
};
const ALEX: Guest = {
  id: '6e5d4c3b-2a1f-4e0d-9c8b-7a6f5e4d3c2b',
  name: 'Alex Astrum',
  title: null,
  companyId: GOOGLE.id,
  picturePath: null,
  pictureUrl: null,
  linkUrl: null,
};

beforeEach(() => {
  mockAccess(SAM_ADMIN);
  vi.mocked(listCompanies).mockResolvedValue([GOOGLE, RIPPLING]);
  vi.mocked(listGuests).mockResolvedValue([ALEX]);
});

describe('CompaniesPage', () => {
  it('lists every company with how many guests work there', async () => {
    renderApp('/guests/companies');

    expect(await screen.findByText('Google')).toBeInTheDocument();
    expect(await screen.findByText('1 guest')).toBeInTheDocument();
    expect(screen.getByText('0 guests')).toBeInTheDocument();
  });

  it('is linked from the guest book', async () => {
    vi.mocked(listGuestBook).mockResolvedValue([]);
    renderApp('/guests');

    expect(await screen.findByRole('link', { name: 'Companies' })).toHaveAttribute('href', '/guests/companies');
  });

  it("changes a company's name and keeps its logo", async () => {
    vi.mocked(updateCompany).mockResolvedValue();
    renderApp('/guests/companies');

    await userEvent.click(await screen.findByRole('button', { name: 'Edit Google' }));
    const sheet = await screen.findByRole('dialog', { name: 'Edit Google' });
    const name = within(sheet).getByLabelText('Name');
    await userEvent.clear(name);
    await userEvent.type(name, 'Alphabet');
    await userEvent.click(within(sheet).getByRole('button', { name: 'Save company' }));

    expect(updateCompany).toHaveBeenCalledWith(
      GOOGLE,
      { name: 'Alphabet', colour: '#4285f4', link: null },
      { face: { kind: 'keep' }, card: { kind: 'keep' } },
    );
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('adds a company with its face logo framed first', async () => {
    vi.mocked(cropLogo).mockResolvedValue(FRAMED);
    vi.mocked(createCompany).mockResolvedValue({ ...RIPPLING, name: 'RBC' });
    renderApp('/guests/companies');

    await userEvent.click(await screen.findByRole('button', { name: 'Add company' }));
    const sheet = await screen.findByRole('dialog', { name: 'Add a company' });
    await userEvent.type(within(sheet).getByLabelText('Name'), 'RBC');
    const faceLogo = within(sheet).getByRole('group', { name: "Logo in a speaker's face" });
    await userEvent.upload(within(faceLogo).getByLabelText(/Choose a logo/), LOGO_FILE);

    const framing = await screen.findByRole('dialog', { name: "Frame the logo for a speaker's face" });
    const keep = within(framing).getByRole('button', { name: 'Use this framing' });
    // Off until the cropper has reported the frame to keep.
    expect(keep).toBeDisabled();
    await userEvent.click(await within(framing).findByRole('button', { name: 'Pick this frame' }));
    await userEvent.click(keep);

    expect(cropLogo).toHaveBeenCalledWith({ file: LOGO_FILE, extension: 'png' }, FRAME, { width: 400, height: 400 });
    expect(screen.queryByRole('dialog', { name: /Frame the logo/ })).not.toBeInTheDocument();
    await userEvent.click(within(sheet).getByRole('button', { name: 'Add company' }));

    expect(createCompany).toHaveBeenCalledWith({ name: 'RBC', colour: '#268af9', link: null }, { face: FRAMED, card: null });
  });

  it('frames the card logo from the saved face logo, wide for the back of the card', async () => {
    const saved = { file: new File(['z'], 'logo.png', { type: 'image/png' }), extension: 'png' };
    vi.mocked(imageFromUrl).mockResolvedValue(saved);
    vi.mocked(cropLogo).mockResolvedValue(FRAMED);
    vi.mocked(updateCompany).mockResolvedValue();
    renderApp('/guests/companies');

    await userEvent.click(await screen.findByRole('button', { name: 'Edit Google' }));
    const sheet = await screen.findByRole('dialog', { name: 'Edit Google' });
    const cardLogo = within(sheet).getByRole('group', { name: 'Logo on the back of their card' });
    expect(within(cardLogo).getByText('Uses the face logo until you frame one for here.')).toBeInTheDocument();
    await userEvent.click(within(cardLogo).getByRole('button', { name: 'Frame again' }));

    const framing = await screen.findByRole('dialog', { name: 'Frame the logo for the back of a card' });
    await userEvent.click(await within(framing).findByRole('button', { name: 'Pick this frame' }));
    await userEvent.click(within(framing).getByRole('button', { name: 'Use this framing' }));
    await userEvent.click(within(sheet).getByRole('button', { name: 'Save company' }));

    expect(imageFromUrl).toHaveBeenCalledWith(GOOGLE.logoUrl, 'logo.png');
    expect(cropLogo).toHaveBeenCalledWith(saved, FRAME, { width: 900, height: 300 });
    expect(updateCompany).toHaveBeenCalledWith(GOOGLE, expect.anything(), {
      face: { kind: 'keep' },
      card: { kind: 'replace', image: FRAMED },
    });
  });

  it('says why a company could not be saved, and stays open', async () => {
    vi.mocked(updateCompany).mockRejectedValue(new UnavailableError("There's already a company called Rippling."));
    renderApp('/guests/companies');

    await userEvent.click(await screen.findByRole('button', { name: 'Edit Google' }));
    const sheet = await screen.findByRole('dialog', { name: 'Edit Google' });
    await userEvent.click(within(sheet).getByRole('button', { name: 'Save company' }));

    expect(await within(sheet).findByRole('alert')).toHaveTextContent("There's already a company called Rippling.");
  });

  it("saves a link to the company's own page", async () => {
    vi.mocked(updateCompany).mockResolvedValue();
    renderApp('/guests/companies');

    await userEvent.click(await screen.findByRole('button', { name: 'Edit Rippling' }));
    const sheet = await screen.findByRole('dialog', { name: 'Edit Rippling' });
    await userEvent.type(within(sheet).getByLabelText('Link'), 'https://linktr.ee/rippling');
    await userEvent.click(within(sheet).getByRole('button', { name: 'Save company' }));

    expect(updateCompany).toHaveBeenCalledWith(
      RIPPLING,
      { name: 'Rippling', colour: '#502d3c', link: 'https://linktr.ee/rippling' },
      { face: { kind: 'keep' }, card: { kind: 'keep' } },
    );
  });

  it("won't save a link that isn't a whole https address", async () => {
    renderApp('/guests/companies');

    await userEvent.click(await screen.findByRole('button', { name: 'Edit Rippling' }));
    const sheet = await screen.findByRole('dialog', { name: 'Edit Rippling' });
    await userEvent.type(within(sheet).getByLabelText('Link'), 'linktr.ee/rippling');
    await userEvent.click(within(sheet).getByRole('button', { name: 'Save company' }));

    expect(await within(sheet).findByText(/isn't a whole link/)).toBeInTheDocument();
    expect(updateCompany).not.toHaveBeenCalled();
  });

  it('deletes a company from its row after asking, naming it', async () => {
    vi.mocked(deleteCompany).mockResolvedValue();
    renderApp('/guests/companies');

    await userEvent.click(await screen.findByRole('button', { name: 'Delete Google' }));
    const confirm = await screen.findByRole('dialog', { name: 'Delete Google?' });
    await userEvent.click(within(confirm).getByRole('button', { name: 'Delete' }));

    expect(deleteCompany).toHaveBeenCalledWith(GOOGLE);
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  });

  it('keeps Delete out of the edit sheet', async () => {
    renderApp('/guests/companies');

    await userEvent.click(await screen.findByRole('button', { name: 'Edit Google' }));
    const sheet = await screen.findByRole('dialog', { name: 'Edit Google' });
    expect(within(sheet).queryByRole('button', { name: /Delete/ })).not.toBeInTheDocument();
  });

  it("says why a company couldn't be deleted, and keeps asking", async () => {
    vi.mocked(deleteCompany).mockRejectedValue(new UnavailableError("Google couldn't be deleted."));
    renderApp('/guests/companies');

    await userEvent.click(await screen.findByRole('button', { name: 'Delete Google' }));
    const confirm = await screen.findByRole('dialog', { name: 'Delete Google?' });
    await userEvent.click(within(confirm).getByRole('button', { name: 'Delete' }));

    expect(await within(confirm).findByRole('alert')).toHaveTextContent("Google couldn't be deleted.");
  });

  it('shows no companies as none yet, not as a failure', async () => {
    vi.mocked(listCompanies).mockResolvedValue([]);
    renderApp('/guests/companies');

    expect(await screen.findByText('No companies yet.')).toBeInTheDocument();
  });
});

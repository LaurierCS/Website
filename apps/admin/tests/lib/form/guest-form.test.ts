import {
  changedGuestFields,
  EMPTY_GUEST_FORM,
  GuestFormSchema,
  guestFormValuesFor,
  toGuestFields,
} from '../../../src/lib/form/guest-form';
import type { Guest } from '../../../src/types/guest';

const STEPHANIE: Guest = {
  id: '5d4c3b2a-1f0e-4d9c-8b7a-6f5e4d3c2b1a',
  name: 'Stephanie Yee',
  title: 'Infra Transformation Senior Manager',
  companyId: '9a8b7c6d-5e4f-4a3b-8c2d-1e0f9a8b7c6d',
  picturePath: null,
  pictureUrl: null,
  linkUrl: 'https://www.linkedin.com/in/stephanie-yee',
};

describe('GuestFormSchema', () => {
  it('needs a name', () => {
    expect(GuestFormSchema.safeParse({ ...EMPTY_GUEST_FORM, name: '  ' }).success).toBe(false);
  });

  const LINKS = ['', 'https://www.linkedin.com/in/stephanie-yee', 'https://stephanieyee.dev'];
  it.each(LINKS)('accepts the link %j', (linkUrl) => {
    expect(GuestFormSchema.safeParse({ ...EMPTY_GUEST_FORM, name: 'Stephanie', linkUrl }).success).toBe(true);
  });

  it.each(['linkedin.com/in/stephanie', 'not a link', 'ftp://example.com'])('refuses the link %j', (linkUrl) => {
    expect(GuestFormSchema.safeParse({ ...EMPTY_GUEST_FORM, name: 'Stephanie', linkUrl }).success).toBe(false);
  });
});

describe('the guest form and a saved guest', () => {
  it('fills in the form from a guest and saves it back unchanged', () => {
    const values = GuestFormSchema.parse(guestFormValuesFor(STEPHANIE, []));

    expect(toGuestFields(values)).toEqual({
      name: STEPHANIE.name,
      title: STEPHANIE.title,
      companyId: STEPHANIE.companyId,
      linkUrl: STEPHANIE.linkUrl,
    });
  });

  it('saves an empty role, company and link as none', () => {
    expect(toGuestFields(GuestFormSchema.parse({ ...EMPTY_GUEST_FORM, name: ' Stephanie ' }))).toEqual({
      name: 'Stephanie',
      title: null,
      companyId: null,
      linkUrl: null,
    });
  });

  it('keeps only the fields that were changed', () => {
    const values = GuestFormSchema.parse({ ...guestFormValuesFor(STEPHANIE, []), companyId: '' });

    expect(changedGuestFields(values, { companyId: true })).toEqual({ companyId: null });
  });
});

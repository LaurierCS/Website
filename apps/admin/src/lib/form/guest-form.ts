/**
 * The guest form's values and how they turn into what is saved. The name rule comes from `GuestSchema`, so the
 * form and the guest book can't disagree about what a guest needs.
 */
import { z } from 'zod';
import { type Guest, type GuestFields, GuestSchema } from '../../types/guest';

const WEB_LINK = z.url({ protocol: /^https?$/ });

export const GuestFormSchema = z.object({
  name: GuestSchema.shape.name,
  title: z.string(),
  // The company list's "No company" choice is empty.
  companyId: z.union([z.literal(''), z.uuid()]),
  linkUrl: z
    .string()
    .trim()
    .refine(
      (value) => value === '' || WEB_LINK.safeParse(value).success,
      "That isn't a whole link. Paste the full address, like https://www.linkedin.com/in/their-name.",
    ),
  /** The events they speak at; their photos can only be tagged with them at these. */
  eventIds: z.array(z.uuid()),
});
export type GuestFormValues = z.input<typeof GuestFormSchema>;
export type CheckedGuestForm = z.output<typeof GuestFormSchema>;

/** Which of the guest's own fields the exec changed, as React Hook Form reports them. Events are saved as a whole. */
export type ChangedGuestFields = Partial<Readonly<Record<keyof GuestFields, boolean | undefined>>>;

export const EMPTY_GUEST_FORM: GuestFormValues = { name: '', title: '', companyId: '', linkUrl: '', eventIds: [] };

/** The form filled in from a saved guest and the events they speak at. */
export function guestFormValuesFor(guest: Guest, eventIds: readonly string[]): GuestFormValues {
  return {
    name: guest.name,
    title: guest.title ?? '',
    companyId: guest.companyId ?? '',
    linkUrl: guest.linkUrl ?? '',
    eventIds: [...eventIds],
  };
}

/** The guest's own fields as they are saved: trimmed, with an empty role, company or link as no value. */
export function toGuestFields(values: CheckedGuestForm): GuestFields {
  return {
    name: values.name.trim(),
    title: values.title.trim() || null,
    companyId: values.companyId || null,
    linkUrl: values.linkUrl || null,
  };
}

/** Only the fields the exec changed, so saving an edit leaves everything else exactly as it was. */
export function changedGuestFields(values: CheckedGuestForm, changed: ChangedGuestFields): Partial<GuestFields> {
  const fields = toGuestFields(values);
  return {
    ...(changed.name && { name: fields.name }),
    ...(changed.title && { title: fields.title }),
    ...(changed.companyId && { companyId: fields.companyId }),
    ...(changed.linkUrl && { linkUrl: fields.linkUrl }),
  };
}

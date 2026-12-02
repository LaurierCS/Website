/**
 * The company form's values and how they turn into what is saved. The name and colour rules come from
 * `CompanySchema`, so the company sheet and a CSV import can't disagree about what a company needs.
 */
import { z } from 'zod';
import { COMPANY_LINK, type CompanyFields, CompanySchema } from '../../types/company';

export const CompanyFormSchema = CompanySchema.pick({ name: true, colour: true }).extend({
  // Empty means no link.
  link: z
    .string()
    .trim()
    .refine(
      (value) => value === '' || COMPANY_LINK.safeParse(value).success,
      "That isn't a whole link. Paste the full address, like https://linktr.ee/their-club.",
    ),
});
export type CompanyFormValues = z.input<typeof CompanyFormSchema>;

/** The company's fields as they are saved: a trimmed name, the colour in lower case and an empty link as none. */
export function toCompanyFields(values: z.output<typeof CompanyFormSchema>): CompanyFields {
  return { name: values.name.trim(), colour: values.colour.toLowerCase(), link: values.link || null };
}

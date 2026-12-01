/**
 * Adding a company or changing one, from Companies, in a sheet: its name, its brand colour, its link and its two
 * logos, each framed for where it shows on the site (a speaker's face, the back of their card) and shown there in
 * that colour. If it can't be saved (a name already taken, Supabase down) it says why and stays open. Deleting a
 * company is on its row on Companies, like deleting an event.
 */
import { zodResolver } from '@hookform/resolvers/zod';
import { useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { z } from 'zod';
import { useCreateCompany, useUpdateCompany } from '../../hooks/useCompanies';
import { messageFor } from '../../lib/server/errors';
import type { PictureChange } from '../../lib/ui/images';
import { type Company, COMPANY_LINK, CompanySchema, type LogoChanges } from '../../types/company';
import { Button } from '../ui/Button';
import { FIELD_INPUT } from '../ui/field-styles';
import { FormField } from '../ui/FormField';
import { Sheet } from '../ui/Sheet';
import { LogoField } from './LogoField';

const CompanyFormSchema = CompanySchema.pick({ name: true, colour: true }).extend({
  // Empty means no link.
  link: z
    .string()
    .trim()
    .refine(
      (value) => value === '' || COMPANY_LINK.safeParse(value).success,
      "That isn't a whole link. Paste the full address, like https://linktr.ee/their-club.",
    ),
});

const KEEP_BOTH: LogoChanges<PictureChange> = { face: { kind: 'keep' }, card: { kind: 'keep' } };

// A neutral starting colour; most companies' own colour is on their logo or website.
const START_COLOUR = '#268af9';

type CompanySheetProps = {
  /** The company to change, or null to add a new one. */
  company: Company | null;
  /** Called once it's saved. */
  onDone: () => void;
  onClose: () => void;
};

export function CompanySheet({ company, onDone, onClose }: CompanySheetProps) {
  const create = useCreateCompany();
  const update = useUpdateCompany();
  const saving = create.isPending || update.isPending;
  const failed = create.isError ? create.error : update.isError ? update.error : null;
  const { register, handleSubmit, control, formState } = useForm<z.input<typeof CompanyFormSchema>>({
    resolver: zodResolver(CompanyFormSchema),
    defaultValues: {
      name: company?.name ?? '',
      colour: company?.colour ?? START_COLOUR,
      link: company?.link ?? '',
    },
  });
  const colour = useWatch({ control, name: 'colour' });
  const [logos, setLogos] = useState<LogoChanges<PictureChange>>(KEEP_BOTH);

  const save = handleSubmit(({ name, colour: chosen, link }) => {
    const fields = { name: name.trim(), colour: chosen, link: link || null };
    if (company) {
      update.mutate({ company, fields, logos }, { onSuccess: onDone });
    } else {
      const chosen = (change: PictureChange) => (change.kind === 'replace' ? change.image : null);
      create.mutate({ fields, logos: { face: chosen(logos.face), card: chosen(logos.card) } }, { onSuccess: onDone });
    }
  });

  return (
    <Sheet
      kicker="Companies"
      title={company ? `Edit ${company.name}` : 'Add a company'}
      closeLabel="Cancel"
      onClose={onClose}
    >
      <form noValidate className="grid gap-5" onSubmit={(submit) => void save(submit)}>
        <FormField id="company-name" label="Name" required error={formState.errors.name?.message}>
          {(input) => (
            <input {...input} {...register('name')} autoComplete="off" className={FIELD_INPUT} placeholder="Shopify" />
          )}
        </FormField>
        <FormField
          id="company-colour"
          label="Colour"
          hint="Their brand colour: the dot beside their name, and the ring and ribbon round their logo."
          error={formState.errors.colour?.message}
        >
          {(input) => (
            <input
              {...input}
              {...register('colour')}
              type="color"
              className="block h-12 w-24 cursor-pointer rounded-field border-2 border-line bg-deep p-1"
            />
          )}
        </FormField>
        <FormField
          id="company-link"
          label="Link"
          hint="Their Instagram, Linktree or website. Their chip on an event's page opens it."
          error={formState.errors.link?.message}
        >
          {(input) => (
            <input
              {...input}
              {...register('link')}
              type="url"
              inputMode="url"
              autoComplete="off"
              className={FIELD_INPUT}
              placeholder="https://linktr.ee/…"
            />
          )}
        </FormField>
        <LogoField
          place="face"
          currentUrl={company?.logoUrl ?? null}
          colour={colour}
          value={logos.face}
          onChange={(face) => setLogos((current) => ({ ...current, face }))}
        />
        <LogoField
          place="card"
          currentUrl={company?.cardLogoUrl ?? null}
          fallbackUrl={company?.logoUrl ?? null}
          colour={colour}
          value={logos.card}
          onChange={(card) => setLogos((current) => ({ ...current, card }))}
        />
        {failed && (
          <p role="alert" className="rounded-field bg-danger px-3 py-2 text-danger-ink">
            {`${messageFor(failed)} Nothing was saved.`}
          </p>
        )}
        <Button type="submit" variant="primary" size="small" disabled={saving} className="sm:w-fit">
          {saving ? 'Saving…' : company ? 'Save company' : 'Add company'}
        </Button>
      </form>
    </Sheet>
  );
}

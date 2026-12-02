/** Companies loaded and cached by TanStack Query, and adding, changing, importing or deleting them. */
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { type ReadyImport, rowsToSave } from '../lib/csv/csv-import';
import { createCompany, deleteCompany, importCompanies, listCompanies, updateCompany } from '../lib/data/companies';
import type { CheckedImage, PictureChange } from '../lib/ui/images';
import type { Company, CompanyFields, LogoChanges } from '../types/company';
import { PARTNERS_KEY } from './useEventPartners';
import { GUESTS_KEY } from './useGuests';

const COMPANIES_KEY = ['companies'] as const;

export function useCompanies() {
  return useQuery({ queryKey: COMPANIES_KEY, queryFn: listCompanies });
}

/**
 * Refreshes the companies, the guests whose guest book shows each one's name and colour, and every event's
 * partners, which show them too.
 */
function useRefreshCompanies() {
  const queryClient = useQueryClient();
  return () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: COMPANIES_KEY }),
      queryClient.invalidateQueries({ queryKey: GUESTS_KEY }),
      queryClient.invalidateQueries({ queryKey: PARTNERS_KEY }),
    ]);
}

export function useCreateCompany() {
  const refresh = useRefreshCompanies();
  return useMutation({
    mutationFn: ({ fields, logos }: { fields: CompanyFields; logos: LogoChanges<CheckedImage | null> }) =>
      createCompany(fields, logos),
    onSuccess: refresh,
  });
}

type CompanyChanges = { company: Company; fields: CompanyFields; logos: LogoChanges<PictureChange> };

export function useUpdateCompany() {
  const refresh = useRefreshCompanies();
  return useMutation({
    mutationFn: ({ company, fields, logos }: CompanyChanges) => updateCompany(company, fields, logos),
    onSuccess: refresh,
  });
}

/** Saves a checked CSV import of companies, all or nothing. */
export function useImportCompanies() {
  const refresh = useRefreshCompanies();
  return useMutation({
    mutationFn: (plan: ReadyImport<Company, CompanyFields>) => importCompanies(rowsToSave(plan)),
    onSuccess: refresh,
  });
}

export function useDeleteCompany() {
  const refresh = useRefreshCompanies();
  return useMutation({ mutationFn: (company: Company) => deleteCompany(company), onSuccess: refresh });
}

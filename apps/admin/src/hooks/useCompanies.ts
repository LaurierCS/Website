/** Companies loaded and cached by TanStack Query, and adding or changing one. */
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { createCompany, listCompanies, updateCompany } from '../lib/data/companies';
import type { CheckedImage, PictureChange } from '../lib/ui/images';
import type { Company, CompanyFields, LogoChanges } from '../types/company';
import { GUESTS_KEY } from './useGuests';

const COMPANIES_KEY = ['companies'] as const;

export function useCompanies() {
  return useQuery({ queryKey: COMPANIES_KEY, queryFn: listCompanies });
}

/** Refreshes the companies, and the guests whose guest book shows each one's name and colour. */
function useRefreshCompanies() {
  const queryClient = useQueryClient();
  return () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: COMPANIES_KEY }),
      queryClient.invalidateQueries({ queryKey: GUESTS_KEY }),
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

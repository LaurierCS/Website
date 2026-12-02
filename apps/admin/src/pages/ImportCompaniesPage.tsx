/**
 * Importing companies from a CSV file, as a print order: the file is checked against the saved companies, the new
 * and updated ones come out of the press as their faces on the site, and Import saves all of them or none.
 */
import { COMPANY_IMPORT } from '../components/guests/company-import';
import { ImportCompanyCard } from '../components/guests/ImportCompanyCard';
import { CsvImport } from '../components/ui/CsvImport';
import { CsvImportPage } from '../components/ui/CsvImportPage';
import type { ImportView } from '../components/ui/import-view';
import { useCompanies, useImportCompanies } from '../hooks/useCompanies';
import { COMPANIES_CSV } from '../lib/csv/companies-csv';
import { PATHS } from '../paths';
import type { Company, CompanyFields } from '../types/company';

const BACK = { to: PATHS.companies, section: 'Companies' };

const VIEW: ImportView<Company, CompanyFields> = { ...COMPANY_IMPORT, front: (entry) => <ImportCompanyCard entry={entry} /> };

export function ImportCompaniesPage() {
  const companies = useCompanies();
  const saver = useImportCompanies();
  return (
    <CsvImportPage title="Import companies" back={BACK} loadingLabel="Loading the companies" queries={[companies]}>
      {companies.data && <CsvImport format={COMPANIES_CSV} saved={companies.data} view={VIEW} saver={saver} back={BACK} />}
    </CsvImportPage>
  );
}

/**
 * Importing team members from a CSV file, as a print order: the file is checked against the saved team, the new
 * and updated members come out of the press as the crew badges they will be, and Import saves all of them or
 * none.
 */
import { ImportBadge } from '../components/team/ImportBadge';
import { MEMBER_IMPORT } from '../components/team/member-import';
import { CsvImport } from '../components/ui/CsvImport';
import { CsvImportPage } from '../components/ui/CsvImportPage';
import type { ImportView } from '../components/ui/import-view';
import { useImportTeam, useTeam } from '../hooks/useTeam';
import { TEAM_CSV } from '../lib/csv/team-csv';
import { PATHS } from '../paths';
import type { MemberFields, TeamMember } from '../types/team';

const BACK = { to: PATHS.team, section: 'Team' };

const VIEW: ImportView<TeamMember, MemberFields> = { ...MEMBER_IMPORT, front: (entry) => <ImportBadge entry={entry} /> };

export function ImportTeamPage() {
  const team = useTeam();
  const saver = useImportTeam();
  return (
    <CsvImportPage title="Import team" back={BACK} loadingLabel="Loading the team" queries={[team]}>
      {team.data && <CsvImport format={TEAM_CSV} saved={team.data} view={VIEW} saver={saver} back={BACK} />}
    </CsvImportPage>
  );
}

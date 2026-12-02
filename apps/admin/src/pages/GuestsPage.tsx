/**
 * The Guests section: every guest speaker in one guest book, newest first, with their company and how many events
 * and photos they're in. It searches by name, role or company, links to adding a guest and to the companies (and
 * their logos), exports and imports the guests as a CSV file, and after a save says who was saved and marks their
 * line.
 */
import { Building2, Plus, RotateCw } from 'lucide-react';
import { useState } from 'react';
import { useLocation, useNavigate } from 'react-router';
import { DOODLES } from '../assets/brand';
import { findGuests } from '../components/guests/find-guests';
import { GuestBook } from '../components/guests/GuestBook';
import { Button } from '../components/ui/Button';
import { ButtonLink } from '../components/ui/ButtonLink';
import { ExportCsvButton } from '../components/ui/ExportCsvButton';
import { ImportCsvLink } from '../components/ui/ImportCsvLink';
import { SavedNotice } from '../components/ui/SavedNotice';
import { ScrapbookWord } from '../components/ui/ScrapbookWord';
import { SearchField } from '../components/ui/SearchField';
import { StateBlock } from '../components/ui/StateBlock';
import { useCompanies } from '../hooks/useCompanies';
import { useGuestBook, useGuests } from '../hooks/useGuests';
import { csvFile } from '../lib/csv/csv-formats';
import { guestsCsv } from '../lib/csv/guests-csv';
import { messageFor } from '../lib/server/errors';
import { clubToday } from '../lib/time/dates';
import { savedNameFrom } from '../lib/ui/saved-notice';
import { PATHS } from '../paths';

export function GuestsPage() {
  const navigate = useNavigate();
  const saved = savedNameFrom(useLocation().state);

  return (
    <main className="mx-auto max-w-6xl px-4 py-10 sm:px-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <h1>
            <ScrapbookWord word="Guests" className="text-hero" />
          </h1>
          <img src={DOODLES.asterisk} alt="" className="hidden h-10 w-auto sm:block" />
        </div>
        <div className="flex flex-wrap gap-3">
          <ButtonLink to={PATHS.companies} variant="quiet" size="small" icon={<Building2 aria-hidden="true" className="size-4" />}>
            Companies
          </ButtonLink>
          <ExportGuestsButton />
          <ImportCsvLink to={PATHS.importGuests} />
          <AddGuestLink />
        </div>
      </div>
      {saved && (
        <div className="mt-6">
          {/* Dismissing also clears it from the history entry, so going back here doesn't show it again. */}
          <SavedNotice message={`Saved "${saved}".`} onDismiss={() => navigate('.', { replace: true, state: null })} />
        </div>
      )}
      <div className="mt-6">
        <GuestBookResults savedName={saved} />
      </div>
    </main>
  );
}

/** The guest book, or why it isn't shown: still loading, failed, or nobody yet. */
function GuestBookResults({ savedName }: { savedName: string | null }) {
  const book = useGuestBook();
  const [query, setQuery] = useState('');

  switch (book.status) {
    case 'pending':
      return <GuestBookSkeleton />;
    case 'error':
      return (
        <StateBlock
          tone="failed"
          mascot="doug"
          title={messageFor(book.error)}
          body="Check your connection, then try again. Nothing was changed."
          action={
            <Button
              variant="primary"
              size="small"
              icon={<RotateCw aria-hidden="true" className="size-4" />}
              onClick={() => void book.refetch()}
            >
              Try again
            </Button>
          }
        />
      );
    case 'success': {
      if (book.data.length === 0) {
        return (
          <StateBlock
            tone="calm"
            mascot="krill"
            title="The guest book is empty."
            body="Add the first speaker and they'll sign in here."
            action={<AddGuestLink />}
          />
        );
      }
      const found = findGuests(book.data, query);
      return (
        <div className="grid gap-6">
          <div className="sm:max-w-md">
            <SearchField label="Find a guest" placeholder="Name, role or company" value={query} onChange={setQuery} />
          </div>
          {found.length > 0 ? (
            <GuestBook lines={found} savedName={savedName} />
          ) : (
            <StateBlock
              tone="calm"
              mascot="coco"
              title={`Nobody matches "${query.trim()}".`}
              body="Check the spelling, or search by their company instead."
              action={
                <Button variant="quiet" size="small" onClick={() => setQuery('')}>
                  Clear the search
                </Button>
              }
            />
          )}
        </div>
      );
    }
  }
}

/** Saves every guest as a CSV file, with each one's company by name. */
function ExportGuestsButton() {
  const guests = useGuests();
  const companies = useCompanies();
  const getFile =
    guests.status === 'success' && companies.status === 'success'
      ? () => csvFile(guestsCsv(companies.data), guests.data, clubToday())
      : null;
  return <ExportCsvButton getFile={getFile} />;
}

/** Grey lines in the shape of the guest book's, shown while it loads. */
function GuestBookSkeleton() {
  return (
    <div
      role="status"
      aria-label="Loading the guest book"
      aria-busy="true"
      className="grid gap-4 rounded-card border border-line bg-card py-6 pr-4 pl-9 sm:pl-16"
    >
      {[0, 1, 2, 3].map((line) => (
        <div key={line} className="flex animate-pulse items-center gap-4 motion-reduce:animate-none">
          <div className="size-14 shrink-0 rounded-md bg-slate sm:size-16" />
          <div className="grid flex-1 gap-2">
            <div className="h-4 w-1/3 rounded-full bg-slate" />
            <div className="h-3 w-1/4 rounded-full bg-slate" />
          </div>
        </div>
      ))}
    </div>
  );
}

function AddGuestLink() {
  return (
    <ButtonLink to={PATHS.newGuest} variant="primary" size="small" icon={<Plus aria-hidden="true" className="size-4" />}>
      Add guest
    </ButtonLink>
  );
}

/**
 * The admin's pages and which URL shows each. Every page except the login sits behind `RequireAdmin`, so a
 * signed-out visitor is sent to the login even from an unknown URL. A new section is one route inside the admin
 * layout plus one entry in its nav. The app and the tests both build their router from this list.
 *
 * Each page is its own download, fetched the first time its URL opens, so signing in doesn't load the event
 * form or the team page. The access check and the layout that every page needs load up front.
 */
import { Navigate, type RouteObject } from 'react-router';
import { AdminLayout } from './components/layout/AdminLayout';
import { RequireAdmin } from './components/layout/RequireAdmin';
import { RouteError } from './components/layout/RouteError';
import { Loader } from './components/ui/Loader';
import { PATHS } from './paths';

// Shown while the first page of a visit downloads.
const OPENING = <Loader label="Opening the admin…" />;

// Shown instead of a page that crashed or couldn't be loaded. Inside the layout it replaces only the page, so the
// header and its links stay; the outer ones cover the login and the access check.
const PAGE_ERROR = <RouteError />;

export const routes: RouteObject[] = [
  {
    path: PATHS.login,
    hydrateFallbackElement: OPENING,
    errorElement: PAGE_ERROR,
    lazy: async () => ({ Component: (await import('./pages/LoginPage')).LoginPage }),
  },
  {
    element: <RequireAdmin />,
    hydrateFallbackElement: OPENING,
    errorElement: PAGE_ERROR,
    children: [
      {
        element: <AdminLayout />,
        children: [
          {
            errorElement: PAGE_ERROR,
            children: [
              { index: true, element: <Navigate to={PATHS.events} replace /> },
              { path: PATHS.events, lazy: async () => ({ Component: (await import('./pages/EventsPage')).EventsPage }) },
              { path: PATHS.newEvent, lazy: async () => ({ Component: (await import('./pages/NewEventPage')).NewEventPage }) },
              { path: PATHS.importEvents, lazy: async () => ({ Component: (await import('./pages/ImportEventsPage')).ImportEventsPage }) },
              { path: PATHS.editEvent, lazy: async () => ({ Component: (await import('./pages/EditEventPage')).EditEventPage }) },
              {
                path: PATHS.importAttendance,
                lazy: async () => ({ Component: (await import('./pages/ImportAttendancePage')).ImportAttendancePage }),
              },
              { path: PATHS.team, lazy: async () => ({ Component: (await import('./pages/TeamPage')).TeamPage }) },
              { path: PATHS.newMember, lazy: async () => ({ Component: (await import('./pages/NewMemberPage')).NewMemberPage }) },
              { path: PATHS.importTeam, lazy: async () => ({ Component: (await import('./pages/ImportTeamPage')).ImportTeamPage }) },
              { path: PATHS.editMember, lazy: async () => ({ Component: (await import('./pages/EditMemberPage')).EditMemberPage }) },
              { path: PATHS.photos, lazy: async () => ({ Component: (await import('./pages/PhotosPage')).PhotosPage }) },
              { path: PATHS.uploadPhotos, lazy: async () => ({ Component: (await import('./pages/UploadPhotosPage')).UploadPhotosPage }) },
              { path: PATHS.editPhoto, lazy: async () => ({ Component: (await import('./pages/EditPhotoPage')).EditPhotoPage }) },
              { path: PATHS.guests, lazy: async () => ({ Component: (await import('./pages/GuestsPage')).GuestsPage }) },
              { path: PATHS.newGuest, lazy: async () => ({ Component: (await import('./pages/NewGuestPage')).NewGuestPage }) },
              { path: PATHS.importGuests, lazy: async () => ({ Component: (await import('./pages/ImportGuestsPage')).ImportGuestsPage }) },
              { path: PATHS.companies, lazy: async () => ({ Component: (await import('./pages/CompaniesPage')).CompaniesPage }) },
              {
                path: PATHS.importCompanies,
                lazy: async () => ({ Component: (await import('./pages/ImportCompaniesPage')).ImportCompaniesPage }),
              },
              { path: PATHS.editGuest, lazy: async () => ({ Component: (await import('./pages/EditGuestPage')).EditGuestPage }) },
              { path: PATHS.home, lazy: async () => ({ Component: (await import('./pages/HomePage')).HomePage }) },
              { path: '*', lazy: async () => ({ Component: (await import('./pages/NotFoundPage')).NotFoundPage }) },
            ],
          },
        ],
      },
    ],
  },
];

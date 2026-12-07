/** Every route path in the admin, in one place so links and redirects can't drift apart. */
export const PATHS = {
  login: '/login',
  events: '/events',
  newEvent: '/events/new',
  importEvents: '/events/import',
  /** Fill in with React Router's `generatePath(PATHS.editEvent, { id })`. */
  editEvent: '/events/:id',
  /** Fill in with React Router's `generatePath(PATHS.importAttendance, { id })`. */
  importAttendance: '/events/:id/attendance/import',
  team: '/team',
  newMember: '/team/new',
  importTeam: '/team/import',
  /** Fill in with React Router's `generatePath(PATHS.editMember, { id })`. */
  editMember: '/team/:id',
  photos: '/photos',
  uploadPhotos: '/photos/upload',
  /** Fill in with React Router's `generatePath(PATHS.editPhoto, { id })`. */
  editPhoto: '/photos/:id',
  guests: '/guests',
  newGuest: '/guests/new',
  importGuests: '/guests/import',
  companies: '/guests/companies',
  importCompanies: '/guests/companies/import',
  /** Fill in with React Router's `generatePath(PATHS.editGuest, { id })`. */
  editGuest: '/guests/:id',
  home: '/home',
} as const;

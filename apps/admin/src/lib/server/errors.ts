/**
 * Errors the admin shows to people. A failed request throws one of these, so a page can tell "failed to load"
 * apart from "there are none" and show a message that is safe to read.
 */

/** Supabase could not be reached or refused the request. The message is written for the person using the admin. */
export class UnavailableError extends Error {}

/** The fields a save can clash on. A new one is one more entry here. */
export type ConflictField = 'slug' | 'username';

/**
 * The save clashed with something that already exists, like an event link name another event uses. `field` names
 * the form field to point at. The message is written for the person using the admin.
 */
export class ConflictError extends Error {
  readonly field: ConflictField;

  constructor(message: string, field: ConflictField, options?: ErrorOptions) {
    super(message, options);
    this.field = field;
  }
}

/** A message that is safe to show for anything thrown: ours as written, anything else as a generic one. */
export function messageFor(error: unknown): string {
  return error instanceof UnavailableError || error instanceof ConflictError ? error.message : 'Something went wrong.';
}

/** Why a save failed, as a form shows it: under the field it clashed on, or above the form when it's no field's. */
export type SaveError = Readonly<{ message: string; field: ConflictField | null }>;

export function saveErrorFor(error: unknown): SaveError {
  return { message: messageFor(error), field: error instanceof ConflictError ? error.field : null };
}

/**
 * What the check-in and feedback pages may send, checked before anything reaches the database. No imports, so the
 * rules run (and are tested) the same anywhere. The admin and the site keep their own copies of the username rules
 * for their forms' messages; this copy is the one that decides, and the database's checks back it up.
 */

export const LAURIER_DOMAINS = ['mylaurier.ca', 'wlu.ca'] as const;
export type LaurierDomain = (typeof LAURIER_DOMAINS)[number];

/** Every capital letter except I, L and O, which look like 1, 1 and 0; a code is 4 of them. */
const CODE_RULE = /^[ABCDEFGHJKMNPQRSTUVWXYZ]{4}$/;

/** A student username is 4 letters and 4 digits (`smit1234`); a staff username is letters, digits and dots. */
const USERNAME_RULES: Readonly<Record<LaurierDomain, RegExp>> = {
  'mylaurier.ca': /^[a-z]{4}[0-9]{4}$/,
  'wlu.ca': /^[a-z0-9.]+$/,
};

const NAME_MAX = 60;

/** `qr` when the code came in the QR code's link, `typed` when they typed it. */
export type CheckinSource = 'qr' | 'typed';

/** A check-in as the database saves it: trimmed names, a lower-case Laurier email and an upper-case code. */
export type Checkin = Readonly<{
  code: string;
  firstName: string;
  lastName: string;
  email: string;
  source: CheckinSource;
}>;

/**
 * What a submit's body says: a check-in to try, a code that can't be anyone's (so it is simply wrong), or input
 * the page should never have sent, with what is wrong with it.
 */
export type ReadSubmit =
  | Readonly<{ kind: 'checkin'; checkin: Checkin }>
  | Readonly<{ kind: 'wrong_code' }>
  | Readonly<{ kind: 'invalid'; problems: readonly string[] }>;

/** A feedback answer after its key, rating and optional comment pass validation. */
export type Feedback = Readonly<{ key: string; rating: number; comment: string | null }>;

/** A feedback key read from a request, or the input problem to return to its caller. */
export type ReadKey =
  | Readonly<{ kind: 'ok'; key: string }>
  | Readonly<{ kind: 'invalid'; problems: readonly string[] }>;

/** Reads a non-empty feedback key without accepting values that can be echoed from malformed requests. */
export function readKey(body: Readonly<Record<string, unknown>>): ReadKey {
  const key = text(body.key);
  return key === '' ? { kind: 'invalid', problems: ['key is required.'] } : { kind: 'ok', key };
}

/** Reads feedback input; only trimmed comments reach the database, where empty comments are stored as null. */
export function readFeedback(body: Readonly<Record<string, unknown>>):
  | Readonly<{ kind: 'ok' } & Feedback>
  | Readonly<{ kind: 'invalid'; problems: readonly string[] }> {
  const keyResult = readKey(body);
  const rating = body.rating;
  const rawComment = body.comment;
  const comment = typeof rawComment === 'string' ? rawComment.trim() : rawComment === undefined ? null : undefined;
  const problems = [...(keyResult.kind === 'invalid' ? keyResult.problems : [])];

  const halfStars = typeof rating === 'number' && Number.isFinite(rating) && Number.isInteger(rating * 2);
  if (!halfStars || rating < 0.5 || rating > 5) {
    problems.push('rating must be a number from 0.5 to 5 in half-star increments.');
  }
  if (comment === undefined) problems.push('comment must be a string when provided.');
  else if (comment !== null && comment.length > 1000) problems.push('comment is longer than 1000 characters.');

  if (problems.length > 0 || keyResult.kind !== 'ok' || typeof rating !== 'number' || comment === undefined) {
    return { kind: 'invalid', problems };
  }
  return { kind: 'ok', key: keyResult.key, rating, comment: comment === '' ? null : comment };
}

const text = (value: unknown): string => (typeof value === 'string' ? value.trim() : '');

function nameProblem(label: string, name: string): string | null {
  if (name === '') return `${label} is required.`;
  return name.length > NAME_MAX ? `${label} is longer than ${NAME_MAX} characters.` : null;
}

function isDomain(value: unknown): value is LaurierDomain {
  return LAURIER_DOMAINS.some((domain) => domain === value);
}

/** Reads a submit's body: `{ code, firstName, lastName, username, domain, source }`. */
export function readSubmit(body: Readonly<Record<string, unknown>>): ReadSubmit {
  const firstName = text(body.firstName);
  const lastName = text(body.lastName);
  const username = text(body.username).toLowerCase();
  const domain = isDomain(body.domain) ? body.domain : null;
  const source = body.source === 'qr' || body.source === 'typed' ? body.source : null;

  const problems = [nameProblem('firstName', firstName), nameProblem('lastName', lastName)].filter(
    (problem) => problem !== null,
  );
  if (domain === null) problems.push(`domain must be one of ${LAURIER_DOMAINS.join(', ')}.`);
  else if (!USERNAME_RULES[domain].test(username)) problems.push(`username is not a ${domain} username.`);
  if (source === null) problems.push('source must be qr or typed.');
  if (domain === null || source === null || problems.length > 0) return { kind: 'invalid', problems };

  // Codes are shown in capitals but typed in any case. One that breaks the rule can't be any event's code.
  const code = text(body.code).toUpperCase();
  if (!CODE_RULE.test(code)) return { kind: 'wrong_code' };

  return { kind: 'checkin', checkin: { code, firstName, lastName, email: `${username}@${domain}`, source } };
}

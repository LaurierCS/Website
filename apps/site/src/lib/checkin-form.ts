/**
 * The guest list's form in the browser: checks what was typed, sends it, and says what happened. Once someone is
 * on the list, their name is written on their line with a tick, in place of the form, and it stays that way when
 * they come back to the page during the same event. What someone typed stays put whenever they need another go.
 * Their name, username and line are remembered on this device only after it works, and **Clear my details**
 * forgets them and brings the form back for the next person (lab computers are shared).
 */
import { CHECKIN } from '../content/checkin';
import {
  checkedInTime,
  type CheckinRequest,
  isCodeShaped,
  isLaurierDomain,
  isUsername,
  readRemembered,
  rememberedLine,
  type Remembered,
  type RememberedLine,
  type SubmitOutcome,
  submitCheckin,
  writeRemembered,
} from './checkin';
import { requiredData, requiredElement } from './dom';
import { readFeedback } from './queries/feedback';

/** What the form needs from the page around it, passed in so tests can stand in for them. */
export type FormDeps = Readonly<{
  storage: Storage | null;
  /** Leaves for an event's Google Form. */
  navigate: (url: string) => void;
  rememberChanged?: (saved: Remembered | null) => void;
}>;

type Field = 'firstName' | 'lastName' | 'username' | 'code';

/** Wires up the guest list inside `root`: its form, and what replaces it once someone is on the list. */
export function wireCheckinForm(root: HTMLElement, deps: FormDeps): void {
  const form = requiredElement<HTMLFormElement>(root, '[data-checkin-form]');
  const event = { title: requiredData(root, 'eventTitle'), date: requiredData(root, 'eventDate') };
  const endpoint = requiredData(form, 'endpoint');
  let source: CheckinRequest['source'] = requiredData(form, 'source') === 'qr' ? 'qr' : 'typed';

  const input = (name: Field) => requiredElement<HTMLInputElement>(form, `input[name="${name}"]`);
  const element = (selector: string) => requiredElement<HTMLElement>(root, selector);
  const domainSelect = requiredElement<HTMLSelectElement>(form, 'select[name="domain"]');
  const message = element('[data-message]');
  const submit = requiredElement<HTMLButtonElement>(form, '[data-submit]');
  const remembered = element('[data-remembered]');
  const forget = requiredElement<HTMLButtonElement>(root, '[data-forget]');
  const warning = root.querySelector<HTMLElement>('[data-forget-warning]');
  const reminder = root.querySelector<HTMLElement>('[data-response-reminder]');
  let confirmForget = false;
  const tiles = [...root.querySelectorAll<HTMLElement>('[data-code-tile]')];

  function showProblem(name: Field, problem: string | null) {
    const shown = element(`[data-problem="${name}"]`);
    shown.textContent = problem ?? '';
    shown.hidden = problem === null;
    input(name).setAttribute('aria-invalid', String(problem !== null));
  }

  function setBusy(busy: boolean, label: string) {
    submit.disabled = busy;
    element('[data-submit-label]').textContent = label;
  }

  /** The tiles show the code's letters, and light the one the next letter goes in while the field has focus. */
  function drawTiles() {
    const code = input('code').value.toUpperCase();
    const focused = root.ownerDocument.activeElement === input('code');
    tiles.forEach((tile, index) => {
      tile.textContent = code[index] ?? '';
      tile.toggleAttribute('data-active', focused && index === Math.min(code.length, tiles.length - 1));
    });
  }
  for (const type of ['input', 'focus', 'blur'] as const) input('code').addEventListener(type, drawTiles);
  // Any change to a code the QR code brought means it was typed.
  input('code').addEventListener('input', () => (source = 'typed'));

  function showRemembered(firstName: string | null) {
    remembered.hidden = firstName === null;
    element('[data-not-you]').textContent = firstName === null ? '' : CHECKIN.notYou(firstName);
  }

  /** Shows the form, or what replaces it once they're on the list. */
  function showView(view: 'form' | 'done') {
    for (const shown of root.querySelectorAll<HTMLElement>('[data-when]')) {
      shown.hidden = shown.dataset.when !== view;
    }
  }

  /** Writes them on their line with a tick, in place of the form, and the lines before it. */
  function showOnList(kicker: string, firstName: string, lastName: string, line: RememberedLine) {
    if (reminder) reminder.hidden = !line.feedbackKey;
    element('[data-done-kicker]').textContent = kicker;
    element('[data-done-title]').textContent = CHECKIN.done.title(firstName);
    element('[data-done-number]').textContent = String(line.listNumber);
    element('[data-done-name]').textContent = `${firstName} ${lastName}`;
    element('[data-done-time]').textContent = CHECKIN.done.checkedInAt(checkedInTime(line.checkedInAt));
    // The three lines before theirs, as many as there are.
    const lines = [...root.querySelectorAll<HTMLElement>('[data-earlier-line]')];
    lines.forEach((earlier, index) => {
      const number = line.listNumber - lines.length + index;
      earlier.hidden = number < 1;
      requiredElement<HTMLElement>(earlier, '[data-earlier-number]').textContent = String(number);
    });
    showView('done');
  }

  // Fill in what this device remembers from a check-in that worked, and if it was for this event, they're on the
  // list already: show that rather than ask again.
  let saved = readRemembered(deps.storage);
  if (saved) {
    input('firstName').value = saved.firstName;
    input('lastName').value = saved.lastName;
    input('username').value = saved.username;
    domainSelect.value = saved.domain;
    showRemembered(saved.firstName);
    const line = rememberedLine(saved, event);
    if (line) showOnList(CHECKIN.done.saved, saved.firstName, saved.lastName, line);
  }

  deps.rememberChanged?.(saved);

  // Someone else on this device: forget the last person, and give the next one the form.
  forget.addEventListener('click', async () => {
    const key = saved?.onList?.feedbackKey;
    if (key && !confirmForget) {
      forget.disabled = true;
      const status = await readFeedback(endpoint, key);
      forget.disabled = false;
      if (saved?.onList?.feedbackKey !== key) return;
      if (!status || status.state === 'waiting' || status.state === 'open' || status.state === 'sent') {
        confirmForget = true;
        forget.textContent = CHECKIN.confirmForget;
        if (warning) warning.textContent = CHECKIN.forgetWarning;
        forget.focus();
        return;
      }
    }
    confirmForget = false;
    forget.textContent = CHECKIN.forget;
    if (warning) warning.textContent = '';
    saved = null;
    writeRemembered(deps.storage, null);
    deps.rememberChanged?.(null);
    for (const name of ['firstName', 'lastName', 'username'] as const) input(name).value = '';
    domainSelect.selectedIndex = 0;
    showRemembered(null);
    setBusy(false, CHECKIN.submit);
    showView('form');
    input('firstName').focus();
  });

  /** The check-in to send, or null after showing what's wrong with it beside each field. */
  function read(): CheckinRequest | null {
    const domain = domainSelect.value;
    if (!isLaurierDomain(domain)) throw new Error(`The domain list has ${domain}, which isn't a Laurier domain.`);
    const request = {
      firstName: input('firstName').value.trim(),
      lastName: input('lastName').value.trim(),
      username: input('username').value.trim().toLowerCase(),
      domain,
      code: input('code').value.trim().toUpperCase(),
      source,
    } as const;

    const problems: ReadonlyArray<readonly [Field, string | null]> = [
      ['firstName', request.firstName === '' ? CHECKIN.problems.firstName : null],
      ['lastName', request.lastName === '' ? CHECKIN.problems.lastName : null],
      ['username', isUsername(domain, request.username) ? null : CHECKIN.usernameHints[domain]],
      ['code', isCodeShaped(request.code) ? null : CHECKIN.problems.code],
    ];
    for (const [name, problem] of problems) showProblem(name, problem);
    const first = problems.find(([, problem]) => problem !== null);
    if (!first) return request;
    input(first[0]).focus();
    return null;
  }

  function finish(outcome: SubmitOutcome, request: CheckinRequest) {
    switch (outcome.result) {
      case 'saved':
      case 'already': {
        const { firstName, lastName, username, domain } = request;
        const feedbackKey =
          outcome.result === 'saved' ? outcome.feedbackKey : rememberedLine(saved, event)?.feedbackKey;
        const line = { ...event, listNumber: outcome.listNumber, checkedInAt: outcome.checkedInAt, feedbackKey };
        saved = { firstName, lastName, username, domain, onList: line };
        writeRemembered(deps.storage, saved);
        deps.rememberChanged?.(saved);
        showRemembered(firstName);
        const kicker = outcome.result === 'saved' ? CHECKIN.done.saved : CHECKIN.done.already;
        showOnList(kicker, firstName, lastName, line);
        element('[data-done-title]').focus();
        return;
      }
      case 'redirect':
        message.textContent = CHECKIN.results.redirecting;
        deps.navigate(outcome.url);
        return;
      case 'wrong_code':
        // Whatever the QR code brought was wrong, so they type it in from here on.
        source = 'typed';
        input('code').value = '';
        drawTiles();
        showProblem('code', CHECKIN.results.wrongCode);
        setBusy(false, CHECKIN.submit);
        input('code').focus();
        return;
      case 'closed':
      case 'slow_down':
      case 'failed':
        message.textContent = {
          closed: CHECKIN.results.closed,
          slow_down: CHECKIN.results.slowDown,
          failed: CHECKIN.results.failed,
        }[outcome.result];
        setBusy(false, CHECKIN.tryAgain);
    }
  }

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (submit.disabled) return;
    message.textContent = '';
    const request = read();
    if (!request) return;

    setBusy(true, CHECKIN.submitting);
    finish(await submitCheckin(endpoint, request), request);
  });
}

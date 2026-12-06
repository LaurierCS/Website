/**
 * Runs the guest list on the check-in page (see `lib/checkin-form.ts`).
 */
import { wireCheckinForm } from '../lib/checkin-form';
import { requiredElement } from '../lib/dom';

/** localStorage, or null where the browser refuses it (some private windows throw just for asking). */
function deviceStorage(): Storage | null {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

wireCheckinForm(requiredElement<HTMLElement>(document, '[data-checkin]'), {
  storage: deviceStorage(),
  navigate: (url) => window.location.assign(url),
});

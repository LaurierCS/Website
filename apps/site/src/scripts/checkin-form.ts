/**
 * Runs the guest list on the check-in page (see `lib/checkin-form.ts`).
 */
import { wireCheckinForm } from '../lib/checkin-form';
import { deviceStorage, requiredElement } from '../lib/dom';

wireCheckinForm(requiredElement<HTMLElement>(document, '[data-checkin]'), {
  storage: deviceStorage(),
  navigate: (url) => window.location.assign(url),
});

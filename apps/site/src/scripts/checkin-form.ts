/** Runs the guest list and hands its clipboard over to feedback when the function says it's time. */
import { readRemembered, rememberedLine, type Remembered } from '../lib/checkin';
import { wireCheckinForm } from '../lib/checkin-form';
import { deviceStorage } from '../lib/device-storage';
import { requiredData, requiredElement } from '../lib/dom';
import { FEEDBACK_DELAY_MS } from '../lib/feedback';
import { wireFeedbackForm } from '../lib/feedback-form';
import { watchFeedbackTime } from '../lib/feedback-time';
import { readFeedback } from '../lib/queries/feedback';

const storage = deviceStorage();
const checkin = requiredElement<HTMLElement>(document, '[data-checkin-page]');
const guestList = checkin.querySelector<HTMLElement>('[data-checkin]');
const feedback = requiredElement<HTMLElement>(document, '[data-response-page]');
const endpoint = requiredData(feedback, 'endpoint');
const event = guestList ? { title: requiredData(guestList, 'eventTitle'), date: requiredData(guestList, 'eventDate') } : null;
let stop = () => {};
let current: Remembered | null = null;

function rememberChanged(saved: Remembered | null) {
  stop();
  current = saved;
  if (!saved) return;
  const line = event ? rememberedLine(saved, event) : saved.onList;
  const key = line?.feedbackKey;
  if (!line || !key) return;

  async function swap() {
    if (!saved || !key) return;
    const status = await readFeedback(endpoint, key);
    if (current !== saved) return;
    if (!status) {
      stop = watchFeedbackTime(Date.now() + 30_000, () => void swap(), document);
      return;
    }
    // This is the same visit. Keep the clipboard in place without asking the server for another page.
    window.history.replaceState(window.history.state, '', '/feedback');
    feedback.dataset.checkinOpen = 'false';
    checkin.hidden = true;
    feedback.hidden = false;
    wireFeedbackForm(feedback, { storage, replace: (url) => window.location.replace(url) }, { status, saved });
  }

  stop = watchFeedbackTime(Date.parse(line.checkedInAt) + FEEDBACK_DELAY_MS, () => void swap(), document);
}

if (guestList) {
  wireCheckinForm(guestList, { storage, navigate: (url) => window.location.assign(url), rememberChanged });
} else {
  rememberChanged(readRemembered(storage));
}

/** Renders feedback replies and keeps an answer editable when the request fails. */
import { EVENT_PHRASES, FEEDBACK } from '../content/feedback';
import { checkedInTime, guestListWhen, readRemembered, type Remembered, writeRemembered } from './checkin';
import { clubToday, dayOfMonth, longDate, monthName, weekdayName } from './dates';
import { requiredData, requiredElement } from './dom';
import { COMMENT_LIMIT, feedbackView, starRating, stepRating, type FeedbackStatus } from './feedback';
import { watchFeedbackTime } from './feedback-time';
import { readFeedback, sendFeedback } from './queries/feedback';

type Reply = FeedbackStatus | 'absent' | 'failed';
type Deps = Readonly<{ storage: Storage | null; replace: (url: string) => void }>;

/** Drops a feedback key the function no longer knows, keeping the rest of the remembered check-in. */
export function forgetFeedbackKey(storage: Storage | null, key: string): void {
  const saved = readRemembered(storage);
  if (!saved?.onList || saved.onList.feedbackKey !== key) return;
  const { title, date, listNumber, checkedInAt } = saved.onList;
  writeRemembered(storage, { ...saved, onList: { title, date, listNumber, checkedInAt } });
}

/**
 * Wires the feedback page: asks the function where this device's key stands, shows that view and sends the rating.
 * The check-in page passes `initial` when it hands its clipboard over, so the first status isn't asked for twice.
 */
export function wireFeedbackForm(
  root: HTMLElement,
  deps: Deps,
  initial?: { status: FeedbackStatus; saved: Remembered },
) {
  const element = (name: string) => requiredElement<HTMLElement>(root, `[data-response-${name}]`);
  const endpoint = requiredData(root, 'endpoint');
  const checkinOpen = requiredData(root, 'checkinOpen') === 'true';
  const saved = initial?.saved ?? readRemembered(deps.storage);
  const key = saved?.onList?.feedbackKey;
  const heading = element('title');
  const form = requiredElement<HTMLFormElement>(root, 'form');
  const comment = requiredElement<HTMLTextAreaElement>(form, 'textarea');
  const slider = requiredElement<HTMLElement>(form, '[data-rating-input]');
  const send = requiredElement<HTMLButtonElement>(form, '[data-response-send]');
  let rating = 0;
  let stopWaiting = () => {};
  let sent: Extract<FeedbackStatus, { state: 'sent' }> | null = null;

  function stars(container: HTMLElement, value: number) {
    requiredElement<HTMLElement>(container, '[data-rating-text]').textContent =
      value ? FEEDBACK.ratingText(value) : FEEDBACK.noRating;
    for (const [index, star] of [...container.querySelectorAll<HTMLElement>('[data-star]')].entries()) {
      const fill = value - index;
      star.dataset.fill = fill >= 1 ? 'full' : fill >= 0.5 ? 'half' : 'empty';
    }
  }

  function setRating(value: number) {
    rating = value;
    stars(form, value);
    slider.setAttribute('aria-valuenow', String(value));
    slider.setAttribute('aria-valuetext', value ? FEEDBACK.ratingAccessible(value) : FEEDBACK.noRating);
    slider.removeAttribute('aria-invalid');
  }

  function showMessage(text: string) {
    const message = element('message');
    message.textContent = text;
    message.hidden = !text;
  }

  function showView(view: string, kicker: string, title: string, intro = '') {
    element('kicker').textContent = kicker;
    heading.textContent = title;
    element('intro').textContent = intro;
    element('event').hidden = !['waiting', 'open', 'sent'].includes(view);
    for (const section of root.querySelectorAll<HTMLElement>('[data-response-view]')) {
      section.hidden = !section.dataset.responseView?.split(' ').includes(view);
    }
  }

  function showOpen(status: Extract<FeedbackStatus, { state: 'open' | 'sent' }>) {
    const intro = FEEDBACK.introduction(EVENT_PHRASES[status.event.category]);
    showView('open', FEEDBACK.label, FEEDBACK.openTitle, intro);
  }

  function display(reply: Reply) {
    stopWaiting();
    const view = feedbackView(reply, checkinOpen);
    if (key && typeof reply !== 'string' && (reply.state === 'closed' || reply.state === 'unknown')) {
      forgetFeedbackKey(deps.storage, key);
    }
    if (view === 'checkin') {
      deps.replace('/checkin');
      return;
    }
    if (view === 'absent') {
      showView(view, FEEDBACK.absent.kicker, FEEDBACK.absent.title, FEEDBACK.absent.text);
      return;
    }
    if (view === 'closed') {
      const day = typeof reply !== 'string' && reply.state === 'closed' && reply.closesAt
        ? longDate(clubToday(new Date(reply.closesAt))) : null;
      showView(view, FEEDBACK.closed.kicker, FEEDBACK.closed.title, FEEDBACK.closed.text(day));
      return;
    }
    if (typeof reply === 'string' || reply.state === 'unknown' || reply.state === 'closed') {
      showView('failed', FEEDBACK.label, FEEDBACK.errors.failed);
      return;
    }
    const event = reply.event;
    element('event-title').textContent = event.title;
    element('event-date').textContent = guestListWhen({ ...event, format: 'in_person' });
    const shortDay = `${weekdayName(event.date)}, ${monthName(event.date)} ${dayOfMonth(event.date)}`;
    element('mobile-date').textContent = ` · ${shortDay}`;
    if (reply.state === 'waiting') {
      showView('waiting', FEEDBACK.label, FEEDBACK.waiting.title);
      element('opens').textContent = FEEDBACK.waiting.opens(checkedInTime(reply.opensAt));
      // If the phone clock is ahead, retry later instead of continually asking the function.
      const opensAt = Date.parse(reply.opensAt);
      const nextCheck = opensAt > Date.now() ? opensAt : Date.now() + 30_000;
      stopWaiting = watchFeedbackTime(nextCheck, () => void refresh(), root.ownerDocument);
    } else if (reply.state === 'open') {
      showOpen(reply);
    } else {
      sent = reply;
      showView('sent', FEEDBACK.sent.kicker, FEEDBACK.sent.title(saved?.firstName ?? ''),
        FEEDBACK.sent.editUntil(longDate(clubToday(new Date(reply.closesAt)))));
      stars(requiredElement(root, '[data-response-view="sent"]'), reply.rating);
      element('answer').textContent = reply.comment ? `“${reply.comment}”` : '';
      element('answer').hidden = !reply.comment;
      element('sent-time').textContent = FEEDBACK.sent.time(checkedInTime(reply.updatedAt));
    }
  }

  async function refresh() {
    display(key ? await readFeedback(endpoint, key) ?? 'failed' : 'absent');
  }

  function countComment() {
    element('count').textContent = `${comment.value.length} / ${COMMENT_LIMIT}`;
  }

  for (const [index, star] of [...slider.querySelectorAll<HTMLElement>('[data-star]')].entries()) {
    star.addEventListener('click', (event) => {
      if (send.disabled) return;
      const bounds = star.getBoundingClientRect();
      setRating(starRating(index + 1, (event.clientX - bounds.left) / bounds.width));
      slider.focus();
    });
  }
  slider.addEventListener('keydown', (event) => {
    const { key } = event;
    if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Home', 'End'].includes(key)) return;
    event.preventDefault();
    if (send.disabled) return;
    const direction = key === 'ArrowDown' || key === 'ArrowLeft' ? -1 : 1;
    setRating(key === 'Home' ? 0.5 : key === 'End' ? 5 : stepRating(rating, direction));
  });
  comment.addEventListener('input', countComment);
  element('retry').addEventListener('click', () => void refresh());
  element('edit').addEventListener('click', () => {
    if (!sent) return;
    setRating(sent.rating);
    comment.value = sent.comment ?? '';
    countComment();
    showMessage('');
    showOpen(sent);
    slider.focus();
  });
  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (!key || send.disabled) return;
    if (!rating) {
      showMessage(FEEDBACK.required);
      slider.setAttribute('aria-invalid', 'true');
      slider.focus();
      return;
    }
    showMessage('');
    send.disabled = true;
    comment.readOnly = true;
    element('send-label').textContent = FEEDBACK.sending;
    const result = await sendFeedback(endpoint, key, rating, comment.value);
    if (result === 'saved') {
      const reply = await readFeedback(endpoint, key);
      if (reply) {
        display(reply);
        heading.focus();
      } else {
        showMessage(FEEDBACK.errors.failed);
      }
    } else if (result === 'unknown_key') {
      forgetFeedbackKey(deps.storage, key);
      showView('absent', FEEDBACK.absent.kicker, FEEDBACK.absent.title, FEEDBACK.absent.text);
      heading.focus();
    } else {
      showMessage(FEEDBACK.errors[result]);
    }
    send.disabled = false;
    comment.readOnly = false;
    element('send-label').textContent = FEEDBACK.send;
  });
  if (initial) {
    display(initial.status);
    heading.focus();
  } else {
    void refresh();
  }
}

/** Shows the site-wide feedback notice only while this device has an open feedback request. */
import { FEEDBACK } from '../content/feedback';
import { forgetFeedbackKey, readRemembered } from '../lib/checkin';
import { deviceStorage, requiredData, requiredElement } from '../lib/dom';
import { feedbackNoticeAt } from '../lib/feedback-notice';
import { readFeedback } from '../lib/queries/feedback';

type Deps = Readonly<{
  endpoint: string;
  storage: Storage | null;
  readStatus?: typeof readFeedback;
  now?: () => number;
}>;

/** Wires the title, favicon and navigation notices to this device's current feedback status. */
export function wireFeedbackNotice(page: Document, deps: Deps): () => void {
  const browser = page.defaultView as (Window & typeof globalThis) | null;
  if (!browser) return () => {};
  const browserWindow: Window & typeof globalThis = browser;

  const desktopLink = requiredElement<HTMLAnchorElement>(page, '[data-feedback-notice-desktop]');
  const mobileItem = requiredElement<HTMLElement>(page, '[data-feedback-notice-mobile]');
  const mobileLink = requiredElement<HTMLAnchorElement>(page, '[data-feedback-notice-link]');
  const mobileEvent = requiredElement<HTMLElement>(page, '[data-feedback-notice-event]');
  const menuButton = requiredElement<HTMLButtonElement>(page, '[data-menu-open]');
  const menuCount = requiredElement<HTMLElement>(page, '[data-feedback-menu-count]');
  const icon = requiredElement<HTMLLinkElement>(page, 'link[rel="icon"]');
  const responsePage = page.querySelector<HTMLElement>('[data-response-page]');
  const originalTitle = page.title;
  const originalIcon = icon.href;
  const status = deps.readStatus ?? readFeedback;
  const now = deps.now ?? Date.now;

  let timer: number | undefined;
  let requestInFlight = false;
  let refreshQueued = false;
  let iconData: string | null = null;
  let active = false;

  function restore(): void {
    active = false;
    desktopLink.hidden = true;
    mobileItem.hidden = true;
    menuCount.hidden = true;
    desktopLink.removeAttribute('aria-label');
    mobileLink.removeAttribute('aria-label');
    menuButton.removeAttribute('aria-label');
    page.title = originalTitle;
    icon.href = originalIcon;
  }

  function drawNoticeIcon(): void {
    const canvas = page.createElement('canvas');
    canvas.width = 128;
    canvas.height = 128;
    const context = canvas.getContext('2d');
    if (!context) return;
    const image = new browserWindow.Image();
    image.onload = () => {
      if (!active) return;
      const tokens = browserWindow.getComputedStyle(page.documentElement);
      const badge = tokens.getPropertyValue('--badge').trim();
      const outline = tokens.getPropertyValue('--bg-page').trim();
      const text = tokens.getPropertyValue('--text').trim();
      if (!badge || !outline || !text) return;
      context.drawImage(image, 0, 0, canvas.width, canvas.height);
      context.beginPath();
      context.arc(96, 31, 25, 0, Math.PI * 2);
      context.fillStyle = badge;
      context.fill();
      context.lineWidth = 4;
      context.strokeStyle = outline;
      context.stroke();
      context.fillStyle = text;
      context.font = 'bold 36px sans-serif';
      context.textAlign = 'center';
      context.textBaseline = 'middle';
      context.fillText('1', 96, 32);
      iconData = canvas.toDataURL('image/png');
      if (active) icon.href = iconData;
    };
    image.src = originalIcon;
  }

  function show(eventTitle: string): void {
    active = true;
    desktopLink.hidden = false;
    mobileItem.hidden = false;
    menuCount.hidden = false;
    const description = FEEDBACK.notice.waiting(eventTitle);
    desktopLink.setAttribute('aria-label', description);
    mobileLink.setAttribute('aria-label', `${FEEDBACK.notice.link}. ${description}`);
    mobileEvent.textContent = FEEDBACK.notice.eventName(eventTitle);
    menuButton.setAttribute('aria-label', FEEDBACK.notice.menuButton(eventTitle));
    page.title = `(1) ${originalTitle}`;
    if (iconData) icon.href = iconData;
    else drawNoticeIcon();
  }

  function isFeedbackView(): boolean {
    const path = browserWindow.location.pathname.replace(/\/$/, '') || '/';
    return path === '/feedback' || (path === '/checkin' && responsePage !== null && !responsePage.hidden);
  }

  function clearTimer(): void {
    browserWindow.clearTimeout(timer);
    timer = undefined;
  }

  async function refresh(): Promise<void> {
    clearTimer();
    if (isFeedbackView()) {
      restore();
      return;
    }

    const saved = readRemembered(deps.storage);
    const line = saved?.onList;
    const key = line?.feedbackKey;
    const at = feedbackNoticeAt(line);
    if (!key || at === null) {
      restore();
      return;
    }
    if (at > now()) {
      restore();
      timer = browserWindow.setTimeout(() => void refresh(), at - now());
      return;
    }
    if (requestInFlight) {
      refreshQueued = true;
      return;
    }

    requestInFlight = true;
    let reply = null;
    try {
      reply = await status(deps.endpoint, key);
    } catch {
      // A failed lookup does not prove feedback is open, and must not erase a key that may work later.
    }
    requestInFlight = false;

    const currentKey = readRemembered(deps.storage)?.onList?.feedbackKey;
    if (currentKey !== key || isFeedbackView()) {
      restore();
    } else if (reply?.state === 'closed' || reply?.state === 'unknown') {
      forgetFeedbackKey(deps.storage, key);
      restore();
    } else if (reply?.state === 'open') {
      show(reply.event.title);
    } else {
      restore();
    }

    if (refreshQueued) {
      refreshQueued = false;
      void refresh();
    }
  }

  const recheck = () => void refresh();
  page.addEventListener('visibilitychange', recheck);
  browserWindow.addEventListener('pageshow', recheck);
  browserWindow.addEventListener('popstate', recheck);
  browserWindow.addEventListener('storage', recheck);
  const observer = responsePage ? new browserWindow.MutationObserver(recheck) : null;
  observer?.observe(responsePage as HTMLElement, { attributes: true, attributeFilter: ['hidden'] });
  void refresh();

  return () => {
    clearTimer();
    page.removeEventListener('visibilitychange', recheck);
    browserWindow.removeEventListener('pageshow', recheck);
    browserWindow.removeEventListener('popstate', recheck);
    browserWindow.removeEventListener('storage', recheck);
    observer?.disconnect();
    restore();
  };
}

if (typeof document !== 'undefined') {
  const page = document;
  const body = requiredElement<HTMLBodyElement>(page, 'body');
  wireFeedbackNotice(page, {
    endpoint: requiredData(body, 'feedbackEndpoint'),
    storage: deviceStorage(),
  });
}

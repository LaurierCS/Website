/**
 * The poll's window in the browser. Picking an option chooses it, and picking another changes your mind; Vote
 * takes the chosen option's colour and sends the choice through the `hero` function. Once it's saved the window counts it and shows the results,
 * with the pick marked; if it's refused, the choice stays so it can be sent again, and the window says why. The
 * pick is remembered on this device, so coming back shows the results. While the page is open the bars follow
 * everyone's votes live, and the window closes the poll when its time is up or an admin closes it.
 */
import { DESKTOP } from '../content/desktop';
import { requiredData, requiredElement } from './dom';
import type { VoteOutcome } from './hero-api';
import type { PollFeed } from './live';
import { footerText, isOpenAt, type PollStage, rememberedPick, rememberPick, sharePercent, totalVotes } from './poll';

/** What the window needs from the page around it, passed in so tests can stand in for them. */
export type PollDeps = Readonly<{
  storage: Storage | null;
  vote: (optionId: string) => Promise<VoteOutcome>;
  /** Live changes to the poll, or null when the page can't watch (it still works, just not live). */
  watch: ((pollId: string, feed: PollFeed) => () => void) | null;
  now: () => Date;
}>;

// A poll closing within a day is closed on screen when its time comes; one further off waits for a reload.
const WATCH_CLOSE_MS = 24 * 60 * 60 * 1000;

/** Wires up the poll inside `root`: its options, footer and message, and live updates. */
export function wirePoll(root: HTMLElement, deps: PollDeps): void {
  const pollId = requiredData(root, 'pollId');
  const closesAt = requiredData(root, 'closesAt');
  const footer = requiredElement<HTMLElement>(root, '[data-footer]');
  const message = requiredElement<HTMLElement>(root, '[data-message]');
  const submit = requiredElement<HTMLButtonElement>(root, '[data-submit]');
  const submitLabel = requiredElement<HTMLElement>(submit, '[data-label]');
  const options = [...root.querySelectorAll<HTMLButtonElement>('[data-option]')].map((button) => ({
    button,
    id: requiredData(button, 'optionId'),
    accent: requiredData(button, 'accent'),
    percent: requiredElement<HTMLElement>(button, '[data-percent]'),
  }));
  const votes = new Map(options.map(({ button, id }) => [id, Number(requiredData(button, 'votes'))]));

  let picked = rememberedPick(deps.storage, pollId);
  let stage: PollStage = !isOpenAt({ closesAt }, deps.now()) ? 'closed' : picked ? 'voted' : 'pick';
  // The option chosen but not sent yet, and whether it's on its way.
  let chosen: string | null = null;
  let sending = false;

  function render() {
    const total = totalVotes([...votes.values()].map((count) => ({ votes: count })));
    root.dataset.stage = stage;
    for (const { button, id, percent } of options) {
      const share = sharePercent(votes.get(id) ?? 0, total);
      button.style.setProperty('--share', `${share}%`);
      percent.textContent = `${share}%`;
      button.toggleAttribute('data-picked', id === picked);
      const isChosen = stage === 'pick' && id === chosen;
      button.toggleAttribute('data-chosen', isChosen);
      button.setAttribute('aria-pressed', String(isChosen));
      // Still focusable once voted, so focus stays where it was; it just can't be chosen any more.
      button.setAttribute('aria-disabled', String(stage !== 'pick' || sending));
    }
    submit.disabled = stage !== 'pick' || chosen === null || sending;
    const chosenAccent = stage === 'pick' ? options.find(({ id }) => id === chosen)?.accent : undefined;
    if (chosenAccent) submit.dataset.accent = chosenAccent;
    else delete submit.dataset.accent;
    submitLabel.textContent = sending ? DESKTOP.poll.sending : DESKTOP.poll.submit;
    footer.textContent = footerText({ total, closesAt, stage }, DESKTOP.poll, deps.now());
  }

  function say(text: string) {
    message.textContent = text;
  }

  async function vote(optionId: string) {
    sending = true;
    say('');
    render();
    const outcome = await deps.vote(optionId);
    sending = false;
    const { problems } = DESKTOP.poll;
    if (outcome === 'saved') {
      votes.set(optionId, (votes.get(optionId) ?? 0) + 1);
      picked = optionId;
      chosen = null;
      // A close that came while it was sending doesn't undo the vote; the results show closed.
      if (stage === 'pick') stage = 'voted';
      rememberPick(deps.storage, { pollId, optionId });
    } else if (outcome === 'closed' || outcome === 'unknown') {
      stage = 'closed';
      say(problems.closed);
    } else {
      // The choice stays, so Submit sends it again.
      say(outcome === 'slow_down' ? problems.slowDown : problems.failed);
    }
    render();
  }

  function close() {
    stage = 'closed';
    render();
  }

  for (const { button, id } of options) {
    button.addEventListener('click', () => {
      if (stage !== 'pick' || sending) return;
      chosen = id;
      render();
    });
  }
  submit.addEventListener('click', () => {
    if (stage === 'pick' && chosen && !sending) void vote(chosen);
  });

  deps.watch?.(pollId, {
    onVotes: ({ id, votes: count }) => {
      if (!votes.has(id)) return;
      votes.set(id, count);
      render();
    },
    onClosed: close,
  });

  const untilClose = new Date(closesAt).getTime() - deps.now().getTime();
  if (stage !== 'closed' && untilClose < WATCH_CLOSE_MS) setTimeout(close, untilClose);

  render();
}

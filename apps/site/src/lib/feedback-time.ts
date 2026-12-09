/**
 * Schedules a status check and catches up when a sleeping tab or phone comes back. Returns the function that
 * cancels it.
 */
export function watchFeedbackTime(at: number, check: () => void, page: Document): () => void {
  const view = page.defaultView;
  if (!view) return () => {};
  let timer: number | undefined;
  function stop() {
    view?.clearTimeout(timer);
    page.removeEventListener('visibilitychange', tick);
    view?.removeEventListener('pageshow', tick);
  }
  function tick() {
    view?.clearTimeout(timer);
    const remaining = at - Date.now();
    if (remaining <= 0) {
      stop();
      check();
    } else {
      timer = view?.setTimeout(tick, Math.min(remaining, 2_147_483_647));
    }
  }
  page.addEventListener('visibilitychange', tick);
  view.addEventListener('pageshow', tick);
  // Defer the first check so the caller can finish setting up its cleanup.
  timer = view.setTimeout(tick, 0);
  return stop;
}

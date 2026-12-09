/** Schedules a status check and catches up when a sleeping tab or phone comes back. */
export function watchFeedbackTime(at: number, check: () => void, page: Document): () => void {
  const window = page.defaultView;
  if (!window) return () => {};
  let timer: number | undefined;
  function stop() {
    window?.clearTimeout(timer);
    page.removeEventListener('visibilitychange', tick);
    window?.removeEventListener('pageshow', tick);
  }
  function tick() {
    window?.clearTimeout(timer);
    const remaining = at - Date.now();
    if (remaining <= 0) {
      stop();
      check();
    } else {
      timer = window?.setTimeout(tick, Math.min(remaining, 2_147_483_647));
    }
  }
  page.addEventListener('visibilitychange', tick);
  window.addEventListener('pageshow', tick);
  // Defer the first check so the caller can finish setting up its cleanup.
  timer = window.setTimeout(tick, 0);
  return stop;
}

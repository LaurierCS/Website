/** Selecting a run of things with shift-click, the way file browsers do. */

/**
 * The items from `from` to `to` in the order they're shown, whichever comes first, both included. Just `to` when
 * `from` isn't shown any more (it was deleted, or the view changed).
 */
export function rangeBetween<T>(items: readonly T[], from: T, to: T): readonly T[] {
  const start = items.indexOf(from);
  const end = items.indexOf(to);
  if (start === -1 || end === -1) return [to];
  return items.slice(Math.min(start, end), Math.max(start, end) + 1);
}

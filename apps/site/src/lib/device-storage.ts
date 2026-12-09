/** Gets the storage shared by check-in and feedback, including browsers that deny access to it. */
export function deviceStorage(): Storage | null {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

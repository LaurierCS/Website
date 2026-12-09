/**
 * Finding the elements and values a page script needs inside its component's markup, and the device's storage.
 */

/**
 * The `data-<name>` value the markup gives `element`. Missing means the markup and the script disagree, so it
 * throws.
 */
export function requiredData(element: HTMLElement, name: string): string {
  const value = element.dataset[name];
  if (value === undefined) throw new Error(`Expected data-${name} on ${element.tagName}, but it is missing.`);
  return value;
}

/** The element `selector` finds inside `root`. Missing means the markup and the script disagree, so it throws. */
export function requiredElement<T extends Element>(root: ParentNode, selector: string): T {
  const element = root.querySelector<T>(selector);
  if (!element) throw new Error(`Expected to find ${selector} in the page, but it is missing.`);
  return element;
}

/** `value` as one of `known`. Anything else means the markup and the script disagree, so it throws. */
export function oneOf<T extends string>(known: readonly T[], value: string): T {
  const found = known.find((item) => item === value);
  if (!found) throw new Error(`Expected one of ${known.join(', ')}, but the markup says ${value}.`);
  return found;
}

/** localStorage, or null where the browser refuses it (some private windows throw just for asking). */
export function deviceStorage(): Storage | null {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

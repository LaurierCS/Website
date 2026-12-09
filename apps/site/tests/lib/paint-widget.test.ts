import { getByRole, getByText } from '@testing-library/dom';
import { experimental_AstroContainer as AstroContainer } from 'astro/container';
import { JSDOM } from 'jsdom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import PaintWindow from '../../src/components/desktop/PaintWindow.astro';
import { DESKTOP } from '../../src/content/desktop';
import type { Stroke } from '../../src/lib/doodles';
import type { DrawOutcome } from '../../src/lib/hero-api';
import type { BoardFeed } from '../../src/lib/live';
import { type LiveLine, MAX_POINTS, type NewStroke } from '../../src/lib/paint';
import { type PaintDeps, wirePaint } from '../../src/lib/paint-widget';

const STROKES: readonly Stroke[] = [{ id: 1, tool: 'brush', color: 'pink', size: 6, points: [100, 800, 400, 700] }];
// Where the board is on screen: 400 by 150, so one pixel is 2.5 board units across.
const BOX = { left: 0, top: 0, width: 400, height: 150, right: 400, bottom: 150, x: 0, y: 0 };
const { paint } = DESKTOP;

let feed: BoardFeed | null;
let sentLines: LiveLine[];
let page: JSDOM['window'];

/**
 * The Paint window as the page sends it, wired with `deps` over these defaults. Rendered in Node, where Astro
 * renders, then run in a browser-like page.
 */
async function openPaint(deps: Partial<PaintDeps> = {}, strokes: readonly Stroke[] = STROKES) {
  const container = await AstroContainer.create();
  const html = await container.renderToString(PaintWindow, { props: { strokes } });
  page = new JSDOM(html).window;
  vi.stubGlobal('document', page.document);
  vi.stubGlobal('Node', page.Node);
  const root = page.document.querySelector<HTMLElement>('paint-board');
  const board = page.document.querySelector<SVGSVGElement>('[data-board]');
  if (!root || !board) throw new Error('The Paint window is missing.');
  // doodle.exe's window, opened, as it is by the time anyone draws.
  root.querySelector('dialog')?.setAttribute('open', '');
  board.getBoundingClientRect = () => ({ ...BOX, toJSON: () => BOX });
  board.setPointerCapture = () => undefined;
  wirePaint(root, {
    send: async () => 'saved',
    join: (listener) => {
      feed = listener;
      return { sendLine: (line) => sentLines.push(line), leave: () => undefined };
    },
    coarse: false,
    me: 'this-page',
    ...deps,
  });
  return { root, board };
}

/** A pointer event at (`x`, `y`) on screen; jsdom has no PointerEvent, so it is a mouse event with an id. */
function pointer(target: Element, type: string, x: number, y: number) {
  const event = new page.MouseEvent(type, { clientX: x, clientY: y, button: 0, bubbles: true, cancelable: true });
  Object.defineProperty(event, 'pointerId', { value: 1 });
  target.dispatchEvent(event);
}

/** Draws from (`x1`, `y1`) to (`x2`, `y2`) on screen. */
function drag(board: Element, [x1, y1]: readonly number[], [x2, y2]: readonly number[]) {
  pointer(board, 'pointerdown', x1 ?? 0, y1 ?? 0);
  pointer(board, 'pointermove', x2 ?? 0, y2 ?? 0);
  pointer(board, 'pointerup', x2 ?? 0, y2 ?? 0);
}

const paths = (board: Element) => [...board.querySelectorAll('[data-strokes] path')];
const button = (root: HTMLElement, name: string) => getByRole(root, 'button', { name, hidden: true });

beforeEach(() => {
  feed = null;
  sentLines = [];
  vi.useFakeTimers({ toFake: ['setTimeout', 'Date'] });
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('LCS Paint', () => {
  it('starts with the brush in pink, and says so', async () => {
    const { root } = await openPaint();
    expect(button(root, paint.tools.brush).getAttribute('aria-pressed')).toBe('true');
    expect(button(root, paint.colors.pink).getAttribute('aria-pressed')).toBe('true');
    expect(getByText(root, 'brush · 6px')).toBeDefined();
  });

  it('draws a stroke where the pen goes and saves it when the pen lifts', async () => {
    const send = vi.fn(async (_stroke: NewStroke): Promise<DrawOutcome> => 'saved');
    const { root, board } = await openPaint({ send });
    drag(board, [40, 30], [80, 60]);

    expect(send).toHaveBeenCalledWith({ tool: 'brush', color: 'pink', size: 6, points: [100, 200, 200, 400] });
    expect(paths(board)).toHaveLength(2);
    expect(board.getAttribute('aria-label')).toBe('The LCS Paint board, with 2 strokes on it');
    expect(root.querySelector('[data-empty]')?.hasAttribute('hidden')).toBe(true);
  });

  it('draws with the tool and colour picked, and the eraser without a colour', async () => {
    const send = vi.fn(async (_stroke: NewStroke): Promise<DrawOutcome> => 'saved');
    const { root, board } = await openPaint({ send });
    button(root, paint.colors.sky).click();
    button(root, paint.tools.pencil).click();
    drag(board, [0, 0], [40, 0]);
    button(root, paint.tools.eraser).click();
    drag(board, [0, 0], [40, 0]);

    expect(send.mock.calls.map(([stroke]) => [stroke.tool, stroke.color, stroke.size])).toEqual([
      ['pencil', 'sky', 3],
      ['eraser', null, 16],
    ]);
    expect(getByText(root, 'eraser · 16px')).toBeDefined();
  });

  it("makes the tool wider each time its size is clicked, and keeps each tool's width", async () => {
    const send = vi.fn(async (_stroke: NewStroke): Promise<DrawOutcome> => 'saved');
    const { root, board } = await openPaint({ send });
    const size = getByRole(root, 'button', { name: `brush · 6px, ${paint.widthHint}` });
    size.click();
    expect(getByText(root, 'brush · 10px')).toBeDefined();
    drag(board, [0, 0], [40, 0]);
    expect(send.mock.calls[0]?.[0].size).toBe(10);

    button(root, paint.tools.pencil).click();
    expect(getByText(root, 'pencil · 3px')).toBeDefined();
    button(root, paint.tools.brush).click();
    expect(getByText(root, 'brush · 10px')).toBeDefined();
  });

  it('carries a long line on as a new stroke when one fills up, so the pen never stops', async () => {
    const send = vi.fn(async (_stroke: NewStroke): Promise<DrawOutcome> => 'saved');
    const { board } = await openPaint({ send });
    pointer(board, 'pointerdown', 0, 0);
    for (let step = 1; step <= MAX_POINTS + 5; step += 1) pointer(board, 'pointermove', step * 2, step % 2);
    pointer(board, 'pointerup', 0, 0);

    expect(send).toHaveBeenCalledTimes(2);
    const [first, second] = send.mock.calls.map(([stroke]) => stroke);
    expect(first?.points).toHaveLength(MAX_POINTS * 2);
    // The second starts where the first ended.
    expect(second?.points.slice(0, 2)).toEqual(first?.points.slice(-2));
  });

  it('keeps the shapes behind one button, and draws a shape corner to corner', async () => {
    const send = vi.fn(async (_stroke: NewStroke): Promise<DrawOutcome> => 'saved');
    const { root, board } = await openPaint({ send });
    const shapes = button(root, paint.shapes);
    const menu = root.querySelector<HTMLElement>('[data-shape-menu]');
    shapes.click();
    expect(shapes.getAttribute('aria-expanded')).toBe('true');
    expect(menu?.hidden).toBe(false);

    button(root, paint.tools.circle).click();
    expect(menu?.hidden).toBe(true);
    expect(shapes.getAttribute('aria-pressed')).toBe('true');
    drag(board, [40, 30], [80, 60]);
    expect(send).toHaveBeenCalledWith({ tool: 'circle', color: 'pink', size: 4, points: [100, 200, 200, 400] });
  });

  it('closes the shapes on Escape, back on their button', async () => {
    const { root } = await openPaint();
    const shapes = button(root, paint.shapes);
    shapes.click();
    root.dispatchEvent(new page.KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    expect(shapes.getAttribute('aria-expanded')).toBe('false');
    expect(page.document.activeElement).toBe(shapes);
  });

  it.each([
    ['drawing_off', paint.problems.drawingOff],
    ['slow_down', paint.problems.slowDown],
    ['failed', paint.problems.failed],
  ] as const)('takes a stroke back off when the answer is %s, and says why', async (outcome, problem) => {
    const { root, board } = await openPaint({ send: async () => outcome });
    drag(board, [40, 30], [80, 60]);
    await vi.waitFor(() => expect(getByText(root, problem)).toBeDefined());
    expect(paths(board)).toHaveLength(1);
    expect(root.querySelector('[data-size]')?.hasAttribute('hidden')).toBe(true);
  });

  it('sends the line live as it is drawn, and says when the pen lifts', async () => {
    const { board } = await openPaint();
    pointer(board, 'pointerdown', 40, 30);
    vi.advanceTimersByTime(100);
    pointer(board, 'pointermove', 80, 60);
    pointer(board, 'pointerup', 80, 60);
    expect(sentLines.map((line) => [line.by, line.points.length, line.done])).toEqual([
      ['this-page', 2, false],
      ['this-page', 4, false],
      ['this-page', 4, true],
    ]);
  });

  it('draws its own stroke once when the saved copy comes back live', async () => {
    const { board } = await openPaint();
    drag(board, [40, 30], [80, 60]);
    feed?.onDrawn({ id: 7, tool: 'brush', color: 'pink', size: 6, points: [100, 200, 200, 400] });
    expect(paths(board)).toHaveLength(2);
    expect(paths(board)[1]?.getAttribute('data-id')).toBe('7');
  });

  it("adds others' saved strokes, and takes off the ones an admin removes", async () => {
    const { board } = await openPaint();
    feed?.onDrawn({ id: 8, tool: 'line', color: 'yellow', size: 4, points: [0, 0, 1000, 1000] });
    expect(paths(board)).toHaveLength(2);
    feed?.onRemoved(1);
    feed?.onRemoved(8);
    expect(paths(board)).toHaveLength(0);
    expect(board.getAttribute('aria-label')).toBe('The LCS Paint board, with 0 strokes on it');
  });

  it("shows another person's line as they draw, then swaps it for their saved stroke", async () => {
    const { board } = await openPaint();
    const points = [0, 0, 500, 500];
    const line: LiveLine = { by: 'other', tool: 'brush', color: 'blue', size: 6, points, done: false };
    feed?.onLine(line);
    const lines = board.querySelector('[data-lines]');
    expect(lines?.querySelectorAll('path')).toHaveLength(2);

    feed?.onLine({ ...line, done: true });
    expect(lines?.querySelectorAll('path')).toHaveLength(1);
    feed?.onDrawn({ id: 9, tool: 'brush', color: 'blue', size: 6, points: [0, 0, 500, 500] });
    expect(lines?.childElementCount).toBe(0);
    expect(paths(board)).toHaveLength(2);
  });

  it("drops another person's finished line when their stroke never comes", async () => {
    const { board } = await openPaint();
    feed?.onLine({ by: 'other', tool: 'brush', color: 'blue', size: 6, points: [0, 0, 5, 5], done: true });
    vi.advanceTimersByTime(5000);
    expect(board.querySelector('[data-lines]')?.childElementCount).toBe(0);
  });

  it('ignores its own lines coming back', async () => {
    const { board } = await openPaint();
    feed?.onLine({ by: 'this-page', tool: 'brush', color: 'blue', size: 6, points: [0, 0, 5, 5], done: false });
    expect(board.querySelector('[data-lines]')?.childElementCount).toBe(0);
  });

  it('says how many have the board open once someone else does', async () => {
    const { root } = await openPaint();
    const presence = root.querySelector<HTMLElement>('[data-presence]');
    feed?.onCount(1);
    expect(presence?.hidden).toBe(true);
    feed?.onCount(3);
    expect(presence?.hidden).toBe(false);
    expect(presence?.textContent).toContain(`3 ${paint.drawing}`);
  });

  it('with a finger, waits for a tool before drawing, and Done gives the page back', async () => {
    const send = vi.fn(async (): Promise<DrawOutcome> => 'saved');
    const { root, board } = await openPaint({ send, coarse: true, join: null });
    drag(board, [40, 30], [80, 60]);
    expect(send).not.toHaveBeenCalled();
    expect(paths(board)).toHaveLength(1);
    expect(root.hasAttribute('data-drawing')).toBe(false);

    button(root, paint.tools.pencil).click();
    expect(root.hasAttribute('data-drawing')).toBe(true);
    drag(board, [40, 30], [80, 60]);
    expect(send).toHaveBeenCalledOnce();
    expect(paths(board)).toHaveLength(2);

    button(root, paint.done).click();
    expect(root.hasAttribute('data-drawing')).toBe(false);
  });
});

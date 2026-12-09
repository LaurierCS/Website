/**
 * The LCS Paint window in the browser. Pick a tool and a colour and draw on the board: the stroke shows as it is
 * drawn, everyone with the board open sees it grow, and when the pen lifts the `hero` function saves it. If it
 * refuses, the stroke comes off again and the window says why. Strokes others save, and ones an admin takes off,
 * arrive live, and the title bar says how many have the board open.
 *
 * With a finger the board scrolls with the page until a tool is tapped, so drawing never fights scrolling; Done
 * gives the page back.
 */
import { DESKTOP } from '../content/desktop';
import {
  BOARD_UNITS,
  DOODLE_COLORS,
  DOODLE_TOOLS,
  type DoodleColor,
  type DoodleTool,
  STROKES_SHOWN,
  type Stroke,
} from './doodles';
import { oneOf, requiredData, requiredElement } from './dom';
import type { DrawOutcome } from './hero-api';
import type { BoardFeed, BoardLink } from './live';
import {
  boardDescription,
  isFull,
  isShape,
  type LiveLine,
  movePoints,
  type NewStroke,
  startPoints,
  strokeColor,
  strokeKey,
  toBoardPoint,
  nextWidth,
  TOOL_SIZES,
  toolLabel,
} from './paint';
import { BOARD_VIEW, strokePath } from './stroke-paths';

/** What the window needs from the page around it, passed in so tests can stand in for them. */
export type PaintDeps = Readonly<{
  send: (stroke: NewStroke) => Promise<DrawOutcome>;
  /** Joins the board live, or null when the page can't (drawing still works, just not live). */
  join: ((feed: BoardFeed) => BoardLink) | null;
  /** Whether the pointer is a finger, so the board waits for a tool to be tapped before it draws. */
  coarse: boolean;
  /** Tells this page's live lines from everyone else's. */
  me: string;
}>;

// How often a line being drawn is sent live, and how long another's finished line waits for its saved stroke.
const SHARE_EVERY_MS = 50;
const LINE_LINGERS_MS = 5000;

const SVG = 'http://www.w3.org/2000/svg';

// An arrow pointer drawn at the end of someone else's line, like the cursor in the design.
const CURSOR = 'M0 0V15L4 11.5L7 18L9.5 17L6.5 10.5H11.5Z';

type Drawing = NewStroke & Readonly<{ pointerId: number; path: SVGPathElement }>;

/** A path drawn the way the board draws every stroke, for `stroke`. */
function strokeElement(stroke: Pick<NewStroke, 'tool' | 'color' | 'size' | 'points'>): SVGPathElement {
  const path = document.createElementNS(SVG, 'path');
  path.setAttribute('d', strokePath(stroke));
  path.setAttribute('fill', 'none');
  path.setAttribute('stroke', strokeColor(stroke.color));
  path.setAttribute('stroke-width', String(stroke.size));
  path.setAttribute('stroke-linecap', 'round');
  path.setAttribute('stroke-linejoin', 'round');
  return path;
}

/** Wires up the Paint window inside `root`: its tools, palette, board and live updates. */
export function wirePaint(root: HTMLElement, deps: PaintDeps): void {
  const board = requiredElement<SVGSVGElement>(root, '[data-board]');
  const strokes = requiredElement<SVGGElement>(board, '[data-strokes]');
  const lines = requiredElement<SVGGElement>(board, '[data-lines]');
  const empty = requiredElement<HTMLElement>(root, '[data-empty]');
  const size = requiredElement<HTMLButtonElement>(root, '[data-size]');
  const sizeLabel = requiredElement<HTMLElement>(size, '[data-size-label]');
  const message = requiredElement<HTMLElement>(root, '[data-message]');
  const presence = requiredElement<HTMLElement>(root, '[data-presence]');
  const presenceCount = requiredElement<HTMLElement>(presence, '[data-count]');
  const shapesButton = requiredElement<HTMLButtonElement>(root, '[data-shapes]');
  const shapeMenu = requiredElement<HTMLElement>(root, '[data-shape-menu]');
  const toolButtons = [...root.querySelectorAll<HTMLButtonElement>('[data-tool]')];
  const colorButtons = [...root.querySelectorAll<HTMLButtonElement>('[data-color]')];
  const { paint } = DESKTOP;

  let tool: DoodleTool = 'brush';
  let color: DoodleColor = 'pink';
  // Each tool keeps the width it was last set to.
  const widths = new Map<DoodleTool, number>(DOODLE_TOOLS.map((each) => [each, TOOL_SIZES[each]]));
  const widthOf = (each: DoodleTool) => widths.get(each) ?? TOOL_SIZES[each];
  let drawingMode = !deps.coarse;
  let drawing: Drawing | null = null;
  let lastShared = 0;
  // This page's strokes waiting to come back saved, by their key.
  const pending = new Map<string, SVGPathElement>();
  // Everyone else's lines being drawn now, by who is drawing them.
  const others = new Map<string, Readonly<{ group: SVGGElement; key: string; done: boolean }>>();

  const saved = () => [...strokes.querySelectorAll<SVGPathElement>('path[data-id]')];

  function updateBoard() {
    const count = strokes.childElementCount;
    board.setAttribute('aria-label', boardDescription(count));
    empty.hidden = count > 0;
  }

  // A problem takes the place of the tool's size until the next stroke.
  function say(text: string) {
    message.textContent = text;
    size.hidden = text !== '';
  }

  function pickTool(next: DoodleTool) {
    tool = next;
    for (const button of toolButtons) button.setAttribute('aria-pressed', String(button.dataset.tool === next));
    shapesButton.setAttribute('aria-pressed', String(isShape(next)));
    sizeLabel.textContent = toolLabel(next, widthOf(next));
  }

  function pickColor(next: DoodleColor) {
    color = next;
    for (const button of colorButtons) button.setAttribute('aria-pressed', String(button.dataset.color === next));
  }

  function setDrawingMode(on: boolean) {
    drawingMode = on || !deps.coarse;
    root.toggleAttribute('data-drawing', deps.coarse && drawingMode);
  }

  function setMenuOpen(open: boolean) {
    shapeMenu.hidden = !open;
    shapesButton.setAttribute('aria-expanded', String(open));
  }

  // Live --------------------------------------------------------------------------------------------------------

  const link = deps.join?.({
    onDrawn(stroke: Stroke) {
      const key = strokeKey(stroke);
      const mine = pending.get(key);
      if (mine) {
        pending.delete(key);
        mine.removeAttribute('data-pending');
        mine.dataset.id = String(stroke.id);
        return;
      }
      for (const [by, line] of others) {
        if (line.key === key) {
          line.group.remove();
          others.delete(by);
        }
      }
      const path = strokeElement(stroke);
      path.dataset.id = String(stroke.id);
      strokes.append(path);
      // The board keeps the newest strokes, like the page did when it was sent.
      const kept = saved();
      for (const old of kept.slice(0, Math.max(0, kept.length - STROKES_SHOWN))) old.remove();
      updateBoard();
    },
    onRemoved(id: number) {
      strokes.querySelector(`path[data-id="${id}"]`)?.remove();
      updateBoard();
    },
    onLine(line: LiveLine) {
      if (line.by !== deps.me) showOthersLine(line);
    },
    onCount(count: number) {
      presence.hidden = count < 2;
      presenceCount.textContent = `${count} ${paint.drawing}`;
    },
  });

  function showOthersLine(line: LiveLine) {
    const known = others.get(line.by);
    const group = known?.group ?? document.createElementNS(SVG, 'g');
    const path = strokeElement(line);
    const cursor = document.createElementNS(SVG, 'path');
    const [x = 0, y = 0] = line.points.slice(-2);
    cursor.setAttribute('d', CURSOR);
    cursor.setAttribute('fill', strokeColor(line.color));
    cursor.setAttribute('stroke', 'var(--color-white)');
    cursor.setAttribute('stroke-width', '1.5');
    const [left, top] = [(x * BOARD_VIEW.width) / BOARD_UNITS, (y * BOARD_VIEW.height) / BOARD_UNITS];
    cursor.setAttribute('transform', `translate(${left} ${top})`);
    group.replaceChildren(path, ...(line.done ? [] : [cursor]));
    if (!known) lines.append(group);
    others.set(line.by, { group, key: strokeKey(line), done: line.done });

    // The saved stroke normally takes its place in a moment; if it never comes (it was refused), it goes anyway.
    if (line.done) {
      setTimeout(() => {
        if (others.get(line.by)?.group === group && others.get(line.by)?.done) {
          group.remove();
          others.delete(line.by);
        }
      }, LINE_LINGERS_MS);
    }
  }

  function share(done: boolean) {
    if (!drawing || !link) return;
    const now = Date.now();
    if (!done && now - lastShared < SHARE_EVERY_MS) return;
    lastShared = now;
    const { tool: lineTool, color: lineColor, size: lineSize, points } = drawing;
    link.sendLine({ by: deps.me, tool: lineTool, color: lineColor, size: lineSize, points: [...points], done });
  }

  // Drawing -----------------------------------------------------------------------------------------------------

  function pointAt(event: PointerEvent) {
    return toBoardPoint(event.clientX, event.clientY, board.getBoundingClientRect());
  }

  /** Starts a stroke at `point` with the tool, colour and width in hand. */
  function begin(pointerId: number, point: readonly [number, number]) {
    const stroke: NewStroke = {
      tool,
      color: tool === 'eraser' ? null : color,
      size: widthOf(tool),
      points: startPoints(tool, point),
    };
    const path = strokeElement(stroke);
    strokes.append(path);
    drawing = { ...stroke, pointerId, path };
    updateBoard();
    share(false);
  }

  board.addEventListener('pointerdown', (event) => {
    if (!drawingMode || drawing || event.button !== 0) return;
    event.preventDefault();
    board.setPointerCapture(event.pointerId);
    say('');
    begin(event.pointerId, pointAt(event));
  });

  board.addEventListener('pointermove', (event) => {
    if (!drawing || event.pointerId !== drawing.pointerId) return;
    const moved: Drawing = { ...drawing, points: movePoints(drawing.tool, drawing.points, pointAt(event)) };
    drawing = moved;
    moved.path.setAttribute('d', strokePath(moved));
    share(false);
    // A full stroke is saved, and the line carries on as a new one from where the pen is.
    if (isFull(moved.tool, moved.points)) {
      const [x = 0, y = 0] = moved.points.slice(-2);
      void finish();
      begin(moved.pointerId, [x, y]);
    }
  });

  for (const type of ['pointerup', 'pointercancel'] as const) {
    board.addEventListener(type, (event) => {
      if (drawing && event.pointerId === drawing.pointerId) void finish();
    });
  }

  async function finish() {
    if (!drawing) return;
    share(true);
    const { path } = drawing;
    const stroke: NewStroke = { tool: drawing.tool, color: drawing.color, size: drawing.size, points: drawing.points };
    drawing = null;
    const key = strokeKey(stroke);
    path.dataset.pending = key;
    pending.set(key, path);

    const outcome = await deps.send(stroke);
    if (outcome === 'saved') return;
    // Refused: it comes off the board, unless the saved copy already arrived (it can't have, but be safe).
    if (pending.get(key) === path) {
      pending.delete(key);
      path.remove();
      updateBoard();
    }
    const { problems } = paint;
    say({ drawing_off: problems.drawingOff, slow_down: problems.slowDown, failed: problems.failed }[outcome]);
  }

  // Tools -------------------------------------------------------------------------------------------------------

  for (const button of toolButtons) {
    const value = oneOf(DOODLE_TOOLS, requiredData(button, 'tool'));
    button.addEventListener('click', () => {
      pickTool(value);
      setMenuOpen(false);
      setDrawingMode(true);
    });
  }
  for (const button of colorButtons) {
    const value = oneOf(DOODLE_COLORS, requiredData(button, 'color'));
    button.addEventListener('click', () => pickColor(value));
  }
  shapesButton.addEventListener('click', () => setMenuOpen(shapeMenu.hidden));
  size.addEventListener('click', () => {
    widths.set(tool, nextWidth(widthOf(tool)));
    sizeLabel.textContent = toolLabel(tool, widthOf(tool));
  });
  root.addEventListener('keydown', (event) => {
    if (event.key !== 'Escape' || shapeMenu.hidden) return;
    setMenuOpen(false);
    shapesButton.focus();
  });
  document.addEventListener('pointerdown', (event) => {
    const target = event.target;
    if (target instanceof Node && !shapeMenu.contains(target) && !shapesButton.contains(target)) setMenuOpen(false);
  });
  requiredElement<HTMLButtonElement>(root, '[data-done]').addEventListener('click', () => {
    setMenuOpen(false);
    setDrawingMode(false);
  });

  pickTool(tool);
  pickColor(color);
  setDrawingMode(!deps.coarse);
  updateBoard();
}

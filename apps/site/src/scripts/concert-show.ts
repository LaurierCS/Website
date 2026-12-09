/**
 * Runs the presidents' concert (components/team/ConcertStage.astro). It starts only when someone clicks one of
 * the lit cards of the groups it's given (or the "click me" beside them), on a computer with a mouse and motion
 * allowed. One song is picked at random; its clip fades in over the build-up, so the drop lands as the light does,
 * and the bars round the cards follow the music itself. "End the show", Esc, scrolling away or leaving the tab
 * fades it all out early. While it plays it asks the credits to hold still, so the cards stay put, and it tells
 * them when it starts and ends, for the mascots on the couch to run off to it and come back.
 */
import { gsap } from 'gsap';
import { CONCERT, type ConcertSong } from '../content/concert';
import { requiredElement } from '../lib/dom';
import { CONCERT_END, CONCERT_START, CREDITS_HOLD, CREDITS_RELEASE } from './credits-events';
import { bringIntoFullView } from './credits-snap';

/** Where the show is: building up, at its peak, or fading out. Nothing while it isn't on. */
type Phase = 'build' | 'peak' | 'out';

/** The laser sheets' and bars' colours, in turn. */
const COLOURS = ['--pink', '--blue', '--yellow', '--light-blue'] as const;
/** The laser sheets from behind each card: where each one points, in degrees off the way that card fans out. */
const SHEET_ANGLES = [-28, 0, 26] as const;
/** Single laser lines between the sheets, the same way. */
const LINE_ANGLES = [-42, -14, 13, 40] as const;
/**
 * Light straight up and down from each card, so the space above and below them isn't empty: lines either side of a
 * small sheet, in degrees off straight up (or down).
 */
const UP_DOWN_LINES = [-16, 16] as const;
/** How long the sheets take to open out from behind the cards at the drop, and the gap between them, in seconds. */
const SHEET_GROW_S = 0.9;
const SHEET_STAGGER_S = 0.12;
/**
 * How much the cards breathe with the bass all the time, and how much more they swell on a beat, so they're
 * always moving with the music; and how far the crowd bobs, in pixels.
 */
const CARD_BREATHE = 0.03;
const CARD_PULSE = 0.07;
const CROWD_BOB_PX = 8;
/** A big beat: how loud it has to be (0 to 1), and how long until the next one counts, in milliseconds. */
const BIG_BEAT = 0.75;
const BIG_BEAT_GAP_MS = 380;
/** How many people hop on a big beat, and how far apart in time the wave runs along the row, in milliseconds. */
const HOPPERS = 4;
const WAVE_STEP_MS = 35;
/**
 * The crowd never stands still: everyone keeps jumping along on their own, some higher and some quicker than
 * others (time for one jump, in seconds, and how high, in pixels), and on the big beats a few jump higher still
 * (how long that takes, in milliseconds, and the lowest and highest, in pixels).
 */
const BOB_S = { least: 1.1, most: 1.7 } as const;
const BOB_PX = { least: 6, most: 18 } as const;
const JUMP_MS = 1100;
const JUMP_PX = { least: 14, most: 38 } as const;
const WAVE_JUMP_PX = 26;

/** One person's own bob, and their jump if they're in the air: when it started and how high it goes. */
type Mover = { bobS: number; bobPx: number; offset: number; jumpAt: number; jumpPx: number };
/** How close (in pixels) a person has to be to a crowd surfer to hold them up. */
const CARRY_REACH_PX = 70;
/** How long a crowd surfer is thrown up for in the finale, in milliseconds, and how high, in pixels. */
const TOSS_MS = 900;
const TOSS_PX = 70;
/**
 * The follow spots home in on their surfer the way a person working the light does: the light swings on a spring
 * (how stiff, and how much it's damped; lightly damped, so it overshoots and comes back), and every so often the
 * operator's aim slips a little ahead, behind, high or low (how far at most, in pixels, and how often, in seconds)
 * before they correct it.
 */
const FOLLOW_STIFFNESS = 40;
const FOLLOW_DAMPING = 5;
const FOLLOW_MISS_PX = 34;
const FOLLOW_MISS_EVERY_S = { least: 0.6, most: 1.4 } as const;
/**
 * With no surfer to follow, a follow spot sweeps the crowd like the crowd lights do: how far either side of
 * straight down it swings, in degrees, and how long one swing there and back takes, in seconds.
 */
const FOLLOW_IDLE_SWING_DEG = 28;
const FOLLOW_IDLE_SWING_S = 8.4;
/**
 * How long a follow spot takes to hand over between sweeping and following, in seconds: quick onto a new surfer,
 * slow off one that's left, since the next one is a while away.
 */
const FOLLOW_ONTO_S = 1.2;
const FOLLOW_OFF_S = 3.5;

/** One follow spot: where it points, how fast it's swinging, and where the operator is aiming, off the surfer. */
type FollowSpot = {
  x: number;
  y: number;
  vx: number;
  vy: number;
  miss: { x: number; y: number };
  nextMissAt: number;
  /** How far it has handed over from sweeping (0) to following (1). */
  following: number;
  /** Where its surfer was last seen, which it eases away from once they've gone. */
  lastX: number;
  lastY: number;
  /** Where it was aiming last frame, to tell how fast its target moves. */
  targetX: number;
  targetY: number;
};
/** How high the crowd's last big wave in the finale goes, in pixels. */
const FINALE_WAVE_PX = 40;
/** A crowd surfer's ride: how far they roll either way (degrees), how high they're bounced (pixels), how often. */
const SURF_ROLL_DEG = 28;
const SURF_BOUNCE_PX = 22;
const SURF_BOUNCES_PER_S = 0.9;

/** A crowd surfer on their way: their picture, when they set off, which way, and where in a roll they start. */
type Surfer = { picture: HTMLImageElement; startedAt: number; rightwards: boolean; spin: number; tossAt: number };
/** One bar every this many pixels round a card's edge. */
const BAR_STEP_PX = 9;
/** How far a card's bars reach out from its edge, in pixels: the gap from the card plus the longest bar. */
const BAR_REACH_PX = 32;
/** How far the page can scroll during the show before that counts as leaving, in pixels. */
const SCROLL_AWAY_PX = 40;
/**
 * The longest the glide that brings the credits into full view can take before the show gives up on starting, in
 * seconds: past the longest glide, so it only gives up when someone else moved the page and the glide never ended.
 */
const GLIDE_GIVE_UP_S = 2.5;
/** The steady beat the bars fall back on when there's no music to follow, in beats a second. */
const FALLBACK_BEATS_PER_S = 2;

/** A card's middle on screen, its size before its tilt, and the tilt. */
type CardSpot = Readonly<{ x: number; y: number; w: number; h: number; tilt: string }>;

/**
 * The sides of a card that face another card close enough for their bars to run into each other: those sides
 * go without bars. Cards that sit apart (stacked, or far enough away) keep the whole ring.
 */
function sidesBeside(spot: CardSpot, spots: readonly CardSpot[]): ReadonlySet<'left' | 'right'> {
  const sides = new Set<'left' | 'right'>();
  for (const other of spots) {
    if (other === spot || Math.abs(other.y - spot.y) >= (other.h + spot.h) / 2) continue;
    const gap = Math.abs(other.x - spot.x) - (other.w + spot.w) / 2;
    if (gap < BAR_REACH_PX * 2) sides.add(other.x > spot.x ? 'right' : 'left');
  }
  return sides;
}

class ConcertStage extends HTMLElement {
  private readonly allowed = window.matchMedia(
    '(min-width: 80rem) and (pointer: fine) and (prefers-reduced-motion: no-preference)',
  );
  private credits!: HTMLElement;
  /** The credits' section, brought into full view before the show starts. */
  private section!: HTMLElement;
  /** Set while the page glides the credits into full view after a click, before the show starts. */
  private starting: gsap.core.Tween | null = null;
  private spreads: HTMLElement[] = [];
  private cards: HTMLElement[] = [];
  private hint!: HTMLButtonElement;
  private volumeInput!: HTMLInputElement;
  private progress!: HTMLElement;
  private clock!: HTMLElement;
  private bars: HTMLElement[] = [];
  private rings: HTMLElement[] = [];
  private sheets: HTMLElement[] = [];
  private wash!: HTMLElement;
  private backlight!: HTMLElement;
  private crowd!: HTMLElement;
  private peakAt = 0;
  private people: HTMLElement[] = [];
  private movers: Mover[] = [];
  private pyros: HTMLElement[] = [];
  private surferPictures: string[] = [];
  private surfers: Surfer[] = [];
  private surfs = 0;
  /** Each follow spot's swing, while it has a surfer to light. */
  private followAt: FollowSpot[] = [];
  private followLastAt = 0;
  private lastBigBeat = 0;
  private pyroLevel = 0;
  private phase: Phase | null = null;
  private timers: gsap.core.Tween[] = [];
  private startedAt = 0;
  private scrollAtStart = 0;
  private volume: number = CONCERT.volume;
  private muted = false;
  private song: ConcertSong | null = null;
  private audio: HTMLAudioElement | null = null;
  private context: AudioContext | null = null;
  private gain: GainNode | null = null;
  private analyser: AnalyserNode | null = null;
  private levels = new Uint8Array(0);
  private playing = false;

  connectedCallback(): void {
    const credits = this.closest<HTMLElement>('team-credits');
    if (!credits) throw new Error('The concert has to sit inside the team credits.');
    this.credits = credits;
    this.section = requiredElement<HTMLElement>(credits, 'section');
    const groups = (this.dataset.groups ?? '').split(',').filter(Boolean);
    // The prints' side only: a print is a direct child of its group (the stills' groups hold no people).
    this.spreads = groups.flatMap((group) => [...credits.querySelectorAll<HTMLElement>(`[data-group="${group}"]`)]);
    this.cards = this.spreads.flatMap((spread) => [
      ...spread.querySelectorAll<HTMLElement>(':scope > [data-person]'),
    ]);
    this.spreads = this.spreads.filter((spread) => spread.querySelector(':scope > [data-person]'));
    this.hint = requiredElement<HTMLButtonElement>(this, '[data-concert-start]');
    this.volumeInput = requiredElement<HTMLInputElement>(this, '[data-volume]');
    this.progress = requiredElement<HTMLElement>(this, '[data-progress]');
    this.clock = requiredElement<HTMLElement>(this, '[data-time]');
    this.wash = requiredElement<HTMLElement>(this, '[data-wash]');
    this.backlight = requiredElement<HTMLElement>(this, '[data-backlight]');
    this.crowd = requiredElement<HTMLElement>(this, '[data-crowd]');
    this.people = [...this.crowd.querySelectorAll<HTMLElement>('[data-person-in-crowd]')];
    const between = (range: Readonly<{ least: number; most: number }>) =>
      range.least + Math.random() * (range.most - range.least);
    this.movers = this.people.map(() => ({
      bobS: between(BOB_S),
      bobPx: between(BOB_PX),
      offset: Math.random() * Math.PI * 2,
      jumpAt: -Infinity,
      jumpPx: 0,
    }));
    this.pyros = [...this.querySelectorAll<HTMLElement>('[data-pyro]')];
    this.surferPictures = (this.crowd.dataset.surfers ?? '').split(' ').filter(Boolean);

    this.hint.addEventListener('click', () => this.start());
    // Pointing at the hint holds the credits too, so the cards don't roll away from under it.
    this.hint.addEventListener('pointerenter', () => {
      if (!this.phase) this.credits.dispatchEvent(new Event(CREDITS_HOLD));
    });
    this.hint.addEventListener('pointerleave', () => {
      if (!this.phase && !this.starting) this.credits.dispatchEvent(new Event(CREDITS_RELEASE));
    });
    for (const card of this.cards) {
      card.addEventListener('click', (event) => {
        // The card's own links still just open.
        if (event.target instanceof Element && event.target.closest('a')) return;
        if (this.isLit()) this.start();
      });
    }
    requiredElement(this, '[data-concert-end]').addEventListener('click', () => {
      this.end();
    });
    this.volumeInput.addEventListener('input', () => this.setVolume(Number(this.volumeInput.value)));
    window.addEventListener('keydown', (event) => {
      if (!this.phase) return;
      if (event.key === 'Escape') this.end();
      if (event.key === 'm' || event.key === 'M') this.toggleMute();
    });
    window.addEventListener('scroll', () => {
      if (this.phase && Math.abs(window.scrollY - this.scrollAtStart) > SCROLL_AWAY_PX) this.end();
      if (!this.hint.hidden) this.placeHint();
    }, { passive: true });
    window.addEventListener('resize', () => (this.phase ? this.end() : this.showHint()));
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) this.end();
    });

    // The hint shows while the presidents are lit, and the credits are rolling (not the contact sheet).
    const watch = new MutationObserver(() => this.showHint());
    for (const spread of this.spreads) {
      watch.observe(spread, { attributes: true, attributeFilter: ['data-current'] });
    }
    watch.observe(credits, { attributes: true, attributeFilter: ['data-rolling'] });
    this.allowed.addEventListener('change', () => this.showHint());
    this.setVolume(this.volume);
    this.showHint();
  }

  /** Whether the concert's cards are the lit group right now, rolling, where the show is allowed. */
  private isLit(): boolean {
    return (
      this.allowed.matches &&
      this.credits.hasAttribute('data-rolling') &&
      this.spreads.some((spread) => spread.hasAttribute('data-current'))
    );
  }

  private showHint(): void {
    this.hint.hidden = !this.isLit() || this.phase !== null || this.starting !== null;
    if (!this.hint.hidden) this.placeHint();
  }

  /**
   * The hint sits above the cards: its arrow's tip a little above the first card's top, near its right corner,
   * with the words off to the right of the arrow (as in Figma).
   */
  private placeHint(): void {
    const first = this.cards.find((card) => card.offsetParent !== null);
    if (!first) return;
    const box = first.getBoundingClientRect();
    // The arrow's tip is 8 of its 64 units in and 34 of 40 down; the drawing is 3.5rem wide.
    const unit = parseFloat(getComputedStyle(document.documentElement).fontSize) * 3.5 / 64;
    this.hint.style.setProperty('--x', `${box.left + box.width * 0.9 - 8 * unit}px`);
    this.hint.style.setProperty('--y', `${box.top - 36 - 34 * unit}px`);
  }

  /**
   * Starts the show. The credits are held still and the page glides until they're in full view, couch and all, so
   * the whole show is seen (half scrolled in, the bottom of it would be cut off); the show starts once it's there.
   * Should something else move the page and the glide never end, it gives up and the credits roll on.
   */
  private start(): void {
    if (this.phase || this.starting || !this.isLit()) return;
    // Made on the click itself: browsers only let a page play sound in answer to one, and the show starts later.
    this.context ??= new AudioContext();
    void this.context.resume();
    this.credits.dispatchEvent(new Event(CREDITS_HOLD));
    this.hint.hidden = true;
    this.starting = gsap.delayedCall(GLIDE_GIVE_UP_S, () => {
      this.starting = null;
      this.credits.dispatchEvent(new Event(CREDITS_RELEASE));
      this.showHint();
    });
    bringIntoFullView(this.section, () => {
      if (!this.starting) return;
      this.starting.kill();
      this.starting = null;
      this.play();
    });
  }

  /** The show itself, with a song at random. */
  private play(): void {
    this.song = CONCERT.songs[Math.floor(Math.random() * CONCERT.songs.length)] ?? null;
    // The presidents stopped being lit on the way (or there's nothing to play): no show, and the credits roll on.
    if (this.phase || !this.isLit() || !this.song) {
      this.credits.dispatchEvent(new Event(CREDITS_RELEASE));
      this.showHint();
      return;
    }
    this.credits.dispatchEvent(new Event(CONCERT_START));
    this.scrollAtStart = window.scrollY;
    this.hint.hidden = true;
    // The cards come up in front of the show, so the lights, laser sheets and bars are all behind them.
    for (const card of this.cards) card.toggleAttribute('data-concert-on', true);
    this.fillPlayer(this.song);
    this.setStage();
    this.playSong(this.song);
    this.startedAt = performance.now();
    this.setPhase('build');
    gsap.ticker.add(this.frame);
    this.timers = [
      gsap.delayedCall(CONCERT.buildUpS, () => {
        this.peakAt = performance.now();
        this.setPhase('peak');
        this.drop();
      }),
      gsap.delayedCall(CONCERT.lengthS - CONCERT.fadeOutS - CONCERT.finaleS, () => this.finale()),
      gsap.delayedCall(CONCERT.lengthS - CONCERT.fadeOutS, () => this.end()),
    ];
  }

  /** Ends the show: everything fades out with the music, then it's put away. */
  private end(): void {
    if (!this.phase || this.phase === 'out') return;
    for (const timer of this.timers) timer.kill();
    this.setPhase('out');
    this.fadeTo(0, CONCERT.fadeOutS);
    this.timers = [gsap.delayedCall(CONCERT.fadeOutS, () => this.stop())];
  }

  private stop(): void {
    gsap.ticker.remove(this.frame);
    this.audio?.pause();
    this.playing = false;
    this.phase = null;
    delete this.dataset.phase;
    for (const card of this.cards) {
      card.removeAttribute('data-concert-on');
      card.style.scale = '';
    }
    for (const surfer of this.surfers) surfer.picture.remove();
    this.followAt = [];
    for (const person of this.people) person.style.transform = '';
    this.surfers = [];
    for (const person of this.people) person.removeAttribute('data-carry');
    for (const stick of this.crowd.querySelectorAll('.concert-stick')) stick.remove();
    for (const cannon of this.querySelectorAll('[data-cannon]')) cannon.removeAttribute('data-fired');
    this.credits.dispatchEvent(new Event(CREDITS_RELEASE));
    this.credits.dispatchEvent(new Event(CONCERT_END));
    this.showHint();
  }

  /**
   * The finale: both cannons fire again, the crowd does one last big wave, and every crowd surfer still on the
   * crowd is thrown up once.
   */
  private finale(): void {
    for (const cannon of this.querySelectorAll<HTMLElement>('[data-cannon]')) {
      cannon.removeAttribute('data-fired');
      void cannon.offsetWidth;
      cannon.toggleAttribute('data-fired', true);
    }
    const now = performance.now();
    for (const mover of this.movers) mover.jumpAt = -Infinity;
    this.people.forEach((_, i) => this.hop(i, FINALE_WAVE_PX, i * WAVE_STEP_MS));
    for (const surfer of this.surfers) surfer.tossAt = now;
    this.cheer();
  }

  private setPhase(phase: Phase): void {
    this.phase = phase;
    this.dataset.phase = phase;
  }

  private fillPlayer(song: ConcertSong): void {
    requiredElement<HTMLImageElement>(this, '[data-cover]').src = song.cover;
    requiredElement(this, '[data-picked-by]').textContent = song.pickedBy;
    requiredElement(this, '[data-title]').textContent = song.title;
    requiredElement(this, '[data-artist]').textContent = song.artist;
    requiredElement<HTMLAnchorElement>(this, '[data-song-link]').href = song.spotify;
  }

  /**
   * Fits the stage to where things are right now: the header's bottom (for the rails and the lights), the cards
   * (the pools of light, the beams, the backlight, the laser sheets and the bars), and "End the show" above them.
   */
  private setStage(): void {
    const header = document.querySelector('header');
    this.style.setProperty('--concert-top', `${header ? header.getBoundingClientRect().bottom : 88}px`);
    const spots = this.cards.filter((card) => card.offsetParent !== null).map((card) => this.spotOf(card));
    const [first] = spots;
    const last = spots.at(-1);
    if (!first || !last) return;

    // The pools of light round the cards.
    spots.slice(0, 2).forEach((spot, index) => {
      this.style.setProperty(`--hole-${index + 1}-x`, `${spot.x}px`);
      this.style.setProperty(`--hole-${index + 1}-y`, `${spot.y}px`);
    });
    if (spots.length === 1) this.style.setProperty('--hole-2-x', '-50%');
    this.style.setProperty('--hole-w', `${first.w * 0.95}px`);
    this.style.setProperty('--hole-h', `${first.h * 0.8}px`);

    // Each card light aims at a card: the left one at the first, the right one at the last.
    this.aim('left', first);
    this.aim('right', last);
    this.setSweeps();

    // "End the show" above the cards, in the middle of them.
    const end = requiredElement<HTMLElement>(this, '[data-concert-end]');
    const top = Math.min(...spots.map((spot) => spot.y - spot.h / 2));
    end.style.setProperty('--x', `${spots.reduce((sum, spot) => sum + spot.x, 0) / spots.length}px`);
    end.style.setProperty('--y', `${top - 64}px`);

    // A warm column of light behind each card, for the biggest beats.
    this.pyros.forEach((pyro, i) => {
      const spot = spots[Math.min(i, spots.length - 1)];
      if (!spot) return;
      pyro.style.setProperty('--x', `${spot.x}px`);
      pyro.style.setProperty('--y', `${spot.y + spot.h / 2}px`);
    });

    // The backlight behind the cards, between them.
    this.backlight.style.setProperty('--x', `${(first.x + last.x) / 2}px`);
    this.backlight.style.setProperty('--y', `${(first.y + last.y) / 2}px`);

    // Laser sheets from behind each photo, and the bars round each card (not on the sides where two cards meet).
    const layer = requiredElement(this, '[data-cards-layer]');
    layer.replaceChildren();
    this.bars = [];
    this.rings = [];
    this.sheets = [];
    const leftmost = spots.reduce((a, b) => (b.x < a.x ? b : a));
    spots.forEach((spot, card) => {
      // The leftmost card's sheets fan left, the others' right, so they cross the page rather than each other.
      const base = spot === leftmost ? 180 : 0;
      SHEET_ANGLES.forEach((angle, i) => {
        layer.append(this.sheetAt(spot, base + (base ? -angle : angle), card + i, i));
      });
      LINE_ANGLES.forEach((angle, i) => {
        layer.append(this.line(spot, base + (base ? -angle : angle), card + i, i));
      });
      // Above and below the card: a small sheet straight up and straight down, a line either side of each.
      for (const vertical of [270, 90]) {
        layer.append(this.sheetAt(spot, vertical, card + vertical, 0, 'concert-sheet--short'));
        UP_DOWN_LINES.forEach((angle, i) => {
          layer.append(this.line(spot, vertical + angle, card + i + 1, i + 1, 'concert-line--short'));
        });
      }
      layer.append(this.barsFor(spot, card, sidesBeside(spot, spots)));
    });
  }

  /** Where a card sits on screen: the middle of its box, its own size, and its tilt. */
  private spotOf(card: HTMLElement): CardSpot {
    const box = card.getBoundingClientRect();
    return {
      x: box.left + box.width / 2,
      y: box.top + box.height / 2,
      w: card.offsetWidth,
      h: card.offsetHeight,
      tilt: getComputedStyle(card).rotate === 'none' ? '0deg' : getComputedStyle(card).rotate,
    };
  }

  /** Turns a light towards what it lights (a card, a crowd surfer) and lays its beam from the lens to it. */
  private aim(side: string, spot: Readonly<{ x: number; y: number; w: number }>): void {
    const light = requiredElement<HTMLElement>(this, `[data-spot="${side}"]`).getBoundingClientRect();
    // The can turns about its yoke, 24 of its 72 units down; its lens is 24 units further along the can.
    const unit = light.width / 72;
    const pivot = { x: light.left + 36 * unit, y: light.top + 24 * unit };
    const turn = Math.atan2(-(spot.x - pivot.x), spot.y - pivot.y);
    requiredElement<HTMLElement>(this, `[data-spot="${side}"] [data-head]`).style.setProperty(
      '--aim',
      `${(turn * 180) / Math.PI}deg`,
    );
    const lens = { x: pivot.x - Math.sin(turn) * 24 * unit, y: pivot.y + Math.cos(turn) * 24 * unit };
    const beam = requiredElement<HTMLElement>(this, `[data-beam="${side}"]`);
    beam.style.setProperty('--from-x', `${lens.x}px`);
    beam.style.setProperty('--from-y', `${lens.y}px`);
    beam.style.setProperty('--length', `${Math.hypot(spot.x - lens.x, spot.y - lens.y) + spot.w / 2}px`);
    beam.style.setProperty('--angle', `${Math.atan2(spot.y - lens.y, spot.x - lens.x)}rad`);
  }

  /** The drop: the crowd jumps in a wave from left to right, both cannons fire, and the crowd surfing starts. */
  private drop(): void {
    this.people.forEach((_, i) => this.hop(i, WAVE_JUMP_PX, i * WAVE_STEP_MS));
    for (const cannon of this.querySelectorAll('[data-cannon]')) cannon.toggleAttribute('data-fired', true);
    this.cheer();
    this.timers.push(gsap.delayedCall(1, () => this.surf()));
  }

  /**
   * Person `index` jumps `heightPx` high, after `delayMs`. Someone already in the air finishes their jump first,
   * so a jump never snaps back to the ground halfway.
   */
  private hop(index: number, heightPx: number, delayMs = 0): void {
    const mover = this.movers[index];
    const now = performance.now();
    if (!mover || now < mover.jumpAt + JUMP_MS) return;
    mover.jumpAt = now + delayMs;
    mover.jumpPx = heightPx;
  }

  /** Moves everyone: their own jumping along, plus a bigger jump on top if they're doing one. */
  private moveCrowd(now: number): void {
    const seconds = now / 1000;
    this.people.forEach((person, i) => {
      const mover = this.movers[i];
      if (!mover) return;
      // A hop, not a sway: up and back down to their feet each time, like jumping along to a song.
      const bob = mover.bobPx * Math.abs(Math.sin((seconds / mover.bobS) * Math.PI + mover.offset));
      const inAir = (now - mover.jumpAt) / JUMP_MS;
      const jump = inAir >= 0 && inAir < 1 ? mover.jumpPx * Math.sin(Math.PI * inAir) : 0;
      person.style.transform = `translateY(${-(bob + jump)}px)`;
    });
  }

  /** The lights above and below the cards brighten for a moment, as if the stage answers the crowd. */
  private cheer(): void {
    this.toggleAttribute('data-cheer', true);
    this.timers.push(gsap.delayedCall(0.3, () => this.removeAttribute('data-cheer')));
  }

  /** Someone in the crowd throws a light stick up; it arcs up and fades out at the top. */
  private throwStick(person: HTMLElement): void {
    const stick = document.createElement('span');
    stick.className = 'concert-stick';
    stick.style.setProperty('--x', person.style.getPropertyValue('--x'));
    stick.style.setProperty('--dx', `${(Math.random() - 0.5) * 8}rem`);
    stick.style.setProperty('--c', `var(${COLOURS[Math.floor(Math.random() * COLOURS.length)]})`);
    stick.addEventListener('animationend', () => stick.remove(), { once: true });
    this.crowd.append(stick);
  }

  /**
   * The next crowd surfer: the next mascot in turn, passed over the crowd one way, then the other way next time.
   * Then the one after, a while later, even if this one is still on their way.
   */
  private surf(): void {
    if (this.phase !== 'peak' || this.surferPictures.length === 0) return;
    const picture = document.createElement('img');
    picture.className = 'concert-surfer';
    picture.alt = '';
    picture.src = this.surferPictures[this.surfs % this.surferPictures.length] ?? '';
    // Behind the crowd's signs and arms, so they're held up by the hands rather than floating over them.
    this.crowd.prepend(picture);
    this.surfers.push({
      picture,
      startedAt: performance.now(),
      rightwards: this.surfs % 2 === 0,
      spin: Math.random() * Math.PI * 2,
      tossAt: -Infinity,
    });
    this.surfs += 1;
    this.timers.push(gsap.delayedCall(CONCERT.surferEveryS, () => this.surf()));
  }

  /**
   * Moves each crowd surfer along: not smoothly, but rolled from side to side and bounced up as hands push them
   * on, the way a real crowd surfer goes. The people underneath each one hold them up.
   */
  private carrySurfers(): void {
    const now = performance.now();
    const width = this.crowd.clientWidth;
    const held = new Set<HTMLElement>();
    this.surfers = this.surfers.filter((surfer) => {
      const seconds = (now - surfer.startedAt) / 1000;
      const progress = seconds / CONCERT.surferCrossS;
      if (progress >= 1) {
        surfer.picture.remove();
        return false;
      }
      const along = surfer.rightwards ? progress : 1 - progress;
      const x = -80 + along * (width + 160);
      const phase = seconds * SURF_BOUNCES_PER_S * Math.PI * 2 + surfer.spin;
      const tossed = (now - surfer.tossAt) / TOSS_MS;
      const toss = tossed >= 0 && tossed < 1 ? Math.sin(Math.PI * tossed) * TOSS_PX : 0;
      const bounce = Math.abs(Math.sin(phase)) * SURF_BOUNCE_PX + toss;
      const roll = Math.sin(phase * 0.5) * SURF_ROLL_DEG;
      surfer.picture.style.translate = `${x}px ${-bounce}px`;
      surfer.picture.style.rotate = `${(surfer.rightwards ? 70 : -70) + roll}deg`;
      for (const person of this.people) {
        const middle = person.offsetLeft + person.offsetWidth / 2;
        if (Math.abs(middle - (x + 32)) < CARRY_REACH_PX) held.add(person);
      }
      return true;
    });
    for (const person of this.people) person.toggleAttribute('data-carry', held.has(person));
    this.followSurfers();
  }

  /**
   * The two follow spots each light a crowd surfer with a round pool of light: the left one whoever came in from
   * the left, the right one whoever came in from the right, so they never fight over the same one. They stay on
   * their surfer, but not locked: the light swings on a spring towards where the operator is aiming, which leads
   * the surfer a little (so it keeps up) and now and then slips ahead, behind, high or low, so the light
   * overshoots, misses by a bit and homes back in. With no surfer for it, a follow spot sweeps the crowd like the
   * crowd lights; it eases onto the next surfer, and once a surfer has gone it drifts slowly back to sweeping.
   */
  private followSurfers(): void {
    const now = performance.now();
    // Seconds since the last frame, capped so a stalled tab doesn't fling the lights.
    const dt = Math.min((now - this.followLastAt) / 1000, 0.05);
    this.followLastAt = now;
    const crowdY = this.crowd.getBoundingClientRect().top + this.crowd.clientHeight / 3;
    ['follow-1', 'follow-2'].forEach((name, i) => {
      // The left light (follow-1) takes surfers heading right, the right light those heading left.
      const surfer = this.surfers.find((one) => one.rightwards === (i === 0)) ?? null;
      const light = requiredElement<HTMLElement>(this, `[data-spot="${name}"]`).getBoundingClientRect();
      // Sweeping, the two swing as mirror images of each other.
      const swing = Math.sin((now / 1000 / FOLLOW_IDLE_SWING_S) * Math.PI * 2) * (i === 0 ? 1 : -1);
      const sweepX = light.left + light.width / 2 + Math.tan((swing * FOLLOW_IDLE_SWING_DEG * Math.PI) / 180) *
        (crowdY - light.bottom);
      const spot = this.followAt[i] ?? {
        x: sweepX,
        y: crowdY,
        vx: 0,
        vy: 0,
        miss: { x: 0, y: 0 },
        nextMissAt: now,
        following: 0,
        lastX: sweepX,
        lastY: crowdY,
        targetX: sweepX,
        targetY: crowdY,
      };
      if (surfer) {
        const box = surfer.picture.getBoundingClientRect();
        spot.lastX = box.left + box.width / 2;
        spot.lastY = box.top + box.height / 2;
        spot.following = Math.min(1, spot.following + dt / FOLLOW_ONTO_S);
      } else {
        spot.following = Math.max(0, spot.following - dt / FOLLOW_OFF_S);
      }
      // Ease in and out of the handover, so the light drifts between sweeping and following rather than lurching.
      const blend = spot.following * spot.following * (3 - 2 * spot.following);
      const targetX = sweepX + (spot.lastX - sweepX) * blend;
      const targetY = crowdY + (spot.lastY - crowdY) * blend;
      if (now >= spot.nextMissAt) {
        const angle = Math.random() * Math.PI * 2;
        const by = surfer ? Math.random() * FOLLOW_MISS_PX : 0;
        spot.miss = { x: Math.cos(angle) * by, y: Math.sin(angle) * by * 0.7 };
        const { least, most } = FOLLOW_MISS_EVERY_S;
        spot.nextMissAt = now + (least + Math.random() * (most - least)) * 1000;
      }
      // Aim where the target is heading, by as much as the spring would trail, so the light keeps up with it.
      const lead = dt > 0 ? FOLLOW_DAMPING / FOLLOW_STIFFNESS / dt : 0;
      const aimX = targetX + (targetX - spot.targetX) * lead + spot.miss.x * blend;
      const aimY = targetY + (targetY - spot.targetY) * lead + spot.miss.y * blend;
      spot.targetX = targetX;
      spot.targetY = targetY;
      spot.vx += ((aimX - spot.x) * FOLLOW_STIFFNESS - spot.vx * FOLLOW_DAMPING) * dt;
      spot.vy += ((aimY - spot.y) * FOLLOW_STIFFNESS - spot.vy * FOLLOW_DAMPING) * dt;
      spot.x += spot.vx * dt;
      spot.y += spot.vy * dt;
      this.followAt[i] = spot;
      this.aim(name, { x: spot.x, y: spot.y, w: 0 });
      requiredElement<HTMLElement>(this, `[data-pool="${name}"]`).style.translate = `${spot.x}px ${spot.y}px`;
    });
  }



  /** The two crowd lights sweep from where they hang down across the crowd (the sweep itself is CSS). */
  private setSweeps(): void {
    for (const name of ['sweep-1', 'sweep-2']) {
      const light = requiredElement<HTMLElement>(this, `[data-spot="${name}"]`).getBoundingClientRect();
      const unit = light.width / 72;
      const beam = requiredElement<HTMLElement>(this, `[data-beam="${name}"]`);
      beam.style.setProperty('--from-x', `${light.left + 36 * unit}px`);
      beam.style.setProperty('--from-y', `${light.top + 24 * unit}px`);
      beam.style.setProperty('--length', `${window.innerHeight - light.top}px`);
    }
  }

  /** A sheet of laser light from behind a card, pointing `angle` degrees; `colour` and `order` pick its look. */
  private sheetAt(spot: CardSpot, angle: number, colour: number, order: number, kind = ''): HTMLElement {
    const sheet = document.createElement('span');
    sheet.className = `concert-sheet ${kind}`.trim();
    sheet.style.setProperty('--x', `${spot.x}px`);
    sheet.style.setProperty('--y', `${spot.y - spot.h * 0.1}px`);
    sheet.style.setProperty('--a', `${angle}deg`);
    sheet.style.setProperty('--c', `var(${COLOURS[colour % COLOURS.length]})`);
    sheet.style.setProperty('--i', String(order));
    this.sheets.push(sheet);
    return sheet;
  }

  /** A single laser line from behind a card, pointing `angle` degrees; it grows out at the drop (CSS). */
  private line(spot: CardSpot, angle: number, colour: number, order: number, kind = ''): HTMLElement {
    const line = document.createElement('span');
    line.className = `concert-line ${kind}`.trim();
    line.style.setProperty('--x', `${spot.x}px`);
    line.style.setProperty('--y', `${spot.y - spot.h * 0.1}px`);
    line.style.setProperty('--a', `${angle}deg`);
    line.style.setProperty('--c', `var(${COLOURS[colour % COLOURS.length]})`);
    line.style.setProperty('--i', String(order));
    return line;
  }

  /**
   * The bars round one card: one every few pixels along each edge, growing outward, except along the `inner`
   * sides, those right beside another card, where they'd only run into it.
   */
  private barsFor(spot: CardSpot, card: number, inner: ReadonlySet<'left' | 'right'>): HTMLElement {
    const ring = document.createElement('span');
    ring.className = 'concert-bars';
    ring.style.setProperty('--x', `${spot.x}px`);
    ring.style.setProperty('--y', `${spot.y}px`);
    ring.style.setProperty('--w', `${spot.w}px`);
    ring.style.setProperty('--h', `${spot.h}px`);
    ring.style.setProperty('--tilt', spot.tilt);
    const edges = [
      ['top', spot.w],
      ['right', spot.h],
      ['bottom', spot.w],
      ['left', spot.h],
    ] as const;
    let n = card;
    for (const [side, length] of edges) {
      if ((side === 'left' || side === 'right') && inner.has(side)) continue;
      for (let along = 6; along < length - 4; along += BAR_STEP_PX) {
        const bar = document.createElement('span');
        bar.className = 'concert-bar';
        bar.dataset.side = side;
        bar.style[side === 'top' || side === 'bottom' ? 'left' : 'top'] = `${along}px`;
        bar.style.setProperty('--c', `var(${COLOURS[n++ % COLOURS.length]})`);
        ring.append(bar);
        this.bars.push(bar);
      }
    }
    this.rings.push(ring);
    return ring;
  }

  /** Starts the song where the show starts in it, silent, fading in over the build-up. */
  private playSong(song: ConcertSong): void {
    this.audio?.pause();
    const audio = new Audio(encodeURI(song.audio));
    this.audio = audio;
    this.playing = false;
    audio.preload = 'auto';
    audio.addEventListener('loadedmetadata', () => {
      audio.currentTime = song.startAtS;
    }, { once: true });
    audio.addEventListener('playing', () => {
      this.playing = true;
    });
    audio.addEventListener('error', () => {
      this.playing = false;
    });
    // Made on the click that started the show (`start`), when browsers allow sound.
    this.context ??= new AudioContext();
    const source = this.context.createMediaElementSource(audio);
    this.gain = this.context.createGain();
    this.analyser = this.context.createAnalyser();
    this.analyser.fftSize = 256;
    this.analyser.smoothingTimeConstant = 0.75;
    this.levels = new Uint8Array(this.analyser.frequencyBinCount);
    source.connect(this.gain).connect(this.analyser).connect(this.context.destination);
    this.gain.gain.value = 0;
    void this.context.resume();
    // A song that won't play (no file yet) leaves the show silent, with the bars on a steady beat.
    audio.play().catch(() => undefined);
    this.fadeTo(this.muted ? 0 : this.volume, CONCERT.buildUpS);
  }

  /** Moves the volume to `level` over `seconds`, from wherever it is now. */
  private fadeTo(level: number, seconds: number): void {
    if (!this.context || !this.gain) return;
    const now = this.context.currentTime;
    this.gain.gain.cancelScheduledValues(now);
    this.gain.gain.setValueAtTime(this.gain.gain.value, now);
    this.gain.gain.linearRampToValueAtTime(level, now + seconds);
  }

  private setVolume(level: number): void {
    this.volume = level;
    this.muted = level === 0;
    this.volumeInput.value = String(level);
    this.volumeInput.style.setProperty('--level', `${level * 100}%`);
    requiredElement<HTMLElement>(this, '.concert-volume').toggleAttribute('data-muted', this.muted);
    if (this.phase && this.phase !== 'out') this.fadeTo(level, 0.08);
  }

  private toggleMute(): void {
    this.muted = !this.muted;
    requiredElement<HTMLElement>(this, '.concert-volume').toggleAttribute('data-muted', this.muted);
    if (this.phase !== 'out') this.fadeTo(this.muted ? 0 : this.volume, 0.15);
  }

  /**
   * Each frame: the bars follow the music (or the steady beat); on the bass the cards swell, the crowd bobs, the
   * backlight and the floor glow brighten and the laser sheets open wider; the progress bar and time move on.
   */
  private readonly frame = (): void => {
    const elapsed = (performance.now() - this.startedAt) / 1000;
    const hasMusic = this.playing && this.analyser !== null;
    if (hasMusic) this.analyser?.getByteFrequencyData(this.levels);
    // The bass: the lowest few bands of the music, or the steady beat.
    const bass = hasMusic
      ? this.levels.slice(1, 5).reduce((sum, level) => sum + level, 0) / (4 * 255)
      : 0.5 + 0.5 * Math.sin(elapsed * Math.PI * 2 * FALLBACK_BEATS_PER_S);
    // A beat: only the louder part of the bass counts, so the cards stay still between kicks.
    const beat = Math.max(0, bass - 0.45) / 0.55;
    const swell = String(1 + CARD_BREATHE * bass + CARD_PULSE * beat);
    for (const card of this.cards) card.style.scale = swell;
    for (const ring of this.rings) ring.style.scale = swell;
    this.crowd.style.translate = `0 ${(1 - bass) * CROWD_BOB_PX}px`;
    // On a big beat at the peak: a few people hop, now and then one throws a light stick, the stage answers.
    const now = performance.now();
    if (this.phase === 'peak' && beat > BIG_BEAT && now - this.lastBigBeat > BIG_BEAT_GAP_MS) {
      this.lastBigBeat = now;
      for (let i = 0; i < HOPPERS; i++) {
        const height = JUMP_PX.least + Math.random() * (JUMP_PX.most - JUMP_PX.least);
        this.hop(Math.floor(Math.random() * this.people.length), height);
      }
      const thrower = this.people[Math.floor(Math.random() * this.people.length)];
      if (thrower && Math.random() < 0.5) this.throwStick(thrower);
      this.cheer();
    }
    // The pyro rises on the biggest beats and falls away slowly.
    this.pyroLevel = Math.max(this.pyroLevel * 0.92, this.phase === 'peak' && beat > 0.9 ? 1 : 0);
    for (const pyro of this.pyros) pyro.style.opacity = String(this.pyroLevel);
    this.moveCrowd(now);
    this.carrySurfers();
    this.backlight.style.opacity = String(0.45 + 0.55 * bass);
    this.wash.style.opacity = String(0.25 + 0.75 * bass);
    // The sheets open out one after another at the drop, then open and close with the music.
    const sincePeak = this.phase === 'build' ? -1 : (performance.now() - this.peakAt) / 1000;
    this.sheets.forEach((sheet, i) => {
      const delay = (i % SHEET_ANGLES.length) * SHEET_STAGGER_S;
      const grow = Math.min(1, Math.max(0, (sincePeak - delay) / SHEET_GROW_S));
      const out = 1 - (1 - grow) ** 3;
      sheet.style.scale = `${out} ${out * (0.55 + 0.6 * bass)}`;
    });
    this.bars.forEach((bar, i) => {
      // Spread the bars over the low and middle of the music, where the beat is.
      const level = hasMusic
        ? (this.levels[2 + ((i * 7) % 56)] ?? 0) / 255
        : 0.5 + 0.5 * Math.sin(elapsed * Math.PI * 2 * FALLBACK_BEATS_PER_S + i * 0.45);
      const side = bar.dataset.side;
      const amount = 0.12 + 0.88 * level;
      bar.style.transform = side === 'left' || side === 'right' ? `scaleX(${amount})` : `scaleY(${amount})`;
    });
    const shown = Math.min(CONCERT.lengthS, elapsed);
    this.progress.style.scale = `${shown / CONCERT.lengthS} 1`;
    this.clock.textContent = `${time(shown)} / ${time(CONCERT.lengthS)}`;
  };
}

/** Seconds as m:ss. */
function time(seconds: number): string {
  const whole = Math.floor(seconds);
  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, '0')}`;
}

customElements.define('concert-stage', ConcertStage);

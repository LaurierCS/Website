/**
 * Runs the presidents' concert (components/team/ConcertStage.astro). It starts only when someone clicks one of
 * the lit cards of the groups it's given (or the "click me" beside them), on a computer with a mouse and motion
 * allowed. One song is picked at random; its clip fades in over the build-up, so the drop lands as the lasers do,
 * and the bars round the cards follow the music itself. "End the show", Esc, scrolling away or leaving the tab
 * fades it all out early. While it plays it asks the credits to hold still, so the cards stay put.
 */
import { gsap } from 'gsap';
import { CONCERT, type ConcertSong } from '../content/concert';
import { requiredElement } from '../lib/dom';
import { CREDITS_HOLD, CREDITS_RELEASE } from './credits-events';

/** Where the show is: building up, at its peak, or fading out. Nothing while it isn't on. */
type Phase = 'build' | 'peak' | 'out';

/** The lasers' and bars' colours, in turn. */
const COLOURS = ['--pink', '--blue', '--yellow', '--light-blue'] as const;
/** How many lasers come out from behind each card, and how far apart they fan, in degrees. */
const LASERS = 5;
const LASER_FAN_DEG = 16;
/** One bar every this many pixels round a card's edge. */
const BAR_STEP_PX = 9;
/** How far the page can scroll during the show before that counts as leaving, in pixels. */
const SCROLL_AWAY_PX = 40;
/** The steady beat the bars fall back on when there's no music to follow, in beats a second. */
const FALLBACK_BEATS_PER_S = 2;

/** A card's middle on screen, its size before its tilt, and the tilt. */
type CardSpot = Readonly<{ x: number; y: number; w: number; h: number; tilt: string }>;

class ConcertStage extends HTMLElement {
  private readonly allowed = window.matchMedia(
    '(min-width: 80rem) and (pointer: fine) and (prefers-reduced-motion: no-preference)',
  );
  private credits!: HTMLElement;
  private spreads: HTMLElement[] = [];
  private cards: HTMLElement[] = [];
  private hint!: HTMLButtonElement;
  private volumeInput!: HTMLInputElement;
  private progress!: HTMLElement;
  private clock!: HTMLElement;
  private bars: HTMLElement[] = [];
  private halos: HTMLElement[] = [];
  private wash!: HTMLElement;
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

    this.hint.addEventListener('click', () => this.start());
    // Pointing at the hint holds the credits too, so the cards don't roll away from under it.
    this.hint.addEventListener('pointerenter', () => {
      if (!this.phase) this.credits.dispatchEvent(new Event(CREDITS_HOLD));
    });
    this.hint.addEventListener('pointerleave', () => {
      if (!this.phase) this.credits.dispatchEvent(new Event(CREDITS_RELEASE));
    });
    for (const card of this.cards) {
      card.addEventListener('click', (event) => {
        // The card's own links still just open.
        if (event.target instanceof Element && event.target.closest('a')) return;
        if (this.isLit()) this.start();
      });
    }
    requiredElement(this, '[data-concert-end]').addEventListener('click', () => this.end());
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
    this.hint.hidden = !this.isLit() || this.phase !== null;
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

  private start(): void {
    if (this.phase || !this.isLit()) return;
    this.song = CONCERT.songs[Math.floor(Math.random() * CONCERT.songs.length)] ?? null;
    if (!this.song) return;
    this.credits.dispatchEvent(new Event(CREDITS_HOLD));
    this.scrollAtStart = window.scrollY;
    this.hint.hidden = true;
    // The cards come up in front of the show, so the lights, lasers and bars are all behind them.
    for (const card of this.cards) card.toggleAttribute('data-concert-on', true);
    this.fillPlayer(this.song);
    this.setStage();
    this.playSong(this.song);
    this.startedAt = performance.now();
    this.setPhase('build');
    gsap.ticker.add(this.frame);
    this.timers = [
      gsap.delayedCall(CONCERT.buildUpS, () => this.setPhase('peak')),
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
    for (const card of this.cards) card.removeAttribute('data-concert-on');
    this.credits.dispatchEvent(new Event(CREDITS_RELEASE));
    this.showHint();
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
   * (the pools of light, the beams, the lasers and the bars), and "End the show" above the cards.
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

    // Each light aims at a card: the left one at the first, the right one at the last.
    this.aim('left', first);
    this.aim('right', last);

    // "End the show" above the cards, in the middle of them.
    const end = requiredElement<HTMLElement>(this, '[data-concert-end]');
    const top = Math.min(...spots.map((spot) => spot.y - spot.h / 2));
    end.style.setProperty('--x', `${spots.reduce((sum, spot) => sum + spot.x, 0) / spots.length}px`);
    end.style.setProperty('--y', `${top - 64}px`);

    // Lasers from behind each photo, and the bars round each card.
    const layer = requiredElement(this, '[data-cards-layer]');
    layer.replaceChildren();
    this.bars = [];
    this.halos = [];
    spots.forEach((spot, card) => {
      // The first card's lasers fan left, the others' right, so they cross the page rather than each other.
      const base = card === 0 ? 160 : 10;
      for (let i = 0; i < LASERS; i++) {
        const laser = document.createElement('span');
        laser.className = 'concert-laser';
        laser.style.setProperty('--x', `${spot.x}px`);
        laser.style.setProperty('--y', `${spot.y - spot.h * 0.15}px`);
        laser.style.setProperty('--a', `${base + (i - (LASERS - 1) / 2) * LASER_FAN_DEG}deg`);
        laser.style.setProperty('--c', `var(${COLOURS[(i + card) % COLOURS.length]})`);
        laser.style.setProperty('--i', String(i));
        layer.append(laser);
      }
      layer.prepend(this.haloFor(spot));
      layer.append(this.barsFor(spot, card));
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

  /** Turns a light towards a card and lays its beam from the lens to the card. */
  private aim(side: 'left' | 'right', spot: CardSpot): void {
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

  /** Rays of light turning slowly behind a card, swelling with the bass. */
  private haloFor(spot: CardSpot): HTMLElement {
    const halo = document.createElement('span');
    halo.className = 'concert-halo';
    halo.style.setProperty('--x', `${spot.x}px`);
    halo.style.setProperty('--y', `${spot.y}px`);
    halo.style.setProperty('--size', `${Math.max(spot.w, spot.h) * 2.4}px`);
    this.halos.push(halo);
    return halo;
  }

  /** The bars round one card: one every few pixels along each edge, growing outward. */
  private barsFor(spot: CardSpot, card: number): HTMLElement {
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
    // Created on the click that starts the show: browsers only let a page play sound after one.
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
   * Each frame: the bars follow the music (or the steady beat), the rays behind the cards and the glow along the
   * floor swell with the bass, and the progress bar and time move on.
   */
  private readonly frame = (): void => {
    const elapsed = (performance.now() - this.startedAt) / 1000;
    const hasMusic = this.playing && this.analyser !== null;
    if (hasMusic) this.analyser?.getByteFrequencyData(this.levels);
    // The bass: the lowest few bands of the music, or the steady beat.
    const bass = hasMusic
      ? this.levels.slice(1, 5).reduce((sum, level) => sum + level, 0) / (4 * 255)
      : 0.5 + 0.5 * Math.sin(elapsed * Math.PI * 2 * FALLBACK_BEATS_PER_S);
    for (const halo of this.halos) {
      halo.style.opacity = String(0.35 + 0.65 * bass);
      halo.style.scale = String(0.9 + 0.2 * bass);
    }
    this.wash.style.opacity = String(0.25 + 0.75 * bass);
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

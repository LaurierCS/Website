/**
 * The big counter on the Check-in tab: how many are in the room, as flip-clock digits the door can read from
 * across the room. A digit that changes rolls like an odometer, the one moment of motion on the tab: up when
 * someone comes in, down when someone is taken off. Leading zeros are dimmed so the real number stands out.
 */
import { AnimatePresence, motion, type Variants } from 'motion/react';
import { useState } from 'react';
import type { RoomCount } from '../../lib/checkin/room-count';
import { clubTime } from '../../lib/time/dates';

// Three digits fit any club event; a bigger crowd just gets more cards.
const MIN_DIGITS = 3;

/** 1 when the count went up, -1 when it went down. */
type Direction = 1 | -1;

// Each digit fills its card, so a full roll moves it the card's whole height and it is out of sight before it
// is removed. Going up, the new digit rises from below and pushes the old one out the top.
const ROLL: Variants = {
  enter: (direction: Direction) => ({ y: direction === 1 ? '100%' : '-100%' }),
  shown: { y: 0 },
  leave: (direction: Direction) => ({ y: direction === 1 ? '-100%' : '100%' }),
};

type RoomCounterProps = {
  /** Null while the list is loading or couldn't be loaded. */
  room: RoomCount | null;
  /**
   * Said under the number instead of the latest arrival when the list couldn't be loaded. The door list below
   * announces it and offers to try again, so here it is only a reminder.
   */
  failure: string | null;
};

export function RoomCounter({ room, failure }: RoomCounterProps) {
  const count = room?.count ?? 0;
  const digits = String(count).padStart(MIN_DIGITS, '0');
  const leadingZeros = digits.length - String(count).length;
  // Which way the last change went, worked out while rendering the new count so the roll starts the same frame.
  const [shownCount, setShownCount] = useState(count);
  const [direction, setDirection] = useState<Direction>(1);
  if (count !== shownCount) {
    setDirection(count > shownCount ? 1 : -1);
    setShownCount(count);
  }

  return (
    <div className="flex items-center gap-4 rounded-card border-2 border-line bg-well px-4 py-4 sm:gap-5.5 sm:px-6 sm:py-5.5">
      <p className="flex shrink-0 gap-1.5 sm:gap-2">
        <span className="sr-only">{room === null ? 'Loading the count' : `${count} in the room`}</span>
        {[...digits].map((digit, index) => (
          <span
            // Keyed by place, so each card stays put and only its digit rolls.
            key={index}
            aria-hidden="true"
            className={`relative grid h-17 w-12 place-items-center overflow-hidden rounded-tag bg-deep font-display text-5xl font-extrabold sm:h-23 sm:w-16 sm:text-6xl ${
              index < leadingZeros ? 'text-line' : 'text-yellow'
            }`}
          >
            {/* `custom` reaches the leaving digit too, so it rolls out the same way the new one rolls in. */}
            <AnimatePresence initial={false} custom={direction}>
              <motion.span
                key={digit}
                custom={direction}
                variants={ROLL}
                initial="enter"
                animate="shown"
                exit="leave"
                transition={{ type: 'spring', stiffness: 500, damping: 32 }}
                className="absolute inset-0 grid place-items-center"
              >
                {digit}
              </motion.span>
            </AnimatePresence>
          </span>
        ))}
      </p>
      <div className="grid gap-1">
        {/* Read out with the number above, so it isn't heard twice. */}
        <p aria-hidden="true" className="font-display text-xl font-extrabold sm:text-2xl">
          in the room
        </p>
        {room !== null && room.lastMinute > 0 && (
          <p className="font-display text-sm font-bold text-live">+{room.lastMinute} in the last minute</p>
        )}
        {failure !== null ? (
          <p className="text-sm text-danger-soft">
            {failure}
          </p>
        ) : (
          room !== null && (
            <p className="text-sm text-muted max-sm:hidden">
              {room.latest
                ? `Last: ${room.latest.firstName} ${room.latest.lastName}, ${clubTime(room.latest.createdAt)}`
                : 'No one yet'}
            </p>
          )
        )}
      </div>
    </div>
  );
}

/**
 * The event the team credits send each time a new group of names is lit (not while they rewind), so things
 * watching the credits (the mascots on the couch) can react without the credits knowing about them.
 */
export const GROUP_LIT = 'credits:group-lit';

/**
 * Sent to the credits by something putting on a show over them (the presidents' concert), to keep them still
 * until it's done, and to let them roll again.
 */
export const CREDITS_HOLD = 'credits:hold';
export const CREDITS_RELEASE = 'credits:release';

/**
 * Sent on the credits by the presidents' concert as it starts and once it's over (ended early or not), so the
 * mascots on the couch can run off to it and come back without the concert knowing about them.
 */
export const CONCERT_START = 'credits:concert-start';
export const CONCERT_END = 'credits:concert-end';

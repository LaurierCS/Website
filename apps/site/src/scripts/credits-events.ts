/**
 * The event the team credits send each time a new group of names is lit (not while they rewind), so things
 * watching the credits (the birds on the couch) can react without the credits knowing about them.
 */
export const GROUP_LIT = 'credits:group-lit';

/**
 * Sent to the credits by something putting on a show over them (the presidents' concert), to keep them still
 * until it's done, and to let them roll again.
 */
export const CREDITS_HOLD = 'credits:hold';
export const CREDITS_RELEASE = 'credits:release';

/**
 * Ask the library page to show one of its sections (e.g. from the top bar).
 * The request is kept until the library is on screen to pick it up.
 */
export type LibrarySectionRequest = 'ayah_flow' | 'dhikr' | 'duas' | 'verses' | 'groups';

/** The sahifa's top-bar actions. */
export type SahifaBarAction = 'note' | 'stickers' | 'images';
export const SAHIFA_ACTION_EVENT = 'raqim:sahifa-action';

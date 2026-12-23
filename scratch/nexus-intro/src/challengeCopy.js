/** PM Tide–approved copy for Option C (verbatim). */

export const OBJECTIVE =
  'Order the team to open the gate: clear the hazard, set the pattern, beat the lever window, and lock the pulse.';

export const CHARACTER_VERBS = {
  anne: 'Spots the safe window through the traps.',
  maya: "Reads the chamber's sequence and rhythm.",
  eli: 'Hits the levers before the window snaps shut.',
  vibrion: 'Holds the pulse to lock the gate.',
};

export const FAIL_TELLS = {
  blocked: 'Blocked — the traps tripped before anyone cleared a safe path.',
  outOfSequence: "Out of sequence — the mechanism isn't keyed to a pattern yet.",
  noSurge: 'No surge — the resonance arc fizzled before the levers locked in.',
};

export const SYNC_MISS = 'Order worked — retry the Sync window to lock the gate.';

/** Short captions during EXECUTE (action beats, not new lore). */
export const EXECUTE_CAPTIONS = {
  anne: 'Clearing the foresight trap window.',
  maya: 'Setting the chamber cadence.',
  eli: 'Hitting the levers inside the window.',
  vibrion: 'Channeling the pulse to the gate.',
};
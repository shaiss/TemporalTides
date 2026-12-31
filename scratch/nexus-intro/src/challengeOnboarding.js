import { diagnoseStep, REQUIRED_ORDER, SLOT_COUNT } from './challengeLoop.js';

export const GUIDE_STORAGE_KEY = 'nexus-option-c-guide-seen';

/** PM Tide verbatim — first-run coachmarks. */
export const GUIDE_COPY = {
  objective: 'Your goal is up top. Read it first.',
  lens: 'Tap a character to see the room through their eyes.',
  tray: 'Each slot says what the gate needs. Pick who fits, 1 to 4.',
  go: 'Press Go and watch your plan play out.',
  sync: 'When the circles line up, hit Sync.',
};

export const GUIDE_STEP_ORDER = ['objective', 'lens', 'tray', 'go', 'sync'];

/** Actions that advance each guide step (player performs the step — no Next button). */
export const GUIDE_ACTION_FOR_STEP = {
  objective: 'ack-objective',
  lens: 'lens-tap',
  tray: 'slot-fill',
  go: 'go-press',
  sync: 'sync-press',
};

/** Short labels under tray slots (PLAN), matches objective order. */
export const SLOT_NEED_LABELS = [
  'Clear the hazard',
  'Set the pattern',
  'Beat the lever window',
  'Lock the pulse',
];

/** Why-guidance lines for the active / next slot. */
export const SLOT_NEED_WHY = [
  'First, we need someone who can spot a safe path through the traps.',
  'Next, we need someone who can sense a pattern.',
  'Then we need someone fast enough to hit the levers in time.',
  'Last, we need someone who can hold the pulse to lock the gate.',
];

export const HINT_T2 = 'Whose lens shows that? Tap them to check.';
export const DISPLAY_NAMES = { anne: 'Anne', maya: 'Maya', eli: 'Eli', vibrion: 'Vibrion' };

/**
 * @param {(string|null)[]} plan
 * @returns {{ slot: number, expectedId: string, empty: boolean } | null}
 */
export function firstTrayIssue(plan) {
  for (let i = 0; i < SLOT_COUNT; i++) {
    if (!plan[i]) {
      return { slot: i, expectedId: REQUIRED_ORDER[i], empty: true };
    }
    if (diagnoseStep(plan, i)) {
      return { slot: i, expectedId: REQUIRED_ORDER[i], empty: false };
    }
  }
  return null;
}

/**
 * Which slot drives the need-why line (focused empty/wrong, else first empty/wrong).
 * @param {(string|null)[]} plan
 * @param {number | null} focusedSlot
 * @returns {number | null}
 */
export function planGuidanceSlot(plan, focusedSlot = null) {
  const issue = firstTrayIssue(plan);
  if (focusedSlot != null && focusedSlot >= 0 && focusedSlot < SLOT_COUNT) {
    if (!plan[focusedSlot]) return focusedSlot;
    if (issue && issue.slot === focusedSlot) return focusedSlot;
  }
  return issue ? issue.slot : null;
}

/** @param {number} slotIndex */
export function needWhyLineForSlot(slotIndex) {
  return SLOT_NEED_WHY[slotIndex] ?? '';
}

/** @returns {string} Verbatim T3 or empty when tray is fully correct. */
export function hintTier3Text(plan) {
  const issue = firstTrayIssue(plan);
  if (!issue) return '';
  const name = DISPLAY_NAMES[issue.expectedId] ?? issue.expectedId;
  return `Slot ${issue.slot + 1} should be ${name}.`;
}

export function hintTextForTier(tier, plan) {
  if (tier === 1) {
    const issue = firstTrayIssue(plan);
    return needWhyLineForSlot(issue ? issue.slot : 0);
  }
  if (tier === 2) return HINT_T2;
  if (tier === 3) {
    const t3 = hintTier3Text(plan);
    if (t3) return t3;
    const issue = firstTrayIssue(plan);
    return needWhyLineForSlot(issue ? issue.slot : 0);
  }
  return '';
}

/**
 * Which conduit segment (0–3) is the next unsatisfied dependency link.
 * @returns {number | null}
 */
export function nextUnsatisfiedLinkIndex(plan) {
  for (let i = 0; i < SLOT_COUNT; i++) {
    if (!plan[i] || diagnoseStep(plan, i)) return i;
  }
  return null;
}

export function shouldPulseConduit(executeFailCount, plan) {
  if (executeFailCount < 2) return null;
  return nextUnsatisfiedLinkIndex(plan);
}

/**
 * Tray UI: pulse the `›` between slots link and link+1 (li index = link + 1).
 * @returns {number | null}
 */
export function trayConnectorPulseLiIndex(executeFailCount, plan) {
  const link = shouldPulseConduit(executeFailCount, plan);
  if (link == null) return null;
  return link + 1;
}

export class ChallengeGuide {
  /**
   * @param {{ getItem?: (k: string) => string | null, setItem?: (k: string, v: string) => void } | null} storage
   */
  constructor(storage = null) {
    this.storage = storage;
    /** @type {boolean} */
    this.active = false;
    this.stepIndex = 0;
    /** Replay via ? ignores storage until complete or skip. */
    this.replaySession = false;
  }

  readSeen() {
    return this.storage?.getItem(GUIDE_STORAGE_KEY) === '1';
  }

  markSeen() {
    this.storage?.setItem(GUIDE_STORAGE_KEY, '1');
  }

  /** First visit or forced replay. */
  start({ replay = false } = {}) {
    if (replay) {
      this.replaySession = true;
      this.active = true;
      this.stepIndex = 0;
      return;
    }
    if (!this.readSeen()) {
      this.active = true;
      this.stepIndex = 0;
    }
  }

  skip() {
    this.active = false;
    this.replaySession = false;
    this.markSeen();
  }

  currentStep() {
    return this.active ? GUIDE_STEP_ORDER[this.stepIndex] ?? null : null;
  }

  copy() {
    const step = this.currentStep();
    return step ? GUIDE_COPY[step] : '';
  }

  /**
   * @param {'ack-objective'|'lens-tap'|'slot-fill'|'go-press'|'sync-press'} action
   */
  advance(action) {
    if (!this.active) return false;
    const step = this.currentStep();
    if (!step || GUIDE_ACTION_FOR_STEP[step] !== action) return false;
    this.stepIndex += 1;
    if (this.stepIndex >= GUIDE_STEP_ORDER.length) {
      this.active = false;
      this.replaySession = false;
      this.markSeen();
    }
    return true;
  }

  /** After Go, ensure sync coachmark shows even if go-press already advanced. */
  syncStepPending() {
    return this.active && this.currentStep() === 'sync';
  }
}

export class HintState {
  constructor() {
    /** @type {0|1|2|3} */
    this.tier = 0;
  }

  reset() {
    this.tier = 0;
  }

  /** @returns {string} Shown hint text */
  bump(plan) {
    this.tier = Math.min(3, this.tier + 1);
    return hintTextForTier(this.tier, plan);
  }

  peek(plan) {
    if (this.tier === 0) return '';
    return hintTextForTier(this.tier, plan);
  }
}
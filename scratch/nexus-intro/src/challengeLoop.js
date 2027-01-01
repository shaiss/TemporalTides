import { CHARACTER_IDS } from './inkStory.js';
import { FAIL_TELLS, SYNC_MISS } from './challengeCopy.js';

export const SLOT_COUNT = 4;
export const REQUIRED_ORDER = ['anne', 'maya', 'eli', 'vibrion'];

/** @typedef {'plan'|'execute'|'sync'|'pass'} ChallengePhase */

export const FAIL_KIND = {
  BLOCKED: 'blocked',
  OUT_OF_SEQUENCE: 'outOfSequence',
  NO_SURGE: 'noSurge',
};

/**
 * Causal dependency check at execute step `stepIndex` (0-based).
 * @returns {null | { kind: keyof typeof FAIL_KIND, tell: string }}
 */
export function diagnoseStep(plan, stepIndex) {
  const who = plan[stepIndex];
  if (stepIndex === 0) {
    if (who !== 'anne') return { kind: FAIL_KIND.BLOCKED, tell: FAIL_TELLS.blocked };
    return null;
  }
  if (stepIndex === 1) {
    if (who !== 'maya') {
      if (who === 'eli' || who === 'vibrion') {
        return { kind: FAIL_KIND.OUT_OF_SEQUENCE, tell: FAIL_TELLS.outOfSequence };
      }
      return { kind: FAIL_KIND.OUT_OF_SEQUENCE, tell: FAIL_TELLS.outOfSequence };
    }
    return null;
  }
  if (stepIndex === 2) {
    if (who !== 'eli') {
      if (who === 'vibrion') return { kind: FAIL_KIND.NO_SURGE, tell: FAIL_TELLS.noSurge };
      return { kind: FAIL_KIND.OUT_OF_SEQUENCE, tell: FAIL_TELLS.outOfSequence };
    }
    return null;
  }
  if (stepIndex === 3) {
    if (who !== 'vibrion') {
      return { kind: FAIL_KIND.OUT_OF_SEQUENCE, tell: FAIL_TELLS.outOfSequence };
    }
    return null;
  }
  return null;
}

/** First failing step for a full plan, or null if order is correct through all four. */
export function diagnosePlan(plan) {
  for (let i = 0; i < SLOT_COUNT; i++) {
    const hit = diagnoseStep(plan, i);
    if (hit) return { step: i, who: plan[i], ...hit };
  }
  return null;
}

export function planReady(plan) {
  return plan.length === SLOT_COUNT && plan.every((id) => CHARACTER_IDS.includes(id));
}

/** @param {number} exceptSlot slot index to ignore (e.g. the slot being filled) */
export function characterInPlan(plan, id, exceptSlot = -1) {
  return plan.some((p, i) => p === id && i !== exceptSlot);
}

/**
 * Option C state machine: PLAN → EXECUTE → SYNC → PASS, with FAIL returning to PLAN (plan preserved).
 */
export class ChallengeLoop {
  constructor() {
    /** @type {ChallengePhase} */
    this.phase = 'plan';
    /** @type {(string|null)[]} */
    this.plan = Array(SLOT_COUNT).fill(null);
    this.executeStep = 0;
    /** @type {null | ReturnType<typeof diagnosePlan>} */
    this.lastFail = null;
    this.syncActive = false;
    this.syncMissShown = false;
    this.orderLocked = false;
    this.executeFailCount = 0;
  }

  get syncMissMessage() {
    return SYNC_MISS;
  }

  place(slot, id) {
    if (this.phase !== 'plan' || this.orderLocked) return false;
    if (slot < 0 || slot >= SLOT_COUNT || !CHARACTER_IDS.includes(id)) return false;
    if (characterInPlan(this.plan, id, slot)) return false;
    this.plan[slot] = id;
    this.lastFail = null;
    return true;
  }

  clearSlot(slot) {
    if (this.phase !== 'plan' || this.orderLocked) return false;
    if (slot < 0 || slot >= SLOT_COUNT) return false;
    this.plan[slot] = null;
    return true;
  }

  swapOrPlace(from, to, id) {
    if (this.phase !== 'plan' || this.orderLocked) return false;
    if (characterInPlan(this.plan, id, from ?? -1)) return false;
    const other = this.plan[to];
    this.plan[to] = id;
    if (from != null && from !== to) {
      if (other) this.plan[from] = other;
      else this.plan[from] = null;
    }
    return true;
  }

  /** @returns {boolean} whether EXECUTE may start */
  canGo() {
    return this.phase === 'plan' && planReady(this.plan);
  }

  /** Begin EXECUTE playback from PLAN. */
  beginExecute() {
    if (!this.canGo()) return false;
    this.phase = 'execute';
    this.executeStep = 0;
    this.lastFail = null;
    this.syncMissShown = false;
    return true;
  }

  /**
   * After each animated step, advance or fail.
   * @returns {'continue'|'fail'|'sync'}
   */
  completeExecuteStep() {
    if (this.phase !== 'execute') return 'fail';
    const hit = diagnoseStep(this.plan, this.executeStep);
    if (hit) {
      this.lastFail = { step: this.executeStep, who: this.plan[this.executeStep], ...hit };
      this.phase = 'plan';
      this.executeStep = 0;
      this.orderLocked = false;
      this.executeFailCount += 1;
      return 'fail';
    }
    this.executeStep += 1;
    if (this.executeStep >= SLOT_COUNT) {
      this.phase = 'sync';
      this.orderLocked = true;
      this.syncActive = true;
      return 'sync';
    }
    return 'continue';
  }

  /** Player missed the Sync timing window; retry SYNC only. */
  missSync() {
    if (this.phase !== 'sync') return false;
    this.syncActive = true;
    this.syncMissShown = true;
    return true;
  }

  /** Successful Sync tap inside the window. */
  confirmSync() {
    if (this.phase !== 'sync' || !this.syncActive) return false;
    this.phase = 'pass';
    this.syncActive = false;
    return true;
  }

  /** Called when sync window opens (player can tap). */
  openSyncWindow() {
    if (this.phase !== 'sync') return;
    this.syncActive = true;
  }

  closeSyncWindow() {
    if (this.phase !== 'sync') return;
    this.syncActive = false;
  }

  replay() {
    this.phase = 'plan';
    this.plan = Array(SLOT_COUNT).fill(null);
    this.executeStep = 0;
    this.lastFail = null;
    this.syncActive = false;
    this.syncMissShown = false;
    this.orderLocked = false;
    this.executeFailCount = 0;
  }

  view() {
    return {
      phase: this.phase,
      plan: [...this.plan],
      planReady: planReady(this.plan),
      executeStep: this.executeStep,
      lastFail: this.lastFail,
      syncActive: this.syncActive,
      syncMissShown: this.syncMissShown,
      orderLocked: this.orderLocked,
      executeFailCount: this.executeFailCount,
    };
  }
}
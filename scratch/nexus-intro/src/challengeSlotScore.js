/** @typedef {'correct' | 'misplaced' | 'absent'} SlotFeedbackKind */

export const FEEDBACK_LABELS = {
  correct: 'Correct position',
  misplaced: 'Wrong position',
  absent: 'Not in this puzzle',
};

/**
 * Wordle-style per-slot scoring (pure).
 * @param {(string|null)[]} plan
 * @param {string[]} solution same length as plan slots; duplicates allowed
 * @returns {(SlotFeedbackKind | null)[]} null when plan slot empty
 */
export function scoreSlots(plan, solution) {
  const n = plan.length;
  /** @type {(SlotFeedbackKind | null)[]} */
  const scores = Array(n).fill(null);
  const remaining = new Map();
  for (const id of solution) {
    remaining.set(id, (remaining.get(id) ?? 0) + 1);
  }

  for (let i = 0; i < n; i++) {
    const id = plan[i];
    if (!id) continue;
    if (i < solution.length && id === solution[i]) {
      scores[i] = 'correct';
      remaining.set(id, (remaining.get(id) ?? 0) - 1);
    }
  }

  for (let i = 0; i < n; i++) {
    const id = plan[i];
    if (!id || scores[i] === 'correct') continue;
    if ((remaining.get(id) ?? 0) > 0) {
      scores[i] = 'misplaced';
      remaining.set(id, remaining.get(id) - 1);
    } else {
      scores[i] = 'absent';
    }
  }

  return scores;
}

export function feedbackAriaLabel(kind) {
  return FEEDBACK_LABELS[kind] ?? '';
}
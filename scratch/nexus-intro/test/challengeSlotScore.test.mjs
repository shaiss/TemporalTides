import { test } from 'node:test';
import assert from 'node:assert/strict';
import { scoreSlots } from '../src/challengeSlotScore.js';
import { REQUIRED_ORDER } from '../src/challengeLoop.js';

const SOLUTION = [...REQUIRED_ORDER];

test('scoreSlots: all correct', () => {
  assert.deepEqual(scoreSlots(SOLUTION, SOLUTION), ['correct', 'correct', 'correct', 'correct']);
});

test('scoreSlots: all misplaced (reversed)', () => {
  const plan = [...SOLUTION].reverse();
  assert.deepEqual(scoreSlots(plan, SOLUTION), ['misplaced', 'misplaced', 'misplaced', 'misplaced']);
});

test('scoreSlots: mixed correct and misplaced', () => {
  const plan = ['anne', 'eli', 'maya', 'vibrion'];
  assert.deepEqual(scoreSlots(plan, SOLUTION), ['correct', 'misplaced', 'misplaced', 'correct']);
});

test('scoreSlots: absent character outside solution roster', () => {
  const solution = ['anne', 'maya', 'eli'];
  const plan = ['anne', 'extra', 'eli'];
  assert.deepEqual(scoreSlots(plan, solution), ['correct', 'absent', 'correct']);
});

test('scoreSlots: duplicate handling matches Wordle rules', () => {
  const solution = ['anne', 'anne', 'maya', 'maya'];
  const plan = ['anne', 'maya', 'anne', 'maya'];
  assert.deepEqual(scoreSlots(plan, solution), ['correct', 'misplaced', 'misplaced', 'correct']);
});

test('scoreSlots: empty slots score null', () => {
  assert.deepEqual(scoreSlots(['anne', null, null, null], SOLUTION), ['correct', null, null, null]);
});
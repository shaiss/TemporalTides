import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  ChallengeLoop,
  characterInPlan,
  diagnoseStep,
  diagnosePlan,
  FAIL_KIND,
  REQUIRED_ORDER,
} from '../src/challengeLoop.js';
import { portraitPlacedInPlan, ROSTER_PLACED_CLASS } from '../src/optionC.js';
import { FAIL_TELLS, SYNC_MISS } from '../src/challengeCopy.js';

test('correct order passes all diagnose steps', () => {
  const plan = [...REQUIRED_ORDER];
  assert.equal(diagnosePlan(plan), null);
  for (let i = 0; i < 4; i++) assert.equal(diagnoseStep(plan, i), null);
});

test('anyone before Anne uses blocked tell', () => {
  const plan = ['maya', 'anne', 'eli', 'vibrion'];
  const hit = diagnoseStep(plan, 0);
  assert.equal(hit.kind, FAIL_KIND.BLOCKED);
  assert.equal(hit.tell, FAIL_TELLS.blocked);
});

test('Eli or Vibrion before Maya uses out-of-sequence tell', () => {
  let hit = diagnoseStep(['anne', 'eli', 'maya', 'vibrion'], 1);
  assert.equal(hit.kind, FAIL_KIND.OUT_OF_SEQUENCE);
  assert.equal(hit.tell, FAIL_TELLS.outOfSequence);
  hit = diagnoseStep(['anne', 'vibrion', 'eli', 'vibrion'], 1);
  assert.equal(hit.tell, FAIL_TELLS.outOfSequence);
});

test('Vibrion before Eli uses no-surge tell', () => {
  const hit = diagnoseStep(['anne', 'maya', 'vibrion', 'eli'], 2);
  assert.equal(hit.kind, FAIL_KIND.NO_SURGE);
  assert.equal(hit.tell, FAIL_TELLS.noSurge);
});

test('PLAN → EXECUTE → SYNC → PASS state machine', () => {
  const loop = new ChallengeLoop();
  assert.equal(loop.phase, 'plan');
  REQUIRED_ORDER.forEach((id, i) => loop.place(i, id));
  assert.ok(loop.canGo());
  loop.beginExecute();
  assert.equal(loop.phase, 'execute');
  for (let i = 0; i < 4; i++) {
    assert.equal(loop.completeExecuteStep(), i < 3 ? 'continue' : 'sync');
  }
  assert.equal(loop.phase, 'sync');
  assert.ok(loop.orderLocked);
  assert.ok(loop.syncActive);
  assert.ok(loop.confirmSync());
  assert.equal(loop.phase, 'pass');
});

test('EXECUTE fail returns to PLAN with plan preserved', () => {
  const loop = new ChallengeLoop();
  const wrong = ['anne', 'eli', 'maya', 'vibrion'];
  wrong.forEach((id, i) => loop.place(i, id));
  loop.beginExecute();
  loop.completeExecuteStep(); // anne ok
  const outcome = loop.completeExecuteStep(); // eli at 1 fails
  assert.equal(outcome, 'fail');
  assert.equal(loop.phase, 'plan');
  assert.deepEqual(loop.plan, wrong);
});

test('sync miss keeps order locked and exposes retry message', () => {
  const loop = new ChallengeLoop();
  REQUIRED_ORDER.forEach((id, i) => loop.place(i, id));
  loop.beginExecute();
  while (loop.phase === 'execute') loop.completeExecuteStep();
  assert.equal(loop.phase, 'sync');
  const saved = [...loop.plan];
  loop.missSync();
  assert.equal(loop.syncMissMessage, SYNC_MISS);
  assert.deepEqual(loop.plan, saved);
  assert.ok(loop.orderLocked);
});

test('duplicate placement is rejected in plan', () => {
  const loop = new ChallengeLoop();
  assert.ok(loop.place(0, 'anne'));
  assert.ok(loop.place(1, 'maya'));
  assert.equal(characterInPlan(loop.plan, 'anne', 1), true);
  assert.equal(loop.place(2, 'anne'), false);
  assert.equal(loop.swapOrPlace(null, 3, 'maya'), false);
  assert.deepEqual(loop.plan, ['anne', 'maya', null, null]);
});

test('clearing a slot allows that character to be placed again', () => {
  const loop = new ChallengeLoop();
  loop.place(0, 'anne');
  loop.place(1, 'maya');
  assert.ok(loop.clearSlot(0));
  assert.equal(characterInPlan(loop.plan, 'anne'), false);
  assert.ok(loop.place(2, 'anne'));
  assert.equal(loop.plan[2], 'anne');
});

test('roster grey-out follows who is in the tray', () => {
  const plan = ['anne', 'maya', null, null];
  assert.equal(ROSTER_PLACED_CLASS, 'roster-placed');
  assert.equal(portraitPlacedInPlan(plan, 'anne'), true);
  assert.equal(portraitPlacedInPlan(plan, 'maya'), true);
  assert.equal(portraitPlacedInPlan(plan, 'eli'), false);
  assert.equal(portraitPlacedInPlan(plan, 'anne', 'execute'), false);
});
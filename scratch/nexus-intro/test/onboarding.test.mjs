import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  ChallengeGuide,
  HintState,
  GUIDE_COPY,
  GUIDE_STORAGE_KEY,
  SLOT_NEED_LABELS,
  SLOT_NEED_WHY,
  HINT_T2,
  firstTrayIssue,
  hintTier3Text,
  needWhyLineForSlot,
  planGuidanceSlot,
  nextUnsatisfiedLinkIndex,
  shouldPulseConduit,
  trayConnectorPulseLiIndex,
} from '../src/challengeOnboarding.js';
import { ChallengeLoop, REQUIRED_ORDER } from '../src/challengeLoop.js';
import { SYNC_MISS } from '../src/challengeCopy.js';

function memStorage() {
  const map = new Map();
  return {
    getItem: (k) => map.get(k) ?? null,
    setItem: (k, v) => map.set(k, v),
  };
}

test('guide advances only on matching player actions', () => {
  const guide = new ChallengeGuide(memStorage());
  guide.start();
  assert.equal(guide.currentStep(), 'objective');
  assert.equal(guide.advance('lens-tap'), false);
  assert.ok(guide.advance('ack-objective'));
  assert.equal(guide.currentStep(), 'lens');
  assert.ok(guide.advance('lens-tap'));
  assert.ok(guide.advance('slot-fill'));
  assert.equal(guide.currentStep(), 'go');
  assert.ok(guide.advance('go-press'));
  assert.equal(guide.currentStep(), 'sync');
  assert.ok(guide.advance('sync-press'));
  assert.equal(guide.active, false);
});

test('skip marks guide seen and replay starts fresh', () => {
  const store = memStorage();
  const guide = new ChallengeGuide(store);
  guide.start();
  guide.skip();
  assert.equal(store.getItem(GUIDE_STORAGE_KEY), '1');
  assert.equal(guide.active, false);
  guide.start();
  assert.equal(guide.active, false);
  guide.start({ replay: true });
  assert.equal(guide.active, true);
  assert.equal(guide.currentStep(), 'objective');
  assert.equal(guide.copy(), GUIDE_COPY.objective);
  assert.equal(GUIDE_COPY.tray, 'Each slot says what the gate needs. Pick who fits, 1 to 4.');
});

test('slot need labels and guidance slot follow plan', () => {
  assert.equal(SLOT_NEED_LABELS.length, 4);
  assert.equal(SLOT_NEED_LABELS[1], 'Set the pattern');
  const empty = [null, null, null, null];
  assert.equal(planGuidanceSlot(empty, null), 0);
  assert.equal(needWhyLineForSlot(0), SLOT_NEED_WHY[0]);
  const partial = ['anne', null, null, null];
  assert.equal(planGuidanceSlot(partial, null), 1);
  assert.equal(needWhyLineForSlot(1), 'Next, we need someone who can sense a pattern.');
  assert.equal(planGuidanceSlot(partial, 2), 2);
});

test('hint tiers use need line for T1/T2 and first-wrong-slot T3', () => {
  const hints = new HintState();
  const wrong = ['anne', 'eli', 'maya', 'vibrion'];
  assert.equal(hints.bump(wrong), SLOT_NEED_WHY[1]);
  assert.equal(hints.bump(wrong), HINT_T2);
  assert.equal(hints.bump(wrong), 'Slot 2 should be Maya.');
  const empty = ['anne', null, null, null];
  assert.equal(hintTier3Text(empty), 'Slot 2 should be Maya.');
  const issue = firstTrayIssue(['maya', 'anne', 'eli', 'vibrion']);
  assert.equal(issue.slot, 0);
});

test('conduit pulse only after 2nd execute fail and targets next link', () => {
  const plan = ['anne', 'eli', 'maya', 'vibrion'];
  assert.equal(shouldPulseConduit(1, plan), null);
  assert.equal(shouldPulseConduit(2, plan), 1);
  assert.equal(trayConnectorPulseLiIndex(2, plan), 2);
  assert.equal(nextUnsatisfiedLinkIndex(['maya', null, null, null]), 0);
  assert.equal(trayConnectorPulseLiIndex(2, ['maya', null, null, null]), 1);
});

test('execute fail count increments; sync miss keeps valid plan', () => {
  const loop = new ChallengeLoop();
  REQUIRED_ORDER.forEach((id, i) => loop.place(i, id));
  loop.beginExecute();
  while (loop.phase === 'execute') loop.completeExecuteStep();
  const saved = [...loop.plan];
  loop.missSync();
  assert.equal(loop.syncMissMessage, SYNC_MISS);
  assert.deepEqual(loop.plan, saved);

  const bad = new ChallengeLoop();
  ['anne', 'eli', 'maya', 'vibrion'].forEach((id, i) => bad.place(i, id));
  bad.beginExecute();
  bad.completeExecuteStep();
  bad.completeExecuteStep();
  assert.equal(bad.view().executeFailCount, 1);
  bad.beginExecute();
  bad.completeExecuteStep();
  bad.completeExecuteStep();
  assert.equal(bad.view().executeFailCount, 2);
});
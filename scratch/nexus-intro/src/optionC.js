import { ChallengeLoop, REQUIRED_ORDER } from './challengeLoop.js';
import { OBJECTIVE, CHARACTER_VERBS, EXECUTE_CAPTIONS } from './challengeCopy.js';
import { feedbackAriaLabel, scoreSlots } from './challengeSlotScore.js';
import {
  ChallengeGuide,
  HintState,
  SLOT_NEED_LABELS,
  needWhyLineForSlot,
  planGuidanceSlot,
  shouldPulseConduit,
  trayConnectorPulseLiIndex,
} from './challengeOnboarding.js';
import { CoachmarkUI } from './coachmarkUI.js';

const STEP_MS = 1400;
const SYNC_CYCLE_MS = 2800;
const SYNC_WINDOW_CENTER = 0.72;
const SYNC_WINDOW_HALF = 0.08;

const STATION_PROP = {
  anne: 'corridor',
  maya: 'gate',
  eli: 'levers',
  vibrion: 'panel',
};

/**
 * Option C — Sequence Tray + Live Sync Climax (default at /play/ unless ?classic=1).
 */
export function isOptionC() {
  return !new URLSearchParams(window.location.search).has('classic');
}

export const ROSTER_PLACED_CLASS = 'roster-placed';

/** Mirrors roster grey-out in `render()` (for tests). */
export function portraitPlacedInPlan(plan, charId, phase = 'plan') {
  return phase === 'plan' && plan.includes(charId);
}

export function createOptionC(deps) {
  const {
    game,
    chamber,
    audio,
    subtitles,
    appEl,
    plannerEl,
    slotsEl,
    syncBtn,
    endingEl,
    replayBtn,
    teamEl,
    objectiveWrapEl,
    objectiveEl,
    verbEl,
    syncClimaxEl,
    captionEl,
    coachmarkLayerEl,
    coachmarkBubbleEl,
    coachmarkTextEl,
    coachmarkSkipBtn,
    hintRowEl,
    hintBtn,
    hintTextEl,
    planGuidanceEl,
    subtitleEl,
    guideReplayBtn,
    portraits,
    names,
    drag,
    storage,
  } = deps;

  const loop = new ChallengeLoop();
  const guide = new ChallengeGuide(storage ?? (typeof localStorage !== 'undefined' ? localStorage : null));
  const hints = new HintState();
  const coachmark = new CoachmarkUI({
    layer: coachmarkLayerEl,
    bubble: coachmarkBubbleEl,
    textEl: coachmarkTextEl,
    skipBtn: coachmarkSkipBtn,
  });
  coachmark.onSkip(() => {
    coachmark.hide();
    guide.skip();
    render();
  });
  guideReplayBtn?.addEventListener('click', () => {
    hints.reset();
    guide.start({ replay: true });
    render();
  });
  hintBtn?.addEventListener('click', () => {
    const text = hints.bump(loop.plan);
    if (hintTextEl) hintTextEl.textContent = text;
    render();
  });
  objectiveWrapEl?.addEventListener('click', () => {
    if (guide.advance('ack-objective')) render();
  });
  window.addEventListener('resize', () => coachmark.position());
  let playing = false;
  let gateStep = 0;
  let slotResults = [];
  /** @type {(null|'correct'|'misplaced'|'absent')[]} */
  let slotFeedback = Array(4).fill(null);
  let syncAnimStart = 0;
  let syncRaf = 0;
  /** @type {number | null} */
  let focusSlot = null;

  syncBtn.addEventListener('click', () => {
    const cv = loop.view();
    if (cv.phase === 'plan') onGoTap();
    else if (cv.phase === 'sync') onSyncTap();
  });

  function primeInkForGate() {
    game.ink.set('at', 'gate');
    game.ink.set('gate_clear', loop.phase === 'pass');
    const done =
      loop.phase === 'sync' || loop.phase === 'pass'
        ? 4
        : loop.phase === 'execute'
          ? loop.executeStep
          : 0;
    game.ink.set('corridor_clear', done > 0);
    game.ink.set('levers_marked', done > 1);
    game.ink.set('levers_clear', done > 2);
    game.ink.set('panel_live', done >= 3);
    game.ink.set('panel_clear', done > 3);
  }

  function challengeFlags() {
    const done =
      loop.phase === 'sync' || loop.phase === 'pass'
        ? 4
        : loop.phase === 'execute'
          ? loop.executeStep
          : 0;
    return {
      corridorClear: done > 0,
      leversMarked: done > 1,
      leversClear: done > 2,
      panelClear: done > 3,
      panelLive: done >= 3,
      gateClear: loop.phase === 'pass',
    };
  }

  function syncChamberPresentation() {
    const cv = loop.view();
    const pulseLink = shouldPulseConduit(cv.executeFailCount, cv.plan);
    chamber.setChallengeMode(true, {
      conduits: cv.phase === 'plan' || cv.phase === 'execute' || cv.phase === 'sync',
      step:
        cv.phase === 'execute'
          ? Math.max(0, cv.executeStep - 1)
          : cv.phase === 'sync' || cv.phase === 'pass'
            ? 3
            : null,
      passivePulseLink: pulseLink,
    });
  }

  function guideAnchor(step) {
    if (step === 'objective') return objectiveWrapEl;
    if (step === 'lens') return teamEl.querySelector('.portrait.active') ?? teamEl.querySelector('.portrait');
    if (step === 'tray') return slotsEl;
    if (step === 'go') return syncBtn;
    if (step === 'sync') return syncClimaxEl?.hidden ? syncBtn : syncClimaxEl;
    return null;
  }

  function updateCoachmark() {
    const step = guide.currentStep();
    if (!step) {
      coachmark.hide();
      return;
    }
    if (step === 'sync' && loop.phase !== 'sync') {
      coachmark.hide();
      return;
    }
    if (step === 'go' && loop.phase !== 'plan') {
      coachmark.hide();
      return;
    }
    const avoid = ['#hint-row', '#plan-guidance', '#hint-btn', '#hint-text'];
    coachmark.show(guide.copy(), guideAnchor(step), {
      forceAbove: step === 'tray',
      avoidSelectors: step === 'tray' || step === 'go' ? avoid : [],
    });
  }

  function showCaption(text) {
    if (!captionEl) return;
    captionEl.textContent = text || '';
    captionEl.hidden = !text;
  }

  function showDiagnostic(tell) {
    subtitles.say([{ text: tell, speaker: null, id: 'challenge-fail', fx: [] }]);
    showCaption('');
  }

  function failVisual(fail) {
    const prop = STATION_PROP[fail.who] ?? 'gate';
    chamber.challengeFailAt(fail.step);
    chamber.feedback({ type: 'fail', prop, charId: fail.who });
    audio.fail();
    gateStep = fail.step;
  }

  function applyWordleFeedback() {
    const scores = scoreSlots(loop.plan, REQUIRED_ORDER);
    slotFeedback = scores.map((s, i) => (loop.plan[i] ? s : null));
    slotResults = Array(4).fill(null);
  }

  async function runExecute() {
    if (!loop.beginExecute()) return;
    playing = true;
    gateStep = 0;
    slotResults = Array(4).fill(null);
    slotFeedback = Array(4).fill(null);
    chamber.challengePawns.resetAll();
    render();

    while (loop.phase === 'execute') {
      const i = loop.executeStep;
      const who = loop.plan[i];
      showCaption(EXECUTE_CAPTIONS[who]);
      await chamber.challengePawns.glideTo(who, STEP_MS * 0.85);
      chamber.feedback({ type: 'clear', prop: STATION_PROP[who], charId: who });
      audio.clear(who);
      slotResults[i] = 'ok';
      gateStep = i + 1;
      render();
      await wait(STEP_MS * 0.25);

      const outcome = loop.completeExecuteStep();
      primeInkForGate();
      if (outcome === 'fail') {
        const fail = loop.lastFail;
        failVisual(fail);
        showDiagnostic(fail.tell);
        playing = false;
        gateStep = 0;
        hints.reset();
        applyWordleFeedback();
        render();
        return;
      }
      if (outcome === 'sync') {
        playing = false;
        showCaption('');
        applyWordleFeedback();
        render();
        startSyncClimax();
        return;
      }
      await wait(STEP_MS * 0.2);
      render();
    }
    playing = false;
    render();
  }

  function syncPhaseProgress() {
    if (!syncAnimStart) return 0;
    return ((performance.now() - syncAnimStart) % SYNC_CYCLE_MS) / SYNC_CYCLE_MS;
  }

  function inSyncWindow() {
    const p = syncPhaseProgress();
    return Math.abs(p - SYNC_WINDOW_CENTER) <= SYNC_WINDOW_HALF;
  }

  function updateSyncVisuals() {
    if (!syncClimaxEl || loop.phase !== 'sync') return;
    const p = syncPhaseProgress();
    const converge = 1 - Math.min(1, Math.abs(p - SYNC_WINDOW_CENTER) / 0.5);
    syncClimaxEl.style.setProperty('--sync-converge', String(converge));
    syncClimaxEl.style.setProperty('--sync-phase', String(p));
    syncClimaxEl.classList.toggle('sync-window-open', inSyncWindow());
  }

  function startSyncClimax() {
    syncClimaxEl.hidden = false;
    syncAnimStart = performance.now();
    loop.openSyncWindow();
    chamber.feedback({ type: 'sync' });
    cancelAnimationFrame(syncRaf);
    const tick = () => {
      updateSyncVisuals();
      if (loop.phase === 'sync') syncRaf = requestAnimationFrame(tick);
    };
    syncRaf = requestAnimationFrame(tick);
    render();
  }

  function stopSyncClimax() {
    syncClimaxEl.hidden = true;
    cancelAnimationFrame(syncRaf);
    syncAnimStart = 0;
  }

  function onSyncTap() {
    if (loop.phase !== 'sync') return;
    if (inSyncWindow()) {
      loop.confirmSync();
      guide.advance('sync-press');
      stopSyncClimax();
      chamber.feedback({ type: 'sync' });
      audio.sync();
      game.ink.set('gate_clear', true);
      render();
      return;
    }
    loop.missSync();
    showDiagnostic(loop.syncMissMessage);
    syncAnimStart = performance.now();
    render();
  }

  function onGoTap() {
    if (loop.phase !== 'plan' || !loop.canGo() || playing) return;
    guide.advance('go-press');
    runExecute();
  }

  function placeInSlot(slot, id) {
    if (playing || loop.phase !== 'plan' || loop.orderLocked) return;
    const wasEmpty = !loop.plan[slot];
    if (!loop.place(slot, id)) return;
    game.plan[slot] = id;
    slotResults = [];
    slotFeedback[slot] = null;
    if (wasEmpty) guide.advance('slot-fill');
    audio.hover();
    render();
  }

  function clearSlot(slot) {
    if (playing || loop.phase !== 'plan' || loop.orderLocked) return;
    loop.clearSlot(slot);
    game.plan[slot] = null;
    slotResults = [];
    slotFeedback[slot] = null;
    hints.reset();
    render();
  }

  function clearSlotFeedback(indices) {
    for (const i of indices) {
      if (typeof i === 'number' && i >= 0 && i < slotFeedback.length) slotFeedback[i] = null;
    }
  }

  function selectLens(id) {
    if ((playing && loop.phase === 'execute') || loop.phase === 'pass') return;
    guide.advance('lens-tap');
    if (id !== game.lens) {
      game.ink.set('lens', id);
      audio.switchLens(id);
    }
    render();
  }

  function renderSlots() {
    const cv = loop.view();
    const pulseLi = trayConnectorPulseLiIndex(cv.executeFailCount, cv.plan);
    const guidanceSlot = cv.phase === 'plan' ? planGuidanceSlot(cv.plan, focusSlot) : null;
    slotsEl.innerHTML = '';
    cv.plan.forEach((id, i) => {
      const li = document.createElement('li');
      if (pulseLi === i) li.classList.add('tray-link-pulse');
      if (guidanceSlot === i) li.classList.add('guidance-active');
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'slot';
      btn.dataset.slot = String(i);
      if (id) {
        btn.dataset.id = id;
        btn.innerHTML = `<img src="${portraits[id]}" alt="" draggable="false" />`;
      }
      const r = slotResults[i];
      if (r) btn.dataset.result = r;
      const fb = slotFeedback[i];
      if (fb) {
        btn.dataset.feedback = fb;
        const icon = document.createElement('span');
        icon.className = 'slot-feedback-icon';
        icon.setAttribute('aria-hidden', 'true');
        if (fb === 'correct') icon.textContent = '✓';
        else if (fb === 'misplaced') icon.textContent = '⇄';
        else icon.textContent = '×';
        btn.appendChild(icon);
      }
      let label = `Step ${i + 1}: ${id ? names[id] : 'empty'}`;
      if (fb) label += `, ${feedbackAriaLabel(fb)}`;
      btn.setAttribute('aria-label', label);
      btn.disabled = playing || loop.orderLocked;
      btn.addEventListener('click', () => {
        if (drag?.suppressClick) return;
        focusSlot = i;
        if (loop.plan[i]) clearSlot(i);
        else placeInSlot(i, game.lens);
      });
      const num = document.createElement('span');
      num.className = 'slot-num';
      num.textContent = String(i + 1);
      const need = document.createElement('span');
      need.className = 'slot-need-label';
      need.textContent = SLOT_NEED_LABELS[i] ?? '';
      li.appendChild(num);
      li.appendChild(btn);
      li.appendChild(need);
      slotsEl.appendChild(li);
    });
  }

  function render() {
    primeInkForGate();
    const cv = loop.view();
    appEl.dataset.challengePhase = cv.phase;
    objectiveWrapEl.hidden = false;
    objectiveEl.textContent = OBJECTIVE;
    verbEl.hidden = false;
    verbEl.textContent = CHARACTER_VERBS[game.lens] ?? '';
    plannerEl.hidden = cv.phase === 'pass';
    if (!plannerEl.hidden) renderSlots();
    syncBtn.textContent = cv.phase === 'sync' ? 'Sync' : 'Go';
    syncBtn.disabled = cv.phase === 'plan' ? !cv.planReady || playing : cv.phase !== 'sync';
    endingEl.hidden = cv.phase !== 'pass';

    teamEl.querySelectorAll('.portrait').forEach((b) => {
      const id = b.dataset.id;
      const on = id === game.lens;
      const placed = cv.phase === 'plan' && cv.plan.includes(id);
      b.classList.toggle('active', on);
      b.classList.toggle(ROSTER_PLACED_CLASS, placed);
      b.setAttribute('aria-checked', on ? 'true' : 'false');
      b.setAttribute('aria-disabled', placed ? 'true' : 'false');
      b.disabled = cv.phase === 'pass';
    });

    appEl.dataset.lens = game.lens;
    appEl.dataset.at = 'gate';
    appEl.classList.toggle('playing', playing);

    syncChamberPresentation();
    const view = {
      lens: game.lens,
      at: 'gate',
      ended: cv.phase === 'pass',
      flags: challengeFlags(),
      enterable: {},
      canAct: false,
      plan: [...cv.plan],
      planReady: cv.planReady,
    };
    chamber.sync(view, { gateStep, playing });
    chamber.setBindings([]);
    audio.setTension?.(cv.phase === 'pass' ? 1 : cv.phase === 'sync' ? 0.85 : gateStep / 4);
    updateSyncVisuals();
    if (guideReplayBtn) guideReplayBtn.hidden = false;
    if (hintRowEl) hintRowEl.hidden = cv.phase === 'pass';
    if (hintTextEl) hintTextEl.textContent = hints.tier > 0 ? hints.peek(cv.plan) : '';
    const guideSlot = cv.phase === 'plan' ? planGuidanceSlot(cv.plan, focusSlot) : null;
    if (planGuidanceEl) {
      const showGuide = guideSlot != null && cv.phase === 'plan' && !playing;
      planGuidanceEl.hidden = !showGuide;
      planGuidanceEl.textContent = showGuide ? needWhyLineForSlot(guideSlot) : '';
    }
    if (subtitleEl) {
      subtitleEl.hidden = subtitles.current?.id !== 'challenge-fail';
    }
    appEl.classList.toggle('guide-active', Boolean(guide.currentStep()));
    updateCoachmark();
  }

  function mount() {
    game.restart();
    loop.replay();
    hints.reset();
    plannerEl.hidden = false;
    chamber.setChallengeMode(true, { conduits: true });
    subtitles.clear();
    guide.start();
    render();
  }

  replayBtn.addEventListener('click', () => {
    loop.replay();
    game.restart();
    slotResults = [];
    slotFeedback = Array(4).fill(null);
    gateStep = 0;
    stopSyncClimax();
    chamber.challengePawns.resetAll();
    mount();
  });

  return {
    mount,
    render,
    loop,
    guide,
    hints,
    coachmark,
    selectLens,
    placeInSlot,
    clearSlot,
    clearSlotFeedback,
    playing: () => playing,
  };
}

function wait(ms) {
  return new Promise((r) => setTimeout(r, ms));
}
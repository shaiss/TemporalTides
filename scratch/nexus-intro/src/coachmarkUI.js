/**
 * Inline coachmark bubble anchored to a DOM element (non-blocking, never covers anchor).
 */
export class CoachmarkUI {
  /**
   * @param {{ layer: HTMLElement, bubble: HTMLElement, textEl: HTMLElement, skipBtn: HTMLButtonElement }} els
   */
  constructor(els) {
    this.els = els;
    this.anchor = null;
    this.skipHandler = null;
    /** @type {{ avoidSelectors?: string[], forceAbove?: boolean }} */
    this.positionOptions = {};
    this.skipBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      this.skipHandler?.();
    });
  }

  get layer() {
    return this.els.layer;
  }

  get skipBtn() {
    return this.els.skipBtn;
  }

  onSkip(fn) {
    this.skipHandler = fn;
  }

  /**
   * @param {string} text
   * @param {HTMLElement | null} anchorEl
   * @param {{ avoidSelectors?: string[], forceAbove?: boolean }} [options]
   */
  show(text, anchorEl, options = {}) {
    if (!anchorEl) {
      this.hide();
      return;
    }
    this.anchor = anchorEl;
    this.positionOptions = options;
    this.els.textEl.textContent = text;
    this.els.layer.hidden = false;
    requestAnimationFrame(() => requestAnimationFrame(() => this.position()));
  }

  hide() {
    this.els.layer.hidden = true;
    this.anchor = null;
    this.positionOptions = {};
  }

  /** @returns {boolean} */
  _rectsOverlap(a, b, gap = 8) {
    return !(
      a.right + gap < b.left ||
      a.left - gap > b.right ||
      a.bottom + gap < b.top ||
      a.top - gap > b.bottom
    );
  }

  _avoidRects() {
    const rects = [];
    for (const sel of this.positionOptions.avoidSelectors ?? []) {
      document.querySelectorAll(sel).forEach((el) => {
        if (el instanceof HTMLElement && el.hidden) return;
        const r = el.getBoundingClientRect();
        if (r.width > 0 && r.height > 0) rects.push(r);
      });
    }
    return rects;
  }

  _placementOk(br, anchorBox, avoid) {
    if (this._rectsOverlap(br, anchorBox)) return false;
    return !avoid.some((a) => this._rectsOverlap(br, a, 10));
  }

  position() {
    if (!this.anchor || this.els.layer.hidden) return;
    const rect = this.anchor.getBoundingClientRect();
    const bubble = this.els.bubble;
    const margin = 10;
    const arrow = 9;
    const edge = 12;
    const avoid = this._avoidRects();

    bubble.style.visibility = 'hidden';
    bubble.style.left = '0px';
    bubble.style.top = '0px';
    bubble.style.transform = 'none';
    const bw = bubble.offsetWidth || 280;
    const bh = bubble.offsetHeight || 72;

    const clampX = (x) => Math.min(window.innerWidth - edge - bw / 2, Math.max(edge + bw / 2, x));
    const cx = clampX(rect.left + rect.width / 2);

    const bubbleRect = (left, top, side) => {
      const t = side === 'above' ? top - bh : top;
      return { left: left - bw / 2, right: left + bw / 2, top: t, bottom: t + bh };
    };

    const anchorBox = {
      left: rect.left,
      right: rect.right,
      top: rect.top,
      bottom: rect.bottom,
    };

    const tryBelow = rect.bottom + margin + arrow;
    const tryAbove = rect.top - margin - arrow;

    const nearTop = rect.top < window.innerHeight * 0.28;
    const nearBottom = rect.bottom > window.innerHeight * 0.72;
    const forceAbove = Boolean(this.positionOptions.forceAbove);

    /** @type {'below'|'above'} */
    let side = forceAbove ? 'above' : nearTop ? 'below' : nearBottom ? 'above' : 'below';

    const trySide = (s) => {
      const top = s === 'below' ? tryBelow : tryAbove;
      const br = bubbleRect(cx, top, s);
      return this._placementOk(br, anchorBox, avoid) ? { side: s, top, left: cx } : null;
    };

    let pick = trySide(side);
    if (!pick) pick = trySide(side === 'below' ? 'above' : 'below');
    if (!pick) {
      let top = side === 'below' ? tryBelow : tryAbove;
      for (let nudge = 0; nudge < 4 && !pick; nudge++) {
        const br = bubbleRect(cx, side === 'below' ? top + nudge * 12 : top - nudge * 12, side);
        if (this._placementOk(br, anchorBox, avoid)) {
          pick = { side, top: side === 'below' ? top + nudge * 12 : top - nudge * 12, left: cx };
        }
      }
    }
    if (!pick) {
      pick = { side: 'above', top: Math.max(edge, tryAbove - 24), left: cx };
    }

    const { side: chosen, top, left } = pick;
    bubble.classList.toggle('coachmark-below', chosen === 'below');
    bubble.classList.toggle('coachmark-above', chosen === 'above');
    bubble.style.left = `${left}px`;
    bubble.style.top = `${top}px`;
    bubble.style.transform = chosen === 'below' ? 'translate(-50%, 0)' : 'translate(-50%, -100%)';
    bubble.dataset.anchor = this.anchor.id || this.anchor.className.split(' ')[0] || 'anchor';
    bubble.style.visibility = 'visible';
  }
}
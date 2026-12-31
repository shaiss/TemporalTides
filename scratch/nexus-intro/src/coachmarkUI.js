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

  show(text, anchorEl) {
    if (!anchorEl) {
      this.hide();
      return;
    }
    this.anchor = anchorEl;
    this.els.textEl.textContent = text;
    this.els.layer.hidden = false;
    requestAnimationFrame(() => requestAnimationFrame(() => this.position()));
  }

  hide() {
    this.els.layer.hidden = true;
    this.anchor = null;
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

  position() {
    if (!this.anchor || this.els.layer.hidden) return;
    const rect = this.anchor.getBoundingClientRect();
    const bubble = this.els.bubble;
    const margin = 10;
    const arrow = 9;
    const edge = 12;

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

    /** @type {'below'|'above'} */
    let side = nearTop ? 'below' : nearBottom ? 'above' : 'below';
    if (!nearTop && !nearBottom) {
      const belowOk =
        tryBelow + bh <= window.innerHeight - edge &&
        !this._rectsOverlap(bubbleRect(cx, tryBelow, 'below'), anchorBox);
      const aboveOk =
        tryAbove - bh >= edge &&
        !this._rectsOverlap(bubbleRect(cx, tryAbove, 'above'), anchorBox);
      if (belowOk) side = 'below';
      else if (aboveOk) side = 'above';
      else side = tryBelow + bh < window.innerHeight - edge ? 'below' : 'above';
    }

    let top = side === 'below' ? tryBelow : tryAbove;
    let left = cx;
    let br = bubbleRect(left, top, side);
    if (this._rectsOverlap(br, anchorBox)) {
      if (side === 'below') {
        top = rect.bottom + margin + arrow + 8;
      } else {
        top = rect.top - margin - arrow - 8;
      }
      br = bubbleRect(left, top, side);
    }

    bubble.classList.toggle('coachmark-below', side === 'below');
    bubble.classList.toggle('coachmark-above', side === 'above');
    bubble.style.left = `${left}px`;
    bubble.style.top = `${side === 'below' ? top : top}px`;
    bubble.style.transform = side === 'below' ? 'translate(-50%, 0)' : 'translate(-50%, -100%)';
    bubble.dataset.anchor = this.anchor.id || this.anchor.className.split(' ')[0] || 'anchor';
    bubble.style.visibility = 'visible';
  }
}
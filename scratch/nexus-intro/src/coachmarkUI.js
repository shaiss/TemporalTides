/**
 * Inline coachmark bubble anchored to a DOM element (non-blocking).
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
    this.position();
  }

  hide() {
    this.els.layer.hidden = true;
    this.anchor = null;
  }

  position() {
    if (!this.anchor || this.els.layer.hidden) return;
    const rect = this.anchor.getBoundingClientRect();
    const bubble = this.els.bubble;
    bubble.style.left = `${Math.min(window.innerWidth - 16, Math.max(16, rect.left + rect.width / 2))}px`;
    bubble.style.top = `${rect.top}px`;
    bubble.dataset.anchor = this.anchor.id || this.anchor.className.split(' ')[0] || 'anchor';
    const placeAbove = rect.top > window.innerHeight * 0.45;
    bubble.classList.toggle('coachmark-below', !placeAbove);
    bubble.classList.toggle('coachmark-above', placeAbove);
  }
}
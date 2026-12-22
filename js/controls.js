(function (root) {
  'use strict';

  const NS = (root.DataDetective = root.DataDetective || {});

  class Controls {
    constructor(handlers = {}) {
      this.keys = new Set();
      this.touchDirs = { up: false, down: false, left: false, right: false };
      this.touchSprint = false;
      this.handlers = handlers;
      this.isTouchDevice = false;

      this._onKeyDown = this._onKeyDown.bind(this);
      this._onKeyUp = this._onKeyUp.bind(this);
      this._onBlur = this.clearKeys.bind(this);
    }

    attach() {
      if (typeof window === 'undefined') return;
      window.addEventListener('keydown', this._onKeyDown);
      window.addEventListener('keyup', this._onKeyUp);
      window.addEventListener('blur', this._onBlur);

      this.isTouchDevice =
        'ontouchstart' in window ||
        (navigator && navigator.maxTouchPoints > 0) ||
        window.innerWidth <= 860;

      const dpadButtons = document.querySelectorAll('.dpad-btn');
      dpadButtons.forEach((btn) => {
        const dir = btn.getAttribute('data-dir');
        const press = (e) => {
          e.preventDefault();
          this.isTouchDevice = true;
          this.touchDirs[dir] = true;
          btn.classList.add('active');
        };
        const release = (e) => {
          e.preventDefault();
          this.touchDirs[dir] = false;
          btn.classList.remove('active');
        };
        btn.addEventListener('pointerdown', press);
        btn.addEventListener('pointerup', release);
        btn.addEventListener('pointercancel', release);
        btn.addEventListener('pointerleave', release);
      });

      const inspectBtn = document.getElementById('btn-mobile-interact');
      if (inspectBtn) {
        inspectBtn.addEventListener('pointerdown', (e) => {
          e.preventDefault();
          this.isTouchDevice = true;
          if (this.handlers.onInteract) this.handlers.onInteract();
        });
      }

      const sprintBtn = document.getElementById('btn-mobile-sprint');
      if (sprintBtn) {
        const startSprint = (e) => {
          e.preventDefault();
          this.isTouchDevice = true;
          this.touchSprint = true;
          sprintBtn.classList.add('active');
        };
        const endSprint = (e) => {
          e.preventDefault();
          this.touchSprint = false;
          sprintBtn.classList.remove('active');
        };
        sprintBtn.addEventListener('pointerdown', startSprint);
        sprintBtn.addEventListener('pointerup', endSprint);
        sprintBtn.addEventListener('pointercancel', endSprint);
        sprintBtn.addEventListener('pointerleave', endSprint);
      }
    }

    detach() {
      if (typeof window === 'undefined') return;
      window.removeEventListener('keydown', this._onKeyDown);
      window.removeEventListener('keyup', this._onKeyUp);
      window.removeEventListener('blur', this._onBlur);
    }

    clearKeys() {
      this.keys.clear();
      this.touchDirs.up = false;
      this.touchDirs.down = false;
      this.touchDirs.left = false;
      this.touchDirs.right = false;
      this.touchSprint = false;
      if (typeof document !== 'undefined') {
        document.querySelectorAll('.dpad-btn.active, #btn-mobile-sprint.active').forEach((b) =>
          b.classList.remove('active')
        );
      }
    }

    _onKeyDown(e) {
      const code = e.code;
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(code)) {
        e.preventDefault();
      }

      if (code === 'Escape' || code === 'KeyP') {
        if (!e.repeat && this.handlers.onEscape) {
          this.handlers.onEscape();
        }
        return;
      }

      if (code === 'KeyE' || code === 'Space') {
        if (!e.repeat && this.handlers.onInteract) {
          this.handlers.onInteract();
        }
        return;
      }

      if (code === 'KeyH') {
        if (!e.repeat && this.handlers.onHint) {
          this.handlers.onHint();
        }
        return;
      }

      if (code === 'KeyJ') {
        if (!e.repeat && this.handlers.onJournal) {
          this.handlers.onJournal();
        }
        return;
      }

      if (code === 'KeyM') {
        if (!e.repeat && this.handlers.onToggleMinimap) {
          this.handlers.onToggleMinimap();
        }
        return;
      }

      if (['Digit1', 'Digit2', 'Digit3', 'Digit4'].includes(code)) {
        if (!e.repeat && this.handlers.onChartOptionIndex) {
          this.handlers.onChartOptionIndex(Number(code.replace('Digit', '')) - 1);
        }
      }

      this.keys.add(code);
    }

    _onKeyUp(e) {
      this.keys.delete(e.code);
    }

    isSprinting() {
      return this.keys.has('ShiftLeft') || this.keys.has('ShiftRight') || this.touchSprint;
    }

    getMovementVector() {
      let vx = 0;
      let vy = 0;

      if (this.keys.has('ArrowLeft') || this.keys.has('KeyA') || this.touchDirs.left) vx -= 1;
      if (this.keys.has('ArrowRight') || this.keys.has('KeyD') || this.touchDirs.right) vx += 1;
      if (this.keys.has('ArrowUp') || this.keys.has('KeyW') || this.touchDirs.up) vy -= 1;
      if (this.keys.has('ArrowDown') || this.keys.has('KeyS') || this.touchDirs.down) vy += 1;

      if (vx !== 0 && vy !== 0) {
        const inv = 1 / Math.SQRT2;
        vx *= inv;
        vy *= inv;
      }

      return { vx, vy };
    }
  }

  NS.Controls = Controls;

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = { Controls };
  }
})(typeof window !== 'undefined' ? window : globalThis);

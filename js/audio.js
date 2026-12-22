(function (root) {
  'use strict';

  const NS = (root.DataDetective = root.DataDetective || {});

  class SoundManager {
    constructor() {
      this.enabled = true;
      this.ctx = null;
      this.musicTimer = null;
      this.musicPlaying = false;
      this.musicStep = 0;
      this.lastStepTime = 0;
    }

    init() {
      if (typeof window === 'undefined') return;
      if (!this.ctx) {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (AudioCtx) {
          this.ctx = new AudioCtx();
        }
      }
      if (this.ctx && this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
    }

    setEnabled(val) {
      this.enabled = Boolean(val);
      if (!this.enabled) {
        this.stopMusic();
      }
    }

    toggle() {
      this.setEnabled(!this.enabled);
      return this.enabled;
    }

    _tone(freq, duration, type = 'sine', volume = 0.12, delay = 0) {
      if (!this.enabled) return;
      this.init();
      if (!this.ctx) return;

      try {
        const now = this.ctx.currentTime + delay;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = type;
        osc.frequency.setValueAtTime(freq, now);

        gain.gain.setValueAtTime(0.0001, now);
        gain.gain.exponentialRampToValueAtTime(Math.max(0.001, volume), now + 0.015);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

        osc.connect(gain);
        gain.connect(this.ctx.destination);
        osc.start(now);
        osc.stop(now + duration + 0.02);
      } catch (_) {
        // Ignore audio context edge errors
      }
    }

    playStep() {
      const now = performance.now();
      if (now - this.lastStepTime < 240) return;
      this.lastStepTime = now;
      this._tone(135, 0.055, 'triangle', 0.045);
    }

    playInteract() {
      this._tone(520, 0.08, 'sine', 0.1);
      this._tone(680, 0.09, 'sine', 0.08, 0.05);
    }

    playClue() {
      this._tone(587.33, 0.11, 'triangle', 0.12, 0);
      this._tone(783.99, 0.12, 'triangle', 0.12, 0.08);
      this._tone(1046.5, 0.22, 'sine', 0.13, 0.16);
    }

    playCorrect() {
      this._tone(523.25, 0.11, 'triangle', 0.13, 0);
      this._tone(659.25, 0.11, 'triangle', 0.13, 0.09);
      this._tone(783.99, 0.2, 'sine', 0.14, 0.18);
    }

    playWrong() {
      this._tone(240, 0.14, 'sawtooth', 0.08, 0);
      this._tone(185, 0.22, 'sawtooth', 0.08, 0.12);
    }

    playHit() {
      this._tone(160, 0.16, 'sawtooth', 0.12, 0);
      this._tone(110, 0.18, 'square', 0.09, 0.06);
    }

    playPickup() {
      this._tone(660, 0.08, 'sine', 0.11, 0);
      this._tone(880, 0.1, 'triangle', 0.11, 0.06);
      this._tone(1174.66, 0.14, 'sine', 0.1, 0.12);
    }

    playHint() {
      this._tone(440, 0.09, 'sine', 0.09, 0);
      this._tone(554.37, 0.12, 'sine', 0.09, 0.07);
    }

    playAchievement() {
      const notes = [587.33, 739.99, 880, 1174.66];
      notes.forEach((n, idx) => {
        this._tone(n, 0.16, 'triangle', 0.12, idx * 0.07);
      });
    }

    playLevelComplete() {
      const notes = [523.25, 659.25, 783.99, 1046.5];
      notes.forEach((n, idx) => {
        this._tone(n, 0.22, 'triangle', 0.14, idx * 0.11);
      });
    }

    playGameOver() {
      const notes = [392.0, 349.23, 311.13, 261.63];
      notes.forEach((n, idx) => {
        this._tone(n, 0.25, 'triangle', 0.12, idx * 0.15);
      });
    }

    playVictory() {
      const notes = [523.25, 659.25, 783.99, 1046.5, 987.77, 1046.5, 1318.51];
      notes.forEach((n, idx) => {
        this._tone(n, 0.25, 'triangle', 0.14, idx * 0.12);
      });
    }

    startMusic() {
      if (!this.enabled || this.musicPlaying || typeof window === 'undefined') return;
      this.init();
      this.musicPlaying = true;
      // Subtle mystery-detective bassline pattern
      const bassPattern = [146.83, 0, 174.61, 196.0, 220.0, 0, 196.0, 174.61];
      this.musicTimer = window.setInterval(() => {
        if (!this.enabled || !this.musicPlaying) return;
        const freq = bassPattern[this.musicStep % bassPattern.length];
        if (freq > 0) {
          this._tone(freq, 0.22, 'sine', 0.032);
        }
        this.musicStep += 1;
      }, 420);
    }

    stopMusic() {
      this.musicPlaying = false;
      if (this.musicTimer && typeof window !== 'undefined') {
        window.clearInterval(this.musicTimer);
        this.musicTimer = null;
      }
    }
  }

  NS.SoundManager = SoundManager;

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = { SoundManager };
  }
})(typeof window !== 'undefined' ? window : globalThis);

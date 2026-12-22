(function (root) {
  'use strict';

  const NS = (root.DataDetective = root.DataDetective || {});

  function formatTime(seconds) {
    const clamped = Math.max(0, Math.ceil(seconds));
    const mins = Math.floor(clamped / 60);
    const secs = clamped % 60;
    return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }

  class HUD {
    constructor() {
      this.elHud = document.getElementById('hud');
      this.elLevel = document.getElementById('hud-level-text');
      this.elObjective = document.getElementById('hud-objective-text');
      this.elClues = document.getElementById('hud-clues-text');
      this.elHealthText = document.getElementById('hud-health-text');
      this.elHealthFill = document.getElementById('hud-health-fill');
      this.elStaminaFill = document.getElementById('hud-stamina-fill');
      this.elTimer = document.getElementById('hud-timer-text');
      this.elScore = document.getElementById('hud-score-text');
      this.elToast = document.getElementById('toast-banner');
      this.elAchToast = document.getElementById('achievement-toast');
      this.elSoundBtn = document.getElementById('btn-hud-sound');
      this.elMenuSoundBtn = document.getElementById('btn-menu-sound');
      this.elMobileControls = document.getElementById('mobile-controls');
      this.toastTimer = null;
      this.achTimer = null;
    }

    setVisible(visible) {
      if (!this.elHud) return;
      this.elHud.classList.toggle('hidden', !visible);
    }

    setMobileControlsVisible(visible) {
      if (!this.elMobileControls) return;
      this.elMobileControls.classList.toggle('hidden', !visible);
    }

    update({
      levelId,
      levelTitle,
      objective,
      cluesCollected,
      cluesTotal,
      health,
      maxHealth,
      stamina = 100,
      maxStamina = 100,
      timeRemaining,
      score,
    }) {
      if (this.elLevel) this.elLevel.textContent = `L${levelId}: ${levelTitle}`;
      if (this.elObjective) this.elObjective.textContent = objective;
      if (this.elClues) this.elClues.textContent = `${cluesCollected} / ${cluesTotal}`;

      const pct = Math.max(0, Math.min(100, (health / maxHealth) * 100));
      if (this.elHealthText) this.elHealthText.textContent = String(health);
      if (this.elHealthFill) {
        this.elHealthFill.style.width = `${pct}%`;
        this.elHealthFill.classList.toggle('low', pct <= 35);
      }

      const stamPct = Math.max(0, Math.min(100, (stamina / maxStamina) * 100));
      if (this.elStaminaFill) {
        this.elStaminaFill.style.width = `${stamPct}%`;
      }

      if (this.elTimer) {
        this.elTimer.textContent = formatTime(timeRemaining);
        this.elTimer.classList.toggle('timer-warning', timeRemaining <= 20);
      }

      if (this.elScore) this.elScore.textContent = String(score);
    }

    updateSoundButtons(enabled) {
      if (this.elSoundBtn) {
        this.elSoundBtn.innerHTML = enabled ? '&#128266;' : '&#128263;';
        this.elSoundBtn.title = enabled ? 'Sound: ON (click to mute)' : 'Sound: OFF (click to unmute)';
      }
      if (this.elMenuSoundBtn) {
        this.elMenuSoundBtn.textContent = enabled ? 'Sound: ON' : 'Sound: OFF';
      }
    }

    showToast(message, variant = 'info', durationMs = 2600) {
      if (!this.elToast) return;
      this.elToast.textContent = message;
      this.elToast.className = `toast-banner toast-${variant}`;
      this.elToast.classList.remove('hidden');

      if (this.toastTimer) {
        window.clearTimeout(this.toastTimer);
      }
      this.toastTimer = window.setTimeout(() => {
        if (this.elToast) this.elToast.classList.add('hidden');
      }, durationMs);
    }

    showAchievementToast(badge) {
      if (!this.elAchToast || !badge) return;
      this.elAchToast.innerHTML = `<span class="ach-icon">${badge.icon}</span><div><small>BADGE UNLOCKED</small><strong>${badge.title}</strong></div>`;
      this.elAchToast.classList.remove('hidden');
      if (this.achTimer) {
        window.clearTimeout(this.achTimer);
      }
      this.achTimer = window.setTimeout(() => {
        if (this.elAchToast) this.elAchToast.classList.add('hidden');
      }, 3600);
    }
  }

  NS.HUD = HUD;
  NS.formatTime = formatTime;

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = { HUD, formatTime };
  }
})(typeof window !== 'undefined' ? window : globalThis);

(function (root) {
  'use strict';

  const NS = (root.DataDetective = root.DataDetective || {});

  class Player {
    constructor(x = 80, y = 260) {
      this.x = x;
      this.y = y;
      this.w = 30;
      this.h = 34;
      this.speed = 230;
      this.sprintSpeed = 335;
      this.maxHealth = 100;
      this.health = 100;
      this.maxStamina = 100;
      this.stamina = 100;
      this.sprintExhausted = false;
      this.invulnTimer = 0;
      this.shieldTimer = 0;
      this.facing = 'right';
      this.animState = 'idle'; // 'idle' | 'walk' | 'investigate'
      this.animTimer = 0;
      this.investigateTimer = 0;
      this.isSprintingNow = false;
    }

    reset(x, y) {
      this.x = x;
      this.y = y;
      this.health = this.maxHealth;
      this.stamina = this.maxStamina;
      this.sprintExhausted = false;
      this.invulnTimer = 0;
      this.shieldTimer = 0;
      this.facing = 'right';
      this.animState = 'idle';
      this.animTimer = 0;
      this.investigateTimer = 0;
      this.isSprintingNow = false;
    }

    triggerInvestigate() {
      this.investigateTimer = 0.55;
      this.animState = 'investigate';
    }

    heal(amount = 25) {
      const prev = this.health;
      this.health = Math.min(this.maxHealth, this.health + amount);
      return this.health - prev;
    }

    activateShield(duration = 5.5) {
      this.shieldTimer = Math.max(this.shieldTimer, duration);
    }

    takeDamage(amount = 25) {
      if (this.invulnTimer > 0 || this.shieldTimer > 0) return false;
      this.health = Math.max(0, this.health - amount);
      this.invulnTimer = 1.25;
      return true;
    }

    update(dt, controls, obstacles, bounds, soundManager) {
      this.animTimer += dt;
      if (this.invulnTimer > 0) {
        this.invulnTimer = Math.max(0, this.invulnTimer - dt);
      }
      if (this.shieldTimer > 0) {
        this.shieldTimer = Math.max(0, this.shieldTimer - dt);
      }
      if (this.investigateTimer > 0) {
        this.investigateTimer = Math.max(0, this.investigateTimer - dt);
      }

      const { vx, vy } = controls.getMovementVector();
      const moving = vx !== 0 || vy !== 0;

      const wantsSprint = moving && controls.isSprinting && controls.isSprinting() && !this.sprintExhausted;
      if (wantsSprint && this.stamina > 0) {
        this.isSprintingNow = true;
        this.stamina = Math.max(0, this.stamina - 42 * dt);
        if (this.stamina <= 0) {
          this.sprintExhausted = true;
          this.isSprintingNow = false;
        }
      } else {
        this.isSprintingNow = false;
        this.stamina = Math.min(this.maxStamina, this.stamina + 28 * dt);
        if (this.sprintExhausted && this.stamina >= 25) {
          this.sprintExhausted = false;
        }
      }

      if (moving) {
        if (Math.abs(vx) >= Math.abs(vy)) {
          this.facing = vx >= 0 ? 'right' : 'left';
        } else {
          this.facing = vy >= 0 ? 'down' : 'up';
        }
        const activeSpeed = this.isSprintingNow ? this.sprintSpeed : this.speed;
        const dx = vx * activeSpeed * dt;
        const dy = vy * activeSpeed * dt;
        NS.Collision.resolveEntityMovement(this, dx, dy, obstacles, bounds);
        if (this.investigateTimer <= 0) {
          this.animState = 'walk';
        }
        if (soundManager) soundManager.playStep();
      } else if (this.investigateTimer <= 0) {
        this.animState = 'idle';
      }
    }

    draw(ctx) {
      if (this.invulnTimer > 0 && Math.floor(this.invulnTimer * 14) % 2 === 0) {
        ctx.save();
        ctx.globalAlpha = 0.4;
        this._drawDetectiveSprite(ctx);
        ctx.restore();
        return;
      }
      this._drawDetectiveSprite(ctx);
    }

    _drawDetectiveSprite(ctx) {
      const cx = this.x + this.w / 2;
      const cy = this.y + this.h / 2;
      const strideRate = this.isSprintingNow ? 20 : 14;
      const walkCycle = this.animState === 'walk' ? Math.sin(this.animTimer * strideRate) : 0;
      const idleBob = this.animState === 'idle' ? Math.sin(this.animTimer * 3.5) * 1.4 : 0;
      const dirSign = this.facing === 'left' ? -1 : 1;

      ctx.save();
      ctx.translate(cx, cy + idleBob);

      // Shield aura if active
      if (this.shieldTimer > 0) {
        const pulse = 0.5 + 0.5 * Math.sin(this.animTimer * 10);
        ctx.strokeStyle = `rgba(56, 189, 248, ${0.55 + pulse * 0.4})`;
        ctx.fillStyle = 'rgba(56, 189, 248, 0.14)';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(0, -1, 23 + pulse * 2, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }

      // Ground shadow
      ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
      ctx.beginPath();
      ctx.ellipse(0, 17 - idleBob, 13, 5, 0, 0, Math.PI * 2);
      ctx.fill();

      // Animated shoes / legs
      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.roundRect(-8, 10 + walkCycle * 3.5, 6, 7, 2);
      ctx.roundRect(2, 10 - walkCycle * 3.5, 6, 7, 2);
      ctx.fill();

      // Trenchcoat body
      ctx.fillStyle = '#d97706';
      ctx.beginPath();
      ctx.roundRect(-11, -3, 22, 16, 5);
      ctx.fill();

      // Trenchcoat collar & tie
      ctx.fillStyle = '#fef3c7';
      ctx.beginPath();
      ctx.moveTo(-4, -3);
      ctx.lineTo(0, 4);
      ctx.lineTo(4, -3);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = '#1e3a8a';
      ctx.fillRect(-1.5, 1, 3, 9);

      // Head
      ctx.fillStyle = '#fde68a';
      ctx.beginPath();
      ctx.arc(0, -10, 9.5, 0, Math.PI * 2);
      ctx.fill();

      // Eyes
      const eyeOffsetX = this.facing === 'left' ? -2.5 : this.facing === 'right' ? 2.5 : 0;
      const eyeOffsetY = this.facing === 'up' ? -2 : 0;
      ctx.fillStyle = '#0f172a';
      if (this.facing !== 'up') {
        ctx.beginPath();
        ctx.arc(-3 + eyeOffsetX, -10 + eyeOffsetY, 1.4, 0, Math.PI * 2);
        ctx.arc(3 + eyeOffsetX, -10 + eyeOffsetY, 1.4, 0, Math.PI * 2);
        ctx.fill();
      }

      // Detective Fedora Hat
      ctx.fillStyle = '#475569';
      ctx.beginPath();
      ctx.ellipse(0, -16.5, 14, 3.8, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#334155';
      ctx.beginPath();
      ctx.roundRect(-8.5, -24, 17, 8, [5, 5, 1, 1]);
      ctx.fill();

      // Gold hatband
      ctx.fillStyle = '#facc15';
      ctx.fillRect(-8.5, -18.5, 17, 2.2);

      // Magnifying Glass
      const isInspecting = this.animState === 'investigate';
      const magX = isInspecting ? dirSign * 16 : dirSign * 12;
      const magY = isInspecting ? -4 : 3 + walkCycle * 1.5;

      ctx.strokeStyle = '#92400e';
      ctx.lineWidth = 3;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(dirSign * 6, 4);
      ctx.lineTo(magX, magY);
      ctx.stroke();

      ctx.fillStyle = 'rgba(56, 189, 248, 0.35)';
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(magX + dirSign * 3, magY - 3, isInspecting ? 6.5 : 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      if (isInspecting) {
        ctx.strokeStyle = 'rgba(250, 204, 21, 0.7)';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(magX + dirSign * 3, magY - 3, 9 + Math.sin(this.animTimer * 18) * 2, 0, Math.PI * 2);
        ctx.stroke();
      }

      ctx.restore();
    }
  }

  NS.Player = Player;

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = { Player };
  }
})(typeof window !== 'undefined' ? window : globalThis);

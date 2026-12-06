(function (root) {
  'use strict';

  const NS = (root.DataDetective = root.DataDetective || {});

  class Renderer {
    constructor(canvas) {
      this.canvas = canvas;
      this.ctx = canvas.getContext('2d');
      this.particles = [];
      this.floatingTexts = [];
      this.screenFlash = { color: null, alpha: 0 };
      this.time = 0;
    }

    resetEffects() {
      this.particles = [];
      this.floatingTexts = [];
      this.screenFlash = { color: null, alpha: 0 };
    }

    triggerFlash(color, alpha = 0.35) {
      this.screenFlash = { color, alpha };
    }

    spawnBurst(x, y, color = '#facc15', count = 16) {
      for (let i = 0; i < count; i += 1) {
        const angle = (Math.PI * 2 * i) / count + Math.random() * 0.3;
        const speed = 45 + Math.random() * 110;
        this.particles.push({
          x,
          y,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          life: 0.65 + Math.random() * 0.25,
          maxLife: 0.85,
          size: 3 + Math.random() * 3,
          color,
        });
      }
    }

    spawnFloatingText(x, y, text, color = '#facc15') {
      this.floatingTexts.push({
        x,
        y,
        text,
        color,
        life: 1.15,
        maxLife: 1.15,
      });
    }

    updateEffects(dt) {
      this.time += dt;
      if (this.screenFlash.alpha > 0) {
        this.screenFlash.alpha = Math.max(0, this.screenFlash.alpha - dt * 1.1);
      }

      for (let i = this.particles.length - 1; i >= 0; i -= 1) {
        const p = this.particles[i];
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vx *= 0.94;
        p.vy *= 0.94;
        p.life -= dt;
        if (p.life <= 0) this.particles.splice(i, 1);
      }

      for (let i = this.floatingTexts.length - 1; i >= 0; i -= 1) {
        const ft = this.floatingTexts[i];
        ft.y -= 32 * dt;
        ft.life -= dt;
        if (ft.life <= 0) this.floatingTexts.splice(i, 1);
      }
    }

    drawScene(levelState, player, nearestInteractable) {
      const ctx = this.ctx;
      const w = this.canvas.width;
      const h = this.canvas.height;
      const theme = levelState.theme;

      // 1. Floor & Blueprint Grid
      ctx.fillStyle = theme.floor;
      ctx.fillRect(0, 0, w, h);

      ctx.strokeStyle = theme.grid;
      ctx.lineWidth = 1;
      for (let gx = 24; gx < w - 24; gx += 32) {
        ctx.beginPath();
        ctx.moveTo(gx, 24);
        ctx.lineTo(gx, h - 24);
        ctx.stroke();
      }
      for (let gy = 24; gy < h - 24; gy += 32) {
        ctx.beginPath();
        ctx.moveTo(24, gy);
        ctx.lineTo(w - 24, gy);
        ctx.stroke();
      }

      // Room watermark
      ctx.fillStyle = 'rgba(248, 250, 252, 0.05)';
      ctx.font = '900 28px Segoe UI, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(theme.roomLabel, w / 2, h / 2);

      // 2. Perimeter Walls
      ctx.fillStyle = theme.wall;
      ctx.fillRect(0, 0, w, 24);
      ctx.fillRect(0, h - 24, w, 24);
      ctx.fillRect(0, 0, 24, h);
      ctx.fillRect(w - 24, 0, 24, h);

      ctx.strokeStyle = 'rgba(148, 163, 184, 0.35)';
      ctx.lineWidth = 2;
      ctx.strokeRect(24, 24, w - 48, h - 48);

      // 3. Exit Door / Central Terminal / Final Vault
      this._drawExit(ctx, levelState.exit, levelState.finalChallenge, nearestInteractable);

      // 4. Static Obstacles
      levelState.obstacles.forEach((obs) => {
        ctx.fillStyle = 'rgba(0, 0, 0, 0.3)';
        ctx.beginPath();
        ctx.roundRect(obs.x + 3, obs.y + 5, obs.w, obs.h, 7);
        ctx.fill();

        ctx.fillStyle = '#334155';
        ctx.strokeStyle = '#64748b';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.roundRect(obs.x, obs.y, obs.w, obs.h, 7);
        ctx.fill();
        ctx.stroke();

        // Top bevel stripe
        ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
        ctx.fillRect(obs.x + 4, obs.y + 4, Math.max(0, obs.w - 8), 6);

        if (obs.w >= 58) {
          ctx.fillStyle = '#cbd5e1';
          ctx.font = '700 10px Segoe UI, sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(obs.label, obs.x + obs.w / 2, obs.y + obs.h / 2);
        }
      });

      // 5. Chart Stations
      levelState.charts.forEach((chart) => {
        this._drawChartStation(ctx, chart, nearestInteractable && nearestInteractable.id === chart.id);
      });

      // 6. Evidence Items
      levelState.evidence.forEach((ev) => {
        this._drawEvidenceItem(ctx, ev, levelState, nearestInteractable && nearestInteractable.id === ev.id);
      });

      // 7. Moving Hazards
      levelState.hazards.forEach((haz) => {
        this._drawHazard(ctx, haz);
      });

      // 8. Player
      player.draw(ctx);

      // 9. Particles & Floating Popups
      this._drawEffects(ctx);
    }

    _drawChartStation(ctx, chart, isHighlighted) {
      const pulse = 0.5 + 0.5 * Math.sin(this.time * 4.5);
      const locked = !chart.visible;

      ctx.save();

      // Highlight aura
      if (chart.visible && !chart.solved) {
        ctx.strokeStyle = isHighlighted ? '#facc15' : `rgba(56, 189, 248, ${0.4 + pulse * 0.45})`;
        ctx.lineWidth = isHighlighted ? 3.5 : 2.5;
        ctx.beginPath();
        ctx.roundRect(chart.x - 5, chart.y - 5, chart.w + 10, chart.h + 10, 12);
        ctx.stroke();
      }

      // Station body
      ctx.fillStyle = locked ? '#1e293b' : chart.solved ? '#14532d' : '#1e3a8a';
      ctx.strokeStyle = locked ? '#475569' : chart.solved ? '#4ade80' : '#38bdf8';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.roundRect(chart.x, chart.y, chart.w, chart.h, 9);
      ctx.fill();
      ctx.stroke();

      // Mini chart preview icon inside station
      const px = chart.x + 10;
      const py = chart.y + 11;
      const pw = chart.w - 20;
      const ph = chart.h - 22;

      if (locked) {
        ctx.fillStyle = '#94a3b8';
        ctx.font = '800 18px Segoe UI, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('LOCK', chart.x + chart.w / 2, chart.y + chart.h / 2);
      } else if (chart.type === 'pie') {
        ctx.fillStyle = '#38bdf8';
        ctx.beginPath();
        ctx.moveTo(chart.x + chart.w / 2, chart.y + chart.h / 2);
        ctx.arc(chart.x + chart.w / 2, chart.y + chart.h / 2, 13, 0, Math.PI * 1.3);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#facc15';
        ctx.beginPath();
        ctx.moveTo(chart.x + chart.w / 2, chart.y + chart.h / 2);
        ctx.arc(chart.x + chart.w / 2, chart.y + chart.h / 2, 13, Math.PI * 1.3, Math.PI * 2);
        ctx.closePath();
        ctx.fill();
      } else if (chart.type === 'line') {
        ctx.strokeStyle = '#facc15';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.moveTo(px, py + ph);
        ctx.lineTo(px + pw * 0.35, py + ph * 0.55);
        ctx.lineTo(px + pw * 0.65, py + ph * 0.7);
        ctx.lineTo(px + pw, py + 2);
        ctx.stroke();
      } else {
        // Bar icon
        const barColors = ['#38bdf8', '#facc15', '#4ade80'];
        const heights = [0.55, 0.95, 0.72];
        heights.forEach((ratio, idx) => {
          const bw = 7;
          const bh = ph * ratio;
          ctx.fillStyle = barColors[idx];
          ctx.fillRect(px + idx * 11, py + ph - bh, bw, bh);
        });
      }

      // Solved badge
      if (chart.solved) {
        ctx.fillStyle = '#22c55e';
        ctx.beginPath();
        ctx.arc(chart.x + chart.w - 4, chart.y + 4, 9, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#052e16';
        ctx.font = '900 12px Segoe UI, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('✓', chart.x + chart.w - 4, chart.y + 4.5);
      }

      // Station label below
      ctx.fillStyle = locked ? '#64748b' : '#e2e8f0';
      ctx.font = '700 11px Segoe UI, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      ctx.fillText(chart.label, chart.x + chart.w / 2, chart.y + chart.h + 5);

      if (isHighlighted && chart.visible) {
        this._drawPromptBubble(
          ctx,
          chart.x + chart.w / 2,
          chart.y - 16,
          chart.solved ? '[E] Review Chart' : '[E] Inspect Chart'
        );
      }

      ctx.restore();
    }

    _drawEvidenceItem(ctx, ev, levelState, isHighlighted) {
      if (ev.collected) return;

      const pulse = 0.5 + 0.5 * Math.sin(this.time * 5.2);
      const isNextSeq =
        !levelState.requireSequentialEvidence || ev.seqOrder === levelState.nextExpectedSeq;

      ctx.save();
      if (ev.unlocked) {
        // Pulsing yellow glow
        ctx.fillStyle = isNextSeq
          ? `rgba(250, 204, 21, ${0.18 + pulse * 0.2})`
          : 'rgba(148, 163, 184, 0.14)';
        ctx.beginPath();
        ctx.arc(ev.x + ev.w / 2, ev.y + ev.h / 2, 26 + pulse * 4, 0, Math.PI * 2);
        ctx.fill();
      }

      // Evidence crate
      ctx.fillStyle = ev.unlocked ? '#eab308' : '#334155';
      ctx.strokeStyle = ev.unlocked ? '#fef08a' : '#64748b';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.roundRect(ev.x, ev.y, ev.w, ev.h, 8);
      ctx.fill();
      ctx.stroke();

      // Icon inside
      ctx.fillStyle = ev.unlocked ? '#422006' : '#94a3b8';
      ctx.font = '900 13px Segoe UI, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      if (!ev.unlocked) {
        ctx.fillText('LOCK', ev.x + ev.w / 2, ev.y + ev.h / 2);
      } else if (ev.seqOrder) {
        ctx.font = '900 16px Segoe UI, sans-serif';
        ctx.fillText(`#${ev.seqOrder}`, ev.x + ev.w / 2, ev.y + ev.h / 2);
      } else {
        ctx.fillText('CLUE', ev.x + ev.w / 2, ev.y + ev.h / 2);
      }

      // Label
      ctx.fillStyle = ev.unlocked ? '#fef08a' : '#64748b';
      ctx.font = '700 10.5px Segoe UI, sans-serif';
      ctx.textBaseline = 'top';
      ctx.fillText(ev.label, ev.x + ev.w / 2, ev.y + ev.h + 5);

      if (isHighlighted && ev.unlocked) {
        this._drawPromptBubble(ctx, ev.x + ev.w / 2, ev.y - 16, '[E] Collect Clue');
      }
      ctx.restore();
    }

    _drawHazard(ctx, haz) {
      ctx.save();
      // Faint patrol path guide
      ctx.strokeStyle = 'rgba(239, 68, 68, 0.2)';
      ctx.setLineDash([6, 6]);
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(haz.startX, haz.startY);
      ctx.lineTo(haz.endX, haz.endY);
      ctx.stroke();
      ctx.setLineDash([]);

      // Danger aura
      const pulse = 0.5 + 0.5 * Math.sin(this.time * 8);
      ctx.fillStyle = `rgba(239, 68, 68, ${0.22 + pulse * 0.16})`;
      ctx.beginPath();
      ctx.arc(haz.x, haz.y, haz.r + 7, 0, Math.PI * 2);
      ctx.fill();

      // Rotating scanner core
      ctx.translate(haz.x, haz.y);
      ctx.rotate(haz.angle);

      ctx.fillStyle = '#dc2626';
      ctx.strokeStyle = '#fecaca';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, haz.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Cross laser spokes
      ctx.strokeStyle = '#fef08a';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(-haz.r + 4, 0);
      ctx.lineTo(haz.r - 4, 0);
      ctx.moveTo(0, -haz.r + 4);
      ctx.lineTo(0, haz.r - 4);
      ctx.stroke();

      ctx.restore();
    }

    _drawExit(ctx, exit, finalChallenge, nearestInteractable) {
      const open = exit.unlocked;
      const pulse = 0.5 + 0.5 * Math.sin(this.time * 4);

      ctx.save();
      if (open) {
        ctx.fillStyle = `rgba(34, 197, 94, ${0.2 + pulse * 0.18})`;
        ctx.beginPath();
        ctx.roundRect(exit.x - 7, exit.y - 7, exit.w + 14, exit.h + 14, 14);
        ctx.fill();
      }

      ctx.fillStyle = open ? '#15803d' : '#1e293b';
      ctx.strokeStyle = open ? '#4ade80' : '#ef4444';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.roundRect(exit.x, exit.y, exit.w, exit.h, 10);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = open ? '#dcfce7' : '#fca5a5';
      ctx.font = '900 11px Segoe UI, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';

      if (exit.type === 'vault') {
        ctx.fillText(open ? 'VAULT' : 'LOCKED', exit.x + exit.w / 2, exit.y + exit.h / 2 - 8);
        ctx.fillText(open ? 'READY' : 'VAULT', exit.x + exit.w / 2, exit.y + exit.h / 2 + 8);
      } else if (exit.type === 'terminal') {
        ctx.fillText(open ? 'UPLOAD' : 'LOCKED', exit.x + exit.w / 2, exit.y + exit.h / 2 - 8);
        ctx.fillText('TERM', exit.x + exit.w / 2, exit.y + exit.h / 2 + 8);
      } else {
        ctx.fillText(open ? 'EXIT' : 'LOCKED', exit.x + exit.w / 2, exit.y + exit.h / 2 - 7);
        ctx.fillText(open ? 'OPEN' : 'DOOR', exit.x + exit.w / 2, exit.y + exit.h / 2 + 8);
      }

      ctx.fillStyle = open ? '#86efac' : '#94a3b8';
      ctx.font = '700 11px Segoe UI, sans-serif';
      ctx.textBaseline = 'top';
      ctx.fillText(exit.label, exit.x + exit.w / 2, exit.y + exit.h + 6);

      if (open && nearestInteractable && nearestInteractable.id === '__exit__') {
        const msg =
          finalChallenge && !finalChallenge.solved
            ? '[E] Solve Master Mystery'
            : exit.type === 'terminal'
            ? '[E] Activate Terminal'
            : 'Walk inside to Exit!';
        this._drawPromptBubble(ctx, exit.x + exit.w / 2, exit.y - 16, msg);
      }

      ctx.restore();
    }

    _drawPromptBubble(ctx, x, y, text) {
      ctx.save();
      ctx.font = '800 11.5px Segoe UI, sans-serif';
      const padX = 10;
      const w = ctx.measureText(text).width + padX * 2;
      const h = 22;
      const bx = Math.max(26, Math.min(934 - w, x - w / 2));
      const by = Math.max(26, y - h / 2);

      ctx.fillStyle = 'rgba(15, 23, 42, 0.94)';
      ctx.strokeStyle = '#facc15';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.roundRect(bx, by, w, h, 999);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#fef08a';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(text, bx + w / 2, by + h / 2 + 0.5);
      ctx.restore();
    }

    _drawEffects(ctx) {
      for (let i = 0; i < this.particles.length; i += 1) {
        const p = this.particles[i];
        ctx.save();
        ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      for (let i = 0; i < this.floatingTexts.length; i += 1) {
        const ft = this.floatingTexts[i];
        ctx.save();
        ctx.globalAlpha = Math.max(0, ft.life / ft.maxLife);
        ctx.font = '900 15px Segoe UI, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.strokeStyle = '#0b132b';
        ctx.lineWidth = 4;
        ctx.strokeText(ft.text, ft.x, ft.y);
        ctx.fillStyle = ft.color;
        ctx.fillText(ft.text, ft.x, ft.y);
        ctx.restore();
      }

      if (this.screenFlash.alpha > 0 && this.screenFlash.color) {
        ctx.save();
        ctx.globalAlpha = this.screenFlash.alpha;
        ctx.fillStyle = this.screenFlash.color;
        ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);
        ctx.restore();
      }
    }
  }

  NS.Renderer = Renderer;

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = { Renderer };
  }
})(typeof window !== 'undefined' ? window : globalThis);

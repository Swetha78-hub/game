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
      this.showMinimap = true;
      this.compassTimer = 0;
    }

    resetEffects() {
      this.particles = [];
      this.floatingTexts = [];
      this.screenFlash = { color: null, alpha: 0 };
      this.compassTimer = 0;
    }

    triggerCompassHint(duration = 4.5) {
      this.compassTimer = duration;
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
      if (this.compassTimer > 0) {
        this.compassTimer = Math.max(0, this.compassTimer - dt);
      }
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

    drawScene(levelState, player, nearestInteractable, priorityTarget = null) {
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

      // 3. Exit / Terminal / Vault
      this._drawExit(ctx, levelState.exit, levelState.finalChallenge, nearestInteractable);

      // 4. Obstacles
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

      // 5. Field Pickups (Medkit, Coffee, Shield)
      (levelState.pickups || []).forEach((p) => {
        if (!p.collected) this._drawPickup(ctx, p);
      });

      // 6. Chart Stations
      levelState.charts.forEach((chart) => {
        this._drawChartStation(
          ctx,
          chart,
          nearestInteractable && nearestInteractable.id === chart.id
        );
      });

      // 7. Evidence Items
      levelState.evidence.forEach((ev) => {
        this._drawEvidenceItem(
          ctx,
          ev,
          levelState,
          nearestInteractable && nearestInteractable.id === ev.id
        );
      });

      // 8. Moving Hazards
      levelState.hazards.forEach((haz) => {
        this._drawHazard(ctx, haz);
      });

      // 9. Compass Hint Ring & Arrow
      if (this.compassTimer > 0 && priorityTarget) {
        this._drawCompassHint(ctx, player, priorityTarget);
      }

      // 10. Player
      player.draw(ctx);

      // 11. Particles & Screen Flash
      this._drawEffects(ctx);

      // 12. Live Minimap
      if (this.showMinimap) {
        this._drawMinimap(ctx, w, h, levelState, player);
      }
    }

    _drawPickup(ctx, p) {
      const bob = Math.sin(this.time * 4.5) * 2.5;
      const cx = p.x + p.w / 2;
      const cy = p.y + p.h / 2 + bob;

      ctx.save();
      const colors = {
        medkit: { bg: '#14532d', border: '#4ade80', glyph: '+' },
        coffee: { bg: '#78350f', border: '#fbbf24', glyph: '+15s' },
        shield: { bg: '#0c4a6e', border: '#38bdf8', glyph: 'SHD' },
      };
      const c = colors[p.type] || colors.medkit;

      ctx.fillStyle = `${c.border}33`;
      ctx.beginPath();
      ctx.arc(cx, cy, 19, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = c.bg;
      ctx.strokeStyle = c.border;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(p.x, p.y + bob, p.w, p.h, 8);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#f8fafc';
      ctx.font = p.type === 'medkit' ? '900 18px Segoe UI, sans-serif' : '900 9.5px Segoe UI, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(c.glyph, cx, cy + 0.5);

      ctx.fillStyle = c.border;
      ctx.font = '700 9.5px Segoe UI, sans-serif';
      ctx.textBaseline = 'top';
      ctx.fillText(p.label, cx, p.y + p.h + 4 + bob);
      ctx.restore();
    }

    _drawCompassHint(ctx, player, target) {
      const px = player.x + player.w / 2;
      const py = player.y + player.h / 2;
      const angle = Math.atan2(target.y - py, target.x - px);
      const pulse = 0.5 + 0.5 * Math.sin(this.time * 8);

      ctx.save();
      // Target beacon ring
      ctx.strokeStyle = `rgba(250, 204, 21, ${0.45 + pulse * 0.5})`;
      ctx.lineWidth = 3;
      ctx.setLineDash([7, 5]);
      ctx.beginPath();
      ctx.arc(target.x, target.y, 34 + pulse * 8, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);

      // Directional arrow orbiting player
      const ax = px + Math.cos(angle) * 34;
      const ay = py + Math.sin(angle) * 34;
      ctx.translate(ax, ay);
      ctx.rotate(angle);
      ctx.fillStyle = '#facc15';
      ctx.strokeStyle = '#0b132b';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(10, 0);
      ctx.lineTo(-6, -6);
      ctx.lineTo(-3, 0);
      ctx.lineTo(-6, 6);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    _drawMinimap(ctx, canvasW, canvasH, levelState, player) {
      const mapW = 148;
      const mapH = 86;
      const mx = canvasW - mapW - 32;
      const my = canvasH - mapH - 32;
      const sx = mapW / canvasW;
      const sy = mapH / canvasH;

      ctx.save();
      ctx.fillStyle = 'rgba(11, 19, 43, 0.82)';
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.45)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.roundRect(mx, my, mapW, mapH, 8);
      ctx.fill();
      ctx.stroke();

      // Obstacles
      ctx.fillStyle = 'rgba(148, 163, 184, 0.45)';
      levelState.obstacles.forEach((o) => {
        ctx.fillRect(mx + o.x * sx, my + o.y * sy, Math.max(2, o.w * sx), Math.max(2, o.h * sy));
      });

      // Charts
      levelState.charts.forEach((c) => {
        ctx.fillStyle = c.solved ? '#22c55e' : c.visible ? '#38bdf8' : '#64748b';
        ctx.fillRect(mx + c.x * sx, my + c.y * sy, 5, 5);
      });

      // Evidence
      levelState.evidence.forEach((ev) => {
        if (ev.collected) return;
        ctx.fillStyle = ev.unlocked ? '#facc15' : '#475569';
        ctx.beginPath();
        ctx.arc(mx + (ev.x + ev.w / 2) * sx, my + (ev.y + ev.h / 2) * sy, 2.8, 0, Math.PI * 2);
        ctx.fill();
      });

      // Hazards
      ctx.fillStyle = '#ef4444';
      levelState.hazards.forEach((h) => {
        ctx.beginPath();
        ctx.arc(mx + h.x * sx, my + h.y * sy, 2.5, 0, Math.PI * 2);
        ctx.fill();
      });

      // Exit
      ctx.fillStyle = levelState.exit.unlocked ? '#4ade80' : '#f87171';
      ctx.fillRect(
        mx + levelState.exit.x * sx,
        my + levelState.exit.y * sy,
        Math.max(4, levelState.exit.w * sx),
        Math.max(6, levelState.exit.h * sy)
      );

      // Player dot
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(mx + (player.x + player.w / 2) * sx, my + (player.y + player.h / 2) * sy, 3.2, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = 'rgba(203, 213, 225, 0.75)';
      ctx.font = '700 8px Segoe UI, sans-serif';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      ctx.fillText('RADAR [M]', mx + 6, my + 4);
      ctx.restore();
    }

    _drawChartStation(ctx, chart, isHighlighted) {
      const pulse = 0.5 + 0.5 * Math.sin(this.time * 4.5);
      const locked = !chart.visible;

      ctx.save();

      if (chart.visible && !chart.solved) {
        ctx.strokeStyle = isHighlighted ? '#facc15' : `rgba(56, 189, 248, ${0.4 + pulse * 0.45})`;
        ctx.lineWidth = isHighlighted ? 3.5 : 2.5;
        ctx.beginPath();
        ctx.roundRect(chart.x - 5, chart.y - 5, chart.w + 10, chart.h + 10, 12);
        ctx.stroke();
      }

      ctx.fillStyle = locked ? '#1e293b' : chart.solved ? '#14532d' : '#1e3a8a';
      ctx.strokeStyle = locked ? '#475569' : chart.solved ? '#4ade80' : '#38bdf8';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.roundRect(chart.x, chart.y, chart.w, chart.h, 9);
      ctx.fill();
      ctx.stroke();

      const px = chart.x + 10;
      const py = chart.y + 11;
      const pw = chart.w - 20;
      const ph = chart.h - 22;

      if (locked) {
        ctx.fillStyle = '#94a3b8';
        ctx.font = '800 14px Segoe UI, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('LOCK', chart.x + chart.w / 2, chart.y + chart.h / 2);
      } else if (chart.type === 'pie' || chart.type === 'donut') {
        const cx = chart.x + chart.w / 2;
        const cy = chart.y + chart.h / 2;
        ctx.fillStyle = '#38bdf8';
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.arc(cx, cy, 13, 0, Math.PI * 1.3);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#facc15';
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.arc(cx, cy, 13, Math.PI * 1.3, Math.PI * 2);
        ctx.closePath();
        ctx.fill();
        if (chart.type === 'donut') {
          ctx.fillStyle = chart.solved ? '#14532d' : '#1e3a8a';
          ctx.beginPath();
          ctx.arc(cx, cy, 6, 0, Math.PI * 2);
          ctx.fill();
        }
      } else if (chart.type === 'line' || chart.type === 'multiLine') {
        ctx.strokeStyle = '#facc15';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.moveTo(px, py + ph);
        ctx.lineTo(px + pw * 0.35, py + ph * 0.55);
        ctx.lineTo(px + pw * 0.65, py + ph * 0.7);
        ctx.lineTo(px + pw, py + 2);
        ctx.stroke();
        if (chart.type === 'multiLine') {
          ctx.strokeStyle = '#38bdf8';
          ctx.beginPath();
          ctx.moveTo(px, py + 4);
          ctx.lineTo(px + pw * 0.5, py + ph * 0.6);
          ctx.lineTo(px + pw, py + ph * 0.25);
          ctx.stroke();
        }
      } else if (chart.type === 'horizontalBar') {
        const barColors = ['#38bdf8', '#facc15', '#4ade80'];
        const widths = [0.65, 0.98, 0.48];
        widths.forEach((ratio, idx) => {
          ctx.fillStyle = barColors[idx];
          ctx.fillRect(px, py + idx * 11, pw * ratio, 7);
        });
      } else {
        const barColors = ['#38bdf8', '#facc15', '#4ade80'];
        const heights = [0.55, 0.95, 0.72];
        heights.forEach((ratio, idx) => {
          const bw = 7;
          const bh = ph * ratio;
          ctx.fillStyle = barColors[idx];
          ctx.fillRect(px + idx * 11, py + ph - bh, bw, bh);
        });
      }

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
        ctx.fillStyle = isNextSeq
          ? `rgba(250, 204, 21, ${0.18 + pulse * 0.2})`
          : 'rgba(148, 163, 184, 0.14)';
        ctx.beginPath();
        ctx.arc(ev.x + ev.w / 2, ev.y + ev.h / 2, 26 + pulse * 4, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.fillStyle = ev.unlocked ? '#eab308' : '#334155';
      ctx.strokeStyle = ev.unlocked ? '#fef08a' : '#64748b';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.roundRect(ev.x, ev.y, ev.w, ev.h, 8);
      ctx.fill();
      ctx.stroke();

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
      ctx.strokeStyle = 'rgba(239, 68, 68, 0.2)';
      ctx.setLineDash([6, 6]);
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(haz.startX, haz.startY);
      ctx.lineTo(haz.endX, haz.endY);
      ctx.stroke();
      ctx.setLineDash([]);

      const pulse = 0.5 + 0.5 * Math.sin(this.time * 8);
      ctx.fillStyle = `rgba(239, 68, 68, ${0.22 + pulse * 0.16})`;
      ctx.beginPath();
      ctx.arc(haz.x, haz.y, haz.r + 7, 0, Math.PI * 2);
      ctx.fill();

      ctx.translate(haz.x, haz.y);
      ctx.rotate(haz.angle);

      ctx.fillStyle = '#dc2626';
      ctx.strokeStyle = '#fecaca';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, haz.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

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

(function (root) {
  'use strict';

  const NS = (root.DataDetective = root.DataDetective || {});

  class LevelManager {
    constructor(levelsMap = null) {
      this.levels = levelsMap || NS.LEVELS || {};
      this.currentLevel = null;
      this.state = null;
    }

    getLevelList() {
      return Object.keys(this.levels)
        .map(Number)
        .sort((a, b) => a - b)
        .map((id) => this.levels[id])
        .filter(Boolean);
    }

    loadLevel(levelNumber) {
      const template = this.levels[levelNumber];
      if (!template) {
        throw new Error(`Level ${levelNumber} not found.`);
      }

      const charts = template.charts.map((c) => ({
        ...c,
        solved: false,
        visible: c.initiallyUnlocked !== false,
      }));

      const evidence = template.evidence.map((e) => ({
        ...e,
        unlocked: false,
        collected: false,
        visible: true,
      }));

      const hazards = (template.hazards || []).map((h) => ({
        ...h,
        progress: 0,
        direction: 1,
        angle: 0,
      }));

      const pickups = (template.pickups || []).map((p) => ({
        ...p,
        collected: false,
      }));

      this.currentLevel = template;
      this.state = {
        id: template.id,
        title: template.title,
        difficulty: template.difficulty,
        story: template.story,
        theme: template.theme,
        spawn: { ...template.spawn },
        timeRemaining: template.timeLimit,
        timeLimit: template.timeLimit,
        requireSequentialEvidence: Boolean(template.requireSequentialEvidence),
        nextExpectedSeq: 1,
        obstacles: template.obstacles.map((o) => ({ ...o })),
        hazards,
        pickups,
        charts,
        evidence,
        exit: { ...template.exit, unlocked: false },
        finalChallenge: template.finalChallenge ? { ...template.finalChallenge, solved: false } : null,
      };

      return this.state;
    }

    updateHazards(dt) {
      if (!this.state) return;
      for (let i = 0; i < this.state.hazards.length; i += 1) {
        const h = this.state.hazards[i];
        const dist = Math.hypot(h.endX - h.startX, h.endY - h.startY);
        if (dist > 0) {
          h.progress += ((h.speed * dt) / dist) * h.direction;
          if (h.progress >= 1) {
            h.progress = 1;
            h.direction = -1;
          } else if (h.progress <= 0) {
            h.progress = 0;
            h.direction = 1;
          }
          h.x = h.startX + (h.endX - h.startX) * h.progress;
          h.y = h.startY + (h.endY - h.startY) * h.progress;
        }
        h.angle += dt * 4.5;
      }
    }

    solveChart(chartId) {
      if (!this.state) return { newlyUnlocked: [] };
      const chart = this.state.charts.find((c) => c.id === chartId);
      if (!chart || chart.solved) return { newlyUnlocked: [] };
      chart.solved = true;

      const targets = Array.isArray(chart.unlocksEvidence)
        ? chart.unlocksEvidence
        : [chart.unlocksEvidence];

      const newlyUnlocked = [];
      this.state.evidence.forEach((ev) => {
        if (targets.includes(ev.id) && !ev.unlocked) {
          ev.unlocked = true;
          newlyUnlocked.push(ev);
        }
      });

      this._refreshExitUnlock();
      return { newlyUnlocked, chart };
    }

    collectEvidence(evidenceId) {
      if (!this.state) return { ok: false, reason: 'no_level' };
      const ev = this.state.evidence.find((e) => e.id === evidenceId);
      if (!ev) return { ok: false, reason: 'not_found' };
      if (!ev.unlocked) return { ok: false, reason: 'locked' };
      if (ev.collected) return { ok: false, reason: 'already_collected' };

      if (this.state.requireSequentialEvidence && ev.seqOrder !== this.state.nextExpectedSeq) {
        return {
          ok: false,
          reason: 'wrong_sequence',
          expectedSeq: this.state.nextExpectedSeq,
          gotSeq: ev.seqOrder,
        };
      }

      ev.collected = true;
      if (this.state.requireSequentialEvidence) {
        this.state.nextExpectedSeq += 1;
      }

      let unlockedChart = null;
      if (ev.unlocksChart) {
        const nextChart = this.state.charts.find((c) => c.id === ev.unlocksChart);
        if (nextChart && !nextChart.visible) {
          nextChart.visible = true;
          unlockedChart = nextChart;
        }
      }

      this._refreshExitUnlock();
      return { ok: true, evidence: ev, unlockedChart };
    }

    collectPickup(pickupId) {
      if (!this.state) return null;
      const item = this.state.pickups.find((p) => p.id === pickupId);
      if (!item || item.collected) return null;
      item.collected = true;
      return item;
    }

    solveFinalMystery() {
      if (!this.state || !this.state.finalChallenge) return false;
      this.state.finalChallenge.solved = true;
      this._refreshExitUnlock();
      return true;
    }

    _refreshExitUnlock() {
      if (!this.state) return;
      const allChartsSolved = this.state.charts.every((c) => c.solved);
      const allEvidenceCollected = this.state.evidence.every((e) => e.collected);
      this.state.exit.unlocked = allChartsSolved && allEvidenceCollected;
    }

    getCluesSummary() {
      if (!this.state) return { collected: 0, total: 0 };
      return {
        collected: this.state.evidence.filter((e) => e.collected).length,
        total: this.state.evidence.length,
      };
    }

    getPriorityTarget() {
      if (!this.state) return null;
      if (this.state.exit.unlocked) {
        return {
          x: this.state.exit.x + this.state.exit.w / 2,
          y: this.state.exit.y + this.state.exit.h / 2,
          label: this.state.exit.label,
        };
      }

      const readyEvidence = this.state.evidence.filter((e) => e.unlocked && !e.collected);
      if (this.state.requireSequentialEvidence && readyEvidence.length > 0) {
        const nextEv = readyEvidence.find((e) => e.seqOrder === this.state.nextExpectedSeq);
        if (nextEv) {
          return { x: nextEv.x + nextEv.w / 2, y: nextEv.y + nextEv.h / 2, label: nextEv.label };
        }
      }

      if (readyEvidence.length > 0) {
        const ev = readyEvidence[0];
        return { x: ev.x + ev.w / 2, y: ev.y + ev.h / 2, label: ev.label };
      }

      const unsolvedCharts = this.state.charts.filter((c) => c.visible && !c.solved);
      if (unsolvedCharts.length > 0) {
        const ch = unsolvedCharts[0];
        return { x: ch.x + ch.w / 2, y: ch.y + ch.h / 2, label: ch.label };
      }

      return null;
    }

    getCurrentObjectiveText() {
      if (!this.state) return '';
      const unsolvedCharts = this.state.charts.filter((c) => c.visible && !c.solved);
      const readyEvidence = this.state.evidence.filter((e) => e.unlocked && !e.collected);

      if (this.state.exit.unlocked) {
        if (this.state.finalChallenge && !this.state.finalChallenge.solved) {
          return `Inspect ${this.state.exit.label} to solve the Mystery!`;
        }
        if (this.state.exit.type === 'terminal') {
          return `Activate ${this.state.exit.label}!`;
        }
        return `Head to the unlocked ${this.state.exit.label}!`;
      }

      if (this.state.requireSequentialEvidence && readyEvidence.length > 0) {
        const nextEv = readyEvidence.find((e) => e.seqOrder === this.state.nextExpectedSeq);
        if (nextEv) {
          return `Collect ${nextEv.label} (Order ${this.state.nextExpectedSeq}/${this.state.evidence.length})`;
        }
      }

      if (readyEvidence.length > 0) {
        return `Collect unlocked clue: ${readyEvidence[0].label}`;
      }

      if (unsolvedCharts.length > 0) {
        return `Inspect ${unsolvedCharts[0].label}`;
      }

      return 'Complete remaining chart challenges';
    }
  }

  NS.LevelManager = LevelManager;

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = { LevelManager };
  }
})(typeof window !== 'undefined' ? window : globalThis);

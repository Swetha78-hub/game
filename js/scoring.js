(function (root) {
  'use strict';

  const NS = (root.DataDetective = root.DataDetective || {});

  const SCORE_RULES = {
    CORRECT_ANSWER: 100,
    FIRST_ATTEMPT_BONUS: 50,
    EVIDENCE_COLLECT: 50,
    LEVEL_COMPLETE: 200,
    WRONG_ANSWER: -20,
    HAZARD_HIT: -10,
  };

  const STORAGE_KEY = 'data_detective_progress_v1';

  class ScoringSystem {
    constructor(storage = null) {
      this.storage = storage || (typeof window !== 'undefined' && window.localStorage ? window.localStorage : null);
      this.levelScore = 0;
      this.solvedCharts = new Set();
      this.wrongAttemptedCharts = new Set();
      this.collectedEvidence = new Set();
      this.levelBonusAwarded = false;

      this.progress = this._loadProgress();
    }

    _defaultProgress() {
      return {
        unlockedLevel: 1,
        completedLevels: [],
        bestScores: {},
      };
    }

    _loadProgress() {
      if (!this.storage) return this._defaultProgress();
      try {
        const raw = this.storage.getItem(STORAGE_KEY);
        if (!raw) return this._defaultProgress();
        const parsed = JSON.parse(raw);
        return {
          unlockedLevel: Math.max(1, Math.min(4, Number(parsed.unlockedLevel) || 1)),
          completedLevels: Array.isArray(parsed.completedLevels) ? parsed.completedLevels.filter((n) => n >= 1 && n <= 4) : [],
          bestScores: parsed.bestScores && typeof parsed.bestScores === 'object' ? parsed.bestScores : {},
        };
      } catch (_) {
        return this._defaultProgress();
      }
    }

    _saveProgress() {
      if (!this.storage) return;
      try {
        this.storage.setItem(STORAGE_KEY, JSON.stringify(this.progress));
      } catch (_) {
        // Ignore quota / privacy mode failures
      }
    }

    resetLevelRun() {
      this.levelScore = 0;
      this.solvedCharts.clear();
      this.wrongAttemptedCharts.clear();
      this.collectedEvidence.clear();
      this.levelBonusAwarded = false;
    }

    resetCampaign() {
      this.progress = this._defaultProgress();
      this._saveProgress();
      this.resetLevelRun();
    }

    _addPoints(delta) {
      const prev = this.levelScore;
      this.levelScore = Math.max(0, this.levelScore + delta);
      return this.levelScore - prev;
    }

    recordCorrectAnswer(chartId) {
      if (this.solvedCharts.has(chartId)) {
        return { pointsAdded: 0, isFirstAttempt: false, duplicate: true };
      }
      this.solvedCharts.add(chartId);
      const isFirstAttempt = !this.wrongAttemptedCharts.has(chartId);
      const rawPoints = SCORE_RULES.CORRECT_ANSWER + (isFirstAttempt ? SCORE_RULES.FIRST_ATTEMPT_BONUS : 0);
      const pointsAdded = this._addPoints(rawPoints);
      return { pointsAdded, isFirstAttempt, duplicate: false };
    }

    recordWrongAnswer(chartId) {
      if (this.solvedCharts.has(chartId)) {
        return { pointsDelta: 0 };
      }
      this.wrongAttemptedCharts.add(chartId);
      const pointsDelta = this._addPoints(SCORE_RULES.WRONG_ANSWER);
      return { pointsDelta };
    }

    recordEvidenceCollected(evidenceId) {
      if (this.collectedEvidence.has(evidenceId)) {
        return { pointsAdded: 0, duplicate: true };
      }
      this.collectedEvidence.add(evidenceId);
      const pointsAdded = this._addPoints(SCORE_RULES.EVIDENCE_COLLECT);
      return { pointsAdded, duplicate: false };
    }

    recordHazardHit() {
      const pointsDelta = this._addPoints(SCORE_RULES.HAZARD_HIT);
      return { pointsDelta };
    }

    recordLevelComplete(levelNumber) {
      let pointsAdded = 0;
      if (!this.levelBonusAwarded) {
        this.levelBonusAwarded = true;
        pointsAdded = this._addPoints(SCORE_RULES.LEVEL_COMPLETE);
      }

      if (!this.progress.completedLevels.includes(levelNumber)) {
        this.progress.completedLevels.push(levelNumber);
        this.progress.completedLevels.sort((a, b) => a - b);
      }

      if (levelNumber < 4 && this.progress.unlockedLevel <= levelNumber) {
        this.progress.unlockedLevel = levelNumber + 1;
      }

      const prevBest = Number(this.progress.bestScores[levelNumber] || 0);
      if (this.levelScore > prevBest) {
        this.progress.bestScores[levelNumber] = this.levelScore;
      }

      this._saveProgress();
      return { pointsAdded, levelScore: this.levelScore, totalScore: this.getTotalCampaignScore() };
    }

    isLevelUnlocked(levelNumber) {
      return levelNumber <= this.progress.unlockedLevel;
    }

    isLevelCompleted(levelNumber) {
      return this.progress.completedLevels.includes(levelNumber);
    }

    getBestScore(levelNumber) {
      return Number(this.progress.bestScores[levelNumber] || 0);
    }

    getTotalCampaignScore() {
      return [1, 2, 3, 4].reduce((sum, lvl) => sum + this.getBestScore(lvl), 0);
    }
  }

  NS.SCORE_RULES = SCORE_RULES;
  NS.ScoringSystem = ScoringSystem;

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = { SCORE_RULES, ScoringSystem };
  }
})(typeof window !== 'undefined' ? window : globalThis);

(function (root) {
  'use strict';

  const NS = (root.DataDetective = root.DataDetective || {});

  const ACHIEVEMENTS_CATALOG = [
    {
      id: 'first_clue',
      title: 'First Case Closed',
      description: 'Complete Level 1 – The First Clue.',
      icon: '🔍',
    },
    {
      id: 'sharp_mind',
      title: 'First-Try Genius',
      description: 'Answer a chart challenge correctly on your very first attempt.',
      icon: '💡',
    },
    {
      id: 'untouchable',
      title: 'Ghost Sleuth',
      description: 'Finish any level with full 100 HP remaining.',
      icon: '🛡️',
    },
    {
      id: 'speed_reader',
      title: 'Beat the Clock',
      description: 'Finish a level with at least 60 seconds left on the timer.',
      icon: '⚡',
    },
    {
      id: 'trend_spotter',
      title: 'Trend Spotter',
      description: 'Master sequential line charts in Level 3.',
      icon: '📈',
    },
    {
      id: 'cyber_sleuth',
      title: 'Cyber Auditor',
      description: 'Clear Level 5 – The Cyber Audit.',
      icon: '💻',
    },
    {
      id: 'high_scorer',
      title: '1,500 Club',
      description: 'Reach 1,500+ total campaign score across all cases.',
      icon: '⭐',
    },
    {
      id: 'grand_detective',
      title: 'Grand Master Detective',
      description: 'Complete all 8 Data Detective levels.',
      icon: '🏆',
    },
  ];

  const STORAGE_KEY = 'data_detective_achievements_v1';

  class AchievementSystem {
    constructor(storage = null) {
      this.storage =
        storage ||
        (typeof window !== 'undefined' && window.localStorage ? window.localStorage : null);
      this.unlocked = new Set(this._load());
    }

    _load() {
      if (!this.storage) return [];
      try {
        const raw = this.storage.getItem(STORAGE_KEY);
        if (!raw) return [];
        const parsed = JSON.parse(raw);
        return Array.isArray(parsed) ? parsed : [];
      } catch (_) {
        return [];
      }
    }

    _save() {
      if (!this.storage) return;
      try {
        this.storage.setItem(STORAGE_KEY, JSON.stringify(Array.from(this.unlocked)));
      } catch (_) {
        // Ignore storage errors
      }
    }

    unlock(id) {
      if (this.unlocked.has(id)) return null;
      const meta = ACHIEVEMENTS_CATALOG.find((a) => a.id === id);
      if (!meta) return null;
      this.unlocked.add(id);
      this._save();
      return meta;
    }

    isUnlocked(id) {
      return this.unlocked.has(id);
    }

    getAll() {
      return ACHIEVEMENTS_CATALOG.map((item) => ({
        ...item,
        unlocked: this.unlocked.has(item.id),
      }));
    }

    evaluateLevelCompletion({ levelId, health, maxHealth, timeRemaining, totalScore, completedCount }) {
      const newlyUnlocked = [];
      const tryUnlock = (id) => {
        const item = this.unlock(id);
        if (item) newlyUnlocked.push(item);
      };

      if (levelId >= 1) tryUnlock('first_clue');
      if (levelId >= 3) tryUnlock('trend_spotter');
      if (levelId >= 5) tryUnlock('cyber_sleuth');
      if (health >= maxHealth) tryUnlock('untouchable');
      if (timeRemaining >= 60) tryUnlock('speed_reader');
      if (totalScore >= 1500) tryUnlock('high_scorer');
      if (completedCount >= 8) tryUnlock('grand_detective');

      return newlyUnlocked;
    }
  }

  NS.ACHIEVEMENTS_CATALOG = ACHIEVEMENTS_CATALOG;
  NS.AchievementSystem = AchievementSystem;

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = { ACHIEVEMENTS_CATALOG, AchievementSystem };
  }
})(typeof window !== 'undefined' ? window : globalThis);

(function (root) {
  'use strict';

  const NS = (root.DataDetective = root.DataDetective || {});

  class HelpSystem {
    constructor() {
      this.activeTab = 'guide';
      this.overlay = null;
      this.contentEl = null;
      this.tabButtons = [];
    }

    init() {
      if (typeof document === 'undefined') return;
      this.overlay = document.getElementById('screen-help');
      this.contentEl = document.getElementById('help-tab-content');
      this.tabButtons = Array.from(document.querySelectorAll('.help-tab-btn'));

      this.tabButtons.forEach((btn) => {
        btn.addEventListener('click', () => {
          this.activeTab = btn.getAttribute('data-tab') || 'guide';
          this._renderActiveTab();
        });
      });
    }

    setContext({ levelState, scoring, achievements }) {
      this.context = { levelState, scoring, achievements };
    }

    open(tab = 'guide', context = null) {
      if (context) this.context = context;
      this.activeTab = tab;
      if (this.overlay) {
        this.overlay.classList.remove('hidden');
      }
      this._renderActiveTab();
    }

    close() {
      if (this.overlay) {
        this.overlay.classList.add('hidden');
      }
    }

    _renderActiveTab() {
      this.tabButtons.forEach((btn) => {
        btn.classList.toggle('active', btn.getAttribute('data-tab') === this.activeTab);
      });
      if (!this.contentEl) return;

      if (this.activeTab === 'guide') {
        this.contentEl.innerHTML = this._buildControlsHTML();
      } else if (this.activeTab === 'charts') {
        this.contentEl.innerHTML = this._buildChartGuideHTML();
      } else if (this.activeTab === 'journal') {
        this.contentEl.innerHTML = this._buildJournalHTML();
      } else if (this.activeTab === 'badges') {
        this.contentEl.innerHTML = this._buildBadgesHTML();
      }
    }

    _buildControlsHTML() {
      return `
        <div class="instructions-grid">
          <div class="info-box">
            <h3>Movement &amp; Sprint</h3>
            <p>Use <kbd>WASD</kbd> or <kbd>Arrow Keys</kbd> (or mobile D-Pad). Hold <kbd>Shift</kbd> to sprint faster using your stamina bar and dodge security scanners.</p>
          </div>
          <div class="info-box">
            <h3>Inspect &amp; Quick Answer</h3>
            <p>Press <kbd>E</kbd> or <kbd>Space</kbd> near glowing blue stations or clues. Inside any chart panel, press <kbd>1</kbd>–<kbd>4</kbd> or click an option, and hover bars/slices for exact values.</p>
          </div>
          <div class="info-box">
            <h3>Smart Help Tools</h3>
            <p>Press <kbd>H</kbd> on the map for a directional <strong>Compass Hint</strong> toward your next target. Inside a chart, click <strong>Partner Hint</strong> (1st hint per level is free!) or toggle the <strong>Data Table</strong>.</p>
          </div>
          <div class="info-box">
            <h3>Field Pickups &amp; Radar</h3>
            <p><strong>Medkit (+)</strong> heals +25 HP, <strong>Espresso (+15s)</strong> adds timer seconds, and <strong>Badge Shield</strong> blocks hazards for 5.5s. Press <kbd>M</kbd> to toggle the corner Radar, or <kbd>J</kbd> for your Case Journal.</p>
          </div>
        </div>
      `;
    }

    _buildChartGuideHTML() {
      return `
        <div class="instructions-grid">
          <div class="info-box">
            <h3>Bar &amp; Horizontal Bar Charts</h3>
            <p>Compare bar lengths or heights. Use the axis scale and the exact numbers printed beside each bar to find <strong>maximums</strong>, <strong>minimums</strong>, or <strong>differences</strong> (subtract smaller from larger).</p>
          </div>
          <div class="info-box">
            <h3>Grouped Comparative Charts</h3>
            <p>Each category has two or more colored bars (e.g., Monday &amp; Tuesday). Check the top legend and <strong>add the bars in each group</strong> when asked for a combined total.</p>
          </div>
          <div class="info-box">
            <h3>Line &amp; Multi-Line Charts</h3>
            <p>Read left to right over time. Rising lines show an <strong>increasing trend</strong>; intersections show where two series are equal; steep drops show the fastest decrease.</p>
          </div>
          <div class="info-box">
            <h3>Pie &amp; Donut Charts + Averages</h3>
            <p>Slices always total <strong>100%</strong>. Use the side legend to match categories to percentages. To calculate a <strong>mean (average)</strong>, add all values and divide by how many items there are.</p>
          </div>
        </div>
      `;
    }

    _buildJournalHTML() {
      const ctx = this.context || {};
      const lvl = ctx.levelState;
      if (!lvl) {
        return `
          <div class="journal-empty">
            <h3>No Active Investigation</h3>
            <p>Start any level to track discovered chart findings, unlocked clue notes, and sequential targets in real time.</p>
          </div>
        `;
      }

      const chartItems = lvl.charts
        .map((c) => {
          if (c.solved) {
            return `<div class="journal-entry solved"><strong>&#10004; ${c.title}</strong><span>Answer: <em>${c.correctAnswer}</em> — ${c.explanation}</span></div>`;
          }
          return `<div class="journal-entry pending"><strong>&#128269; ${c.label}</strong><span>${c.visible ? 'Ready to inspect on the map.' : 'Locked — collect earlier evidence first.'}</span></div>`;
        })
        .join('');

      const clueItems = lvl.evidence
        .map((ev) => {
          const status = ev.collected ? '&#10004; Collected' : ev.unlocked ? '&#11088; Unlocked (Collect on map)' : '&#128274; Locked';
          return `<div class="journal-clue ${ev.collected ? 'done' : ''}"><span>${ev.label}</span><strong>${status}</strong></div>`;
        })
        .join('');

      return `
        <div class="journal-wrap">
          <div class="journal-header-card">
            <h3>Case ${lvl.id}: ${lvl.title}</h3>
            <p>${lvl.story}</p>
          </div>
          <div class="journal-columns">
            <div>
              <h4 class="journal-subhead">Chart Findings</h4>
              ${chartItems}
            </div>
            <div>
              <h4 class="journal-subhead">Evidence Checklist</h4>
              ${clueItems}
            </div>
          </div>
        </div>
      `;
    }

    _buildBadgesHTML() {
      const ctx = this.context || {};
      const scoring = ctx.scoring;
      const achievements = ctx.achievements;

      const rank = scoring ? scoring.getDetectiveRank() : 'Rookie Detective';
      const total = scoring ? scoring.getTotalCampaignScore() : 0;
      const list = achievements ? achievements.getAll() : [];
      const unlockedCount = list.filter((a) => a.unlocked).length;

      return `
        <div class="rank-banner">
          <div>
            <span class="hud-label">DETECTIVE RANK</span>
            <strong>${rank}</strong>
          </div>
          <div>
            <span class="hud-label">CAMPAIGN SCORE</span>
            <strong>${total} pts</strong>
          </div>
          <div>
            <span class="hud-label">BADGES</span>
            <strong>${unlockedCount} / ${list.length}</strong>
          </div>
        </div>
        <div class="badges-grid">
          ${list
            .map(
              (b) => `
              <div class="badge-card ${b.unlocked ? 'unlocked' : 'locked'}">
                <div class="badge-icon">${b.icon}</div>
                <div>
                  <strong>${b.title}</strong>
                  <p>${b.description}</p>
                </div>
              </div>
            `
            )
            .join('')}
        </div>
      `;
    }
  }

  NS.HelpSystem = HelpSystem;

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = { HelpSystem };
  }
})(typeof window !== 'undefined' ? window : globalThis);

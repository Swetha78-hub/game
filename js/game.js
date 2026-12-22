(function (root) {
  'use strict';

  const NS = (root.DataDetective = root.DataDetective || {});

  const GAME_STATES = {
    MAIN_MENU: 'MAIN_MENU',
    LEVEL_SELECT: 'LEVEL_SELECT',
    PLAYING: 'PLAYING',
    PAUSED: 'PAUSED',
    CHART_INTERACTION: 'CHART_INTERACTION',
    HELP_OPEN: 'HELP_OPEN',
    LEVEL_COMPLETE: 'LEVEL_COMPLETE',
    GAME_OVER: 'GAME_OVER',
    FINAL_VICTORY: 'FINAL_VICTORY',
  };

  class DataDetectiveGame {
    constructor() {
      this.canvas = document.getElementById('game-canvas');
      this.bounds = { x: 24, y: 24, w: this.canvas.width - 48, h: this.canvas.height - 48 };

      this.sound = new NS.SoundManager();
      this.scoring = new NS.ScoringSystem();
      this.achievements = new NS.AchievementSystem();
      this.levelManager = new NS.LevelManager();
      this.player = new NS.Player();
      this.hud = new NS.HUD();
      this.renderer = new NS.Renderer(this.canvas);
      this.chartSystem = new NS.ChartSystem(document.getElementById('chart-canvas'));
      this.helpSystem = new NS.HelpSystem();
      this.helpSystem.init();

      this.controls = new NS.Controls({
        onInteract: () => this.handleInteract(),
        onEscape: () => this.handleEscape(),
        onHint: () => this.handleHintHotkey(),
        onJournal: () => this.handleJournalHotkey(),
        onToggleMinimap: () => this.toggleMinimap(),
        onChartOptionIndex: (idx) => this.handleChartOptionKey(idx),
      });

      this.state = GAME_STATES.MAIN_MENU;
      this.helpReturnState = GAME_STATES.MAIN_MENU;
      this.activeChart = null;
      this.isFinalChallengeModal = false;
      this.showTableView = false;
      this.hintShownForCurrentChart = false;
      this.nearestInteractable = null;
      this.lastFrameTime = 0;
      this.rafId = null;
      this.seqFeedbackCooldown = 0;
      this.confettiRaf = null;

      this.screens = {
        mainMenu: document.getElementById('screen-main-menu'),
        help: document.getElementById('screen-help'),
        levelSelect: document.getElementById('screen-level-select'),
        chart: document.getElementById('screen-chart'),
        paused: document.getElementById('screen-paused'),
        levelComplete: document.getElementById('screen-level-complete'),
        gameOver: document.getElementById('screen-game-over'),
        finalVictory: document.getElementById('screen-final-victory'),
      };

      this._bindUI();
      this.controls.attach();
      this.hud.updateSoundButtons(this.sound.enabled);
      this._refreshMenuRank();
      this.setState(GAME_STATES.MAIN_MENU);
      this.startLoop();
    }

    _refreshMenuRank() {
      const el = document.getElementById('menu-rank-pill');
      if (el) {
        el.textContent = `Rank: ${this.scoring.getDetectiveRank()}`;
      }
    }

    _bindUI() {
      const bind = (id, fn) => {
        const el = document.getElementById(id);
        if (el) el.addEventListener('click', fn);
      };

      bind('btn-start-game', () => {
        this.sound.init();
        const nextLevel = Math.min(NS.TOTAL_LEVELS || 8, this.scoring.progress.unlockedLevel || 1);
        this.startLevel(nextLevel);
      });

      bind('btn-level-select', () => {
        this.sound.init();
        this.renderLevelSelect();
        this.setState(GAME_STATES.LEVEL_SELECT);
      });

      bind('btn-instructions', () => {
        this.sound.init();
        this.openHelp('guide');
      });

      bind('btn-help-close', () => this.closeHelp());
      bind('btn-help-done', () => this.closeHelp());

      bind('btn-level-select-back', () => {
        this.setState(GAME_STATES.MAIN_MENU);
      });

      const toggleSound = () => {
        const enabled = this.sound.toggle();
        this.hud.updateSoundButtons(enabled);
        if (enabled && this.state === GAME_STATES.PLAYING) {
          this.sound.startMusic();
        }
      };

      bind('btn-menu-sound', toggleSound);
      bind('btn-hud-sound', toggleSound);
      bind('btn-hud-hint', () => this.triggerCompassHint());
      bind('btn-hud-journal', () => this.openHelp('journal'));
      bind('btn-hud-map', () => this.toggleMinimap());

      bind('btn-hud-pause', () => {
        if (this.state === GAME_STATES.PLAYING) {
          this.setState(GAME_STATES.PAUSED);
        }
      });

      bind('btn-resume', () => {
        if (this.state === GAME_STATES.PAUSED) {
          this.setState(GAME_STATES.PLAYING);
        }
      });

      bind('btn-pause-help', () => this.openHelp('journal'));

      bind('btn-pause-restart', () => {
        if (this.levelManager.state) {
          this.startLevel(this.levelManager.state.id);
        }
      });

      bind('btn-pause-menu', () => {
        this.setState(GAME_STATES.MAIN_MENU);
      });

      bind('btn-chart-close', () => this.closeChartPanel());
      bind('btn-chart-return', () => this.closeChartPanel());
      bind('btn-chart-continue', () => this.closeChartPanel());
      bind('btn-chart-table', () => this.toggleChartTableView());
      bind('btn-chart-hint', () => this.revealChartHint());

      bind('btn-next-level', () => {
        const cur = this.levelManager.state ? this.levelManager.state.id : 1;
        if (cur < (NS.TOTAL_LEVELS || 8)) {
          this.startLevel(cur + 1);
        } else {
          this.showFinalVictory();
        }
      });

      bind('btn-complete-replay', () => {
        if (this.levelManager.state) {
          this.startLevel(this.levelManager.state.id);
        }
      });

      bind('btn-complete-menu', () => this.setState(GAME_STATES.MAIN_MENU));

      bind('btn-retry-level', () => {
        if (this.levelManager.state) {
          this.startLevel(this.levelManager.state.id);
        }
      });

      bind('btn-gameover-menu', () => this.setState(GAME_STATES.MAIN_MENU));

      bind('btn-play-again', () => {
        this.startLevel(1);
      });

      bind('btn-victory-menu', () => this.setState(GAME_STATES.MAIN_MENU));

      this.canvas.addEventListener('click', () => {
        if (this.state === GAME_STATES.PLAYING && this.nearestInteractable) {
          this.handleInteract();
        }
      });

      window.addEventListener('resize', () => {
        const showMobile =
          this.state === GAME_STATES.PLAYING &&
          (this.controls.isTouchDevice || window.innerWidth <= 860);
        this.hud.setMobileControlsVisible(showMobile);
      });
    }

    setState(newState) {
      this.state = newState;

      if (newState !== GAME_STATES.PLAYING) {
        this.controls.clearKeys();
      } else if (document.activeElement && typeof document.activeElement.blur === 'function') {
        document.activeElement.blur();
      }

      Object.values(this.screens).forEach((el) => {
        if (el) el.classList.add('hidden');
      });

      const showHud = [
        GAME_STATES.PLAYING,
        GAME_STATES.PAUSED,
        GAME_STATES.CHART_INTERACTION,
        GAME_STATES.HELP_OPEN,
      ].includes(newState) && Boolean(this.levelManager.state);
      this.hud.setVisible(showHud);

      const showMobile =
        newState === GAME_STATES.PLAYING &&
        (this.controls.isTouchDevice || window.innerWidth <= 860);
      this.hud.setMobileControlsVisible(showMobile);

      if (newState === GAME_STATES.PLAYING) {
        this.sound.startMusic();
      } else {
        this.sound.stopMusic();
      }

      if (newState !== GAME_STATES.FINAL_VICTORY && this.confettiRaf) {
        cancelAnimationFrame(this.confettiRaf);
        this.confettiRaf = null;
      }

      switch (newState) {
        case GAME_STATES.MAIN_MENU:
          this._refreshMenuRank();
          this.screens.mainMenu.classList.remove('hidden');
          break;
        case GAME_STATES.LEVEL_SELECT:
          this.screens.levelSelect.classList.remove('hidden');
          break;
        case GAME_STATES.PAUSED:
          this.screens.paused.classList.remove('hidden');
          break;
        case GAME_STATES.CHART_INTERACTION:
          this.screens.chart.classList.remove('hidden');
          break;
        case GAME_STATES.HELP_OPEN:
          this.screens.help.classList.remove('hidden');
          break;
        case GAME_STATES.LEVEL_COMPLETE:
          this.screens.levelComplete.classList.remove('hidden');
          break;
        case GAME_STATES.GAME_OVER:
          this.screens.gameOver.classList.remove('hidden');
          break;
        case GAME_STATES.FINAL_VICTORY:
          this.screens.finalVictory.classList.remove('hidden');
          this._startVictoryConfetti();
          break;
        default:
          break;
      }
    }

    openHelp(tab = 'guide') {
      if (this.state === GAME_STATES.HELP_OPEN) return;
      this.helpReturnState =
        this.state === GAME_STATES.PAUSED ? GAME_STATES.PAUSED :
        this.state === GAME_STATES.PLAYING ? GAME_STATES.PLAYING :
        GAME_STATES.MAIN_MENU;
      this.setState(GAME_STATES.HELP_OPEN);
      this.helpSystem.open(tab, {
        levelState: this.levelManager.state,
        scoring: this.scoring,
        achievements: this.achievements,
      });
    }

    closeHelp() {
      if (this.state !== GAME_STATES.HELP_OPEN) return;
      this.helpSystem.close();
      this.setState(this.helpReturnState || GAME_STATES.MAIN_MENU);
    }

    toggleMinimap() {
      if (this.state !== GAME_STATES.PLAYING) return;
      this.renderer.showMinimap = !this.renderer.showMinimap;
      this.hud.showToast(
        this.renderer.showMinimap ? 'Radar Minimap: ON' : 'Radar Minimap: OFF',
        'info',
        1400
      );
    }

    triggerCompassHint() {
      if (this.state !== GAME_STATES.PLAYING || !this.levelManager.state) return;
      const target = this.levelManager.getPriorityTarget();
      if (!target) return;
      this.sound.playHint();
      this.renderer.triggerCompassHint(4.5);
      this.hud.showToast(`Compass pointing toward: ${target.label}`, 'clue', 2400);
    }

    handleHintHotkey() {
      if (this.state === GAME_STATES.PLAYING) {
        this.triggerCompassHint();
      } else if (this.state === GAME_STATES.CHART_INTERACTION) {
        this.revealChartHint();
      }
    }

    handleJournalHotkey() {
      if (this.state === GAME_STATES.PLAYING || this.state === GAME_STATES.PAUSED) {
        this.openHelp('journal');
      } else if (this.state === GAME_STATES.HELP_OPEN) {
        this.closeHelp();
      }
    }

    startLevel(levelNumber) {
      if (!this.scoring.isLevelUnlocked(levelNumber)) {
        this.hud.showToast('Complete the previous level to unlock this case!', 'error');
        return;
      }

      const levelState = this.levelManager.loadLevel(levelNumber);
      this.scoring.resetLevelRun();
      this.player.reset(levelState.spawn.x, levelState.spawn.y);
      this.renderer.resetEffects();
      this.activeChart = null;
      this.isFinalChallengeModal = false;
      this.nearestInteractable = null;

      this.setState(GAME_STATES.PLAYING);
      this._syncHUD();
      this.hud.showToast(`Level ${levelState.id}: ${levelState.title}`, 'info', 2800);
    }

    renderLevelSelect() {
      const grid = document.getElementById('level-grid');
      const summary = document.getElementById('progress-summary');
      if (!grid) return;

      const levels = this.levelManager.getLevelList();
      const completedCount = this.scoring.progress.completedLevels.length;
      if (summary) summary.textContent = `${completedCount} / ${levels.length} Cases Solved`;

      grid.innerHTML = '';
      levels.forEach((lvl) => {
        const unlocked = this.scoring.isLevelUnlocked(lvl.id);
        const completed = this.scoring.isLevelCompleted(lvl.id);
        const best = this.scoring.getBestScore(lvl.id);

        const card = document.createElement('div');
        card.className = `level-card ${unlocked ? 'unlocked' : 'locked'} ${completed ? 'completed' : ''}`;

        card.innerHTML = `
          <div class="level-card-top">
            <h3 class="level-card-title">Level ${lvl.id}: ${lvl.title}</h3>
            <span class="level-diff">${lvl.difficulty}</span>
          </div>
          <p class="level-card-desc">${lvl.story}</p>
          <div class="level-card-meta">
            <span>${completed ? '<span class="status-tag-done">&#10004; Completed</span>' : unlocked ? 'Unlocked' : '<span class="status-tag-locked">&#128274; Locked</span>'} • Best: <strong>${best}</strong></span>
            <button type="button" class="btn btn-sm ${unlocked ? 'btn-primary' : 'btn-ghost'}" ${unlocked ? '' : 'disabled'}>
              ${completed ? 'Replay' : unlocked ? 'Play' : 'Locked'}
            </button>
          </div>
        `;

        const btn = card.querySelector('button');
        if (btn && unlocked) {
          btn.addEventListener('click', () => this.startLevel(lvl.id));
        }

        grid.appendChild(card);
      });
    }

    handleEscape() {
      if (this.state === GAME_STATES.PLAYING) {
        this.setState(GAME_STATES.PAUSED);
      } else if (this.state === GAME_STATES.PAUSED) {
        this.setState(GAME_STATES.PLAYING);
      } else if (this.state === GAME_STATES.CHART_INTERACTION) {
        this.closeChartPanel();
      } else if (this.state === GAME_STATES.HELP_OPEN) {
        this.closeHelp();
      }
    }

    handleInteract() {
      if (this.state !== GAME_STATES.PLAYING || !this.levelManager.state) return;

      const target = this.nearestInteractable;
      if (!target) {
        this.hud.showToast('Move closer to a Chart Station, Clue, or Terminal.', 'info', 1600);
        return;
      }

      if (target.kind === 'chart') {
        this.player.triggerInvestigate();
        this.sound.playInteract();
        this.openChartPanel(target.ref);
      } else if (target.kind === 'evidence') {
        this._attemptCollectEvidence(target.ref);
      } else if (target.kind === 'exit') {
        this._attemptActivateExit();
      }
    }

    openChartPanel(chart, isFinalMystery = false) {
      this.activeChart = chart;
      this.isFinalChallengeModal = isFinalMystery;
      this.showTableView = false;
      this.hintShownForCurrentChart = false;
      this.setState(GAME_STATES.CHART_INTERACTION);

      const tagEl = document.getElementById('chart-station-tag');
      const titleEl = document.getElementById('chart-title');
      const subtitleEl = document.getElementById('chart-subtitle');
      const questionEl = document.getElementById('chart-question');
      const optionsEl = document.getElementById('chart-options');
      const feedbackEl = document.getElementById('chart-feedback');
      const hintBoxEl = document.getElementById('chart-hint-box');
      const continueBtn = document.getElementById('btn-chart-continue');
      const chartCanvas = document.getElementById('chart-canvas');
      const tableView = document.getElementById('chart-table-view');
      const tableBtn = document.getElementById('btn-chart-table');
      const hintBtn = document.getElementById('btn-chart-hint');
      const deductionView = document.getElementById('chart-deduction-view');

      tagEl.textContent = chart.stationTag || 'DATA CHART';
      titleEl.textContent = chart.title;
      subtitleEl.textContent = chart.subtitle || '';
      questionEl.textContent = chart.question;

      feedbackEl.classList.add('hidden');
      hintBoxEl.classList.add('hidden');
      continueBtn.classList.add('hidden');
      tableView.classList.add('hidden');
      tableBtn.textContent = 'Data Table';
      hintBtn.disabled = Boolean(chart.solved);

      if (chart.type === 'deduction') {
        chartCanvas.classList.add('hidden');
        tableBtn.classList.add('hidden');
        deductionView.classList.remove('hidden');
        deductionView.innerHTML = chart.cluesSummary
          .map(
            (c) => `
            <div class="deduction-clue-card">
              <strong>${c.title}</strong>
              <span>${c.detail}</span>
            </div>`
          )
          .join('');
      } else {
        deductionView.classList.add('hidden');
        tableBtn.classList.remove('hidden');
        chartCanvas.classList.remove('hidden');
        this.chartSystem.render(chart, true);
      }

      optionsEl.innerHTML = '';
      const letters = ['1', '2', '3', '4'];
      chart.options.forEach((optText, idx) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'option-btn';
        btn.innerHTML = `<span class="opt-letter">${letters[idx] || idx + 1}</span><span>${optText}</span>`;

        if (chart.solved) {
          btn.disabled = true;
          if (optText === chart.correctAnswer) {
            btn.classList.add('correct');
          }
        } else {
          btn.addEventListener('click', () => this._submitChartAnswer(optText, btn, optionsEl));
        }
        optionsEl.appendChild(btn);
      });

      if (chart.solved) {
        feedbackEl.textContent = `Verified: ${chart.explanation}`;
        feedbackEl.className = 'chart-feedback ok';
        feedbackEl.classList.remove('hidden');
        continueBtn.textContent = isFinalMystery ? 'Open Final Vault' : 'Continue Investigation';
        continueBtn.classList.remove('hidden');
      }
    }

    toggleChartTableView() {
      if (!this.activeChart || this.activeChart.type === 'deduction') return;
      const chartCanvas = document.getElementById('chart-canvas');
      const tableView = document.getElementById('chart-table-view');
      const tableBtn = document.getElementById('btn-chart-table');

      this.showTableView = !this.showTableView;
      if (this.showTableView) {
        chartCanvas.classList.add('hidden');
        tableView.innerHTML = this.chartSystem.buildTableHTML(this.activeChart);
        tableView.classList.remove('hidden');
        tableBtn.textContent = 'Show Chart';
      } else {
        tableView.classList.add('hidden');
        chartCanvas.classList.remove('hidden');
        tableBtn.textContent = 'Data Table';
        this.chartSystem.render(this.activeChart, false);
      }
    }

    revealChartHint() {
      if (!this.activeChart || this.activeChart.solved || this.hintShownForCurrentChart) return;
      const hintBoxEl = document.getElementById('chart-hint-box');
      const hintBtn = document.getElementById('btn-chart-hint');
      const res = this.scoring.recordHintUsed();
      this.hintShownForCurrentChart = true;
      hintBtn.disabled = true;
      this.sound.playHint();

      const costLabel = res.isFree ? 'Partner Hint (Free):' : 'Partner Hint (-10 pts):';
      hintBoxEl.innerHTML = `<strong>${costLabel}</strong> ${this.activeChart.hint || 'Compare the data labels carefully.'}`;
      hintBoxEl.classList.remove('hidden');
      this._syncHUD();
    }

    handleChartOptionKey(idx) {
      if (this.state !== GAME_STATES.CHART_INTERACTION || !this.activeChart || this.activeChart.solved) {
        return;
      }
      const optionsEl = document.getElementById('chart-options');
      const btns = optionsEl ? optionsEl.querySelectorAll('button') : [];
      if (btns[idx] && !btns[idx].disabled) {
        btns[idx].click();
      }
    }

    _submitChartAnswer(selectedOption, clickedBtn, optionsEl) {
      if (!this.activeChart || this.activeChart.solved) return;

      const feedbackEl = document.getElementById('chart-feedback');
      const continueBtn = document.getElementById('btn-chart-continue');
      const hintBtn = document.getElementById('btn-chart-hint');
      const isCorrect = selectedOption === this.activeChart.correctAnswer;

      if (isCorrect) {
        clickedBtn.classList.add('correct');
        Array.from(optionsEl.querySelectorAll('button')).forEach((b) => {
          b.disabled = true;
        });
        if (hintBtn) hintBtn.disabled = true;

        const scoreRes = this.scoring.recordCorrectAnswer(this.activeChart.id);
        this.sound.playCorrect();
        this.renderer.triggerFlash('#22c55e', 0.28);

        if (scoreRes.isFirstAttempt) {
          const unlockedAch = this.achievements.unlock('sharp_mind');
          if (unlockedAch) {
            this.sound.playAchievement();
            this.hud.showAchievementToast(unlockedAch);
          }
        }

        const bonusNote = scoreRes.duplicate
          ? ''
          : scoreRes.isFirstAttempt
          ? ` (+${scoreRes.pointsAdded} pts incl. First-Try Bonus!)`
          : ` (+${scoreRes.pointsAdded} pts)`;

        feedbackEl.textContent = `Correct!${bonusNote} ${this.activeChart.explanation}`;
        feedbackEl.className = 'chart-feedback ok';
        feedbackEl.classList.remove('hidden');

        if (this.isFinalChallengeModal) {
          this.levelManager.solveFinalMystery();
          continueBtn.textContent = 'Unlock Final Vault & Finish!';
          continueBtn.classList.remove('hidden');
        } else {
          const { newlyUnlocked } = this.levelManager.solveChart(this.activeChart.id);
          if (newlyUnlocked.length > 0) {
            const firstEv = newlyUnlocked[0];
            this.renderer.spawnBurst(firstEv.x + firstEv.w / 2, firstEv.y + firstEv.h / 2, '#facc15', 18);
          }
          continueBtn.textContent = 'Collect Unlocked Clue';
          continueBtn.classList.remove('hidden');
        }

        this._syncHUD();
      } else {
        clickedBtn.classList.remove('wrong');
        void clickedBtn.offsetWidth;
        clickedBtn.classList.add('wrong');

        this.scoring.recordWrongAnswer(this.activeChart.id);
        this.sound.playWrong();
        this.renderer.triggerFlash('#ef4444', 0.25);

        feedbackEl.textContent = 'Not quite right (-20 pts). Inspect the data labels or use Partner Hint!';
        feedbackEl.className = 'chart-feedback err';
        feedbackEl.classList.remove('hidden');
        this._syncHUD();
      }
    }

    closeChartPanel() {
      if (this.state !== GAME_STATES.CHART_INTERACTION) return;

      const wasFinalSolved =
        this.isFinalChallengeModal &&
        this.levelManager.state &&
        this.levelManager.state.finalChallenge &&
        this.levelManager.state.finalChallenge.solved;

      this.activeChart = null;
      this.isFinalChallengeModal = false;

      if (wasFinalSolved) {
        this._completeCurrentLevel();
        return;
      }

      this.setState(GAME_STATES.PLAYING);
      this._syncHUD();
    }

    _attemptCollectEvidence(ev) {
      const res = this.levelManager.collectEvidence(ev.id);
      if (!res.ok) {
        if (res.reason === 'wrong_sequence' && this.seqFeedbackCooldown <= 0) {
          this.seqFeedbackCooldown = 1.1;
          this.sound.playWrong();
          this.renderer.triggerFlash('#ef4444', 0.22);
          this.hud.showToast(
            `Wrong order! Collect Clue #${res.expectedSeq} before #${res.gotSeq}.`,
            'error',
            2600
          );
        }
        return;
      }

      this.player.triggerInvestigate();
      const scoreRes = this.scoring.recordEvidenceCollected(ev.id);
      this.sound.playClue();
      this.renderer.spawnBurst(ev.x + ev.w / 2, ev.y + ev.h / 2, '#facc15', 22);
      if (scoreRes.pointsAdded > 0) {
        this.renderer.spawnFloatingText(ev.x + ev.w / 2, ev.y - 8, `+${scoreRes.pointsAdded} CLUE`, '#facc15');
      }

      if (res.unlockedChart) {
        this.hud.showToast(`Clue found! ${res.unlockedChart.label} is now unlocked.`, 'clue', 2800);
      } else if (this.levelManager.state.exit.unlocked) {
        const exitMsg =
          this.levelManager.state.finalChallenge
            ? `All clues found! Inspect ${this.levelManager.state.exit.label}!`
            : this.levelManager.state.exit.type === 'terminal'
            ? `All sequential clues found! Activate ${this.levelManager.state.exit.label}!`
            : 'All evidence collected! Exit Door is now OPEN!';
        this.hud.showToast(exitMsg, 'success', 3200);
      } else {
        this.hud.showToast(`Collected ${ev.label}!`, 'clue', 2200);
      }

      this._syncHUD();
    }

    _attemptCollectPickup(pickup) {
      const collected = this.levelManager.collectPickup(pickup.id);
      if (!collected) return;

      this.sound.playPickup();
      this.scoring.recordPickupCollected(pickup.id);
      const cx = pickup.x + pickup.w / 2;
      const cy = pickup.y + pickup.h / 2;

      if (pickup.type === 'medkit') {
        const healed = this.player.heal(25);
        this.renderer.spawnBurst(cx, cy, '#4ade80', 14);
        this.renderer.spawnFloatingText(cx, cy - 8, `+${healed} HP`, '#4ade80');
        this.hud.showToast('Medkit collected! +25 HP & +25 pts', 'success', 2000);
      } else if (pickup.type === 'coffee') {
        this.levelManager.state.timeRemaining += 15;
        this.renderer.spawnBurst(cx, cy, '#fbbf24', 14);
        this.renderer.spawnFloatingText(cx, cy - 8, '+15s TIME', '#fbbf24');
        this.hud.showToast('Espresso Boost! +15 seconds & +25 pts', 'clue', 2000);
      } else if (pickup.type === 'shield') {
        this.player.activateShield(5.5);
        this.renderer.spawnBurst(cx, cy, '#38bdf8', 14);
        this.renderer.spawnFloatingText(cx, cy - 8, 'SHIELD 5.5s', '#38bdf8');
        this.hud.showToast('Badge Shield active for 5.5s!', 'info', 2000);
      }
      this._syncHUD();
    }

    _attemptActivateExit() {
      const levelState = this.levelManager.state;
      if (!levelState || !levelState.exit.unlocked) return;

      if (levelState.finalChallenge && !levelState.finalChallenge.solved) {
        this.openChartPanel(levelState.finalChallenge, true);
        return;
      }

      this._completeCurrentLevel();
    }

    _completeCurrentLevel() {
      const levelState = this.levelManager.state;
      if (!levelState) return;

      const completion = this.scoring.recordLevelComplete(levelState.id);
      const clues = this.levelManager.getCluesSummary();

      const newBadges = this.achievements.evaluateLevelCompletion({
        levelId: levelState.id,
        health: this.player.health,
        maxHealth: this.player.maxHealth,
        timeRemaining: levelState.timeRemaining,
        totalScore: completion.totalScore,
        completedCount: this.scoring.progress.completedLevels.length,
      });

      if (newBadges.length > 0) {
        this.sound.playAchievement();
        this.hud.showAchievementToast(newBadges[0]);
      }

      if (levelState.id >= (NS.TOTAL_LEVELS || 8)) {
        this.sound.playVictory();
        this.showFinalVictory();
        return;
      }

      this.sound.playLevelComplete();
      document.getElementById('complete-title').textContent = `Level ${levelState.id} Complete!`;
      document.getElementById('complete-message').textContent = `${levelState.title} solved!`;
      document.getElementById('complete-score').textContent = String(completion.levelScore);
      document.getElementById('complete-clues').textContent = `${clues.collected} / ${clues.total}`;
      document.getElementById('complete-time').textContent = NS.formatTime(levelState.timeRemaining);
      document.getElementById('complete-total').textContent = String(completion.totalScore);

      this.setState(GAME_STATES.LEVEL_COMPLETE);
    }

    showFinalVictory() {
      const listEl = document.getElementById('victory-levels-list');
      const totalEl = document.getElementById('victory-total-score');
      if (totalEl) totalEl.textContent = String(this.scoring.getTotalCampaignScore());

      if (listEl) {
        const levels = this.levelManager.getLevelList();
        listEl.innerHTML = levels
          .map((lvl) => {
            const best = this.scoring.getBestScore(lvl.id);
            return `
              <div class="victory-level-pill">
                <span>L${lvl.id}: ${lvl.title}</span>
                <strong>&#10004; ${best} pts</strong>
              </div>
            `;
          })
          .join('');
      }

      this.setState(GAME_STATES.FINAL_VICTORY);
    }

    _triggerGameOver(reason) {
      const clues = this.levelManager.getCluesSummary();
      this.sound.playGameOver();

      document.getElementById('gameover-reason').textContent = reason;
      document.getElementById('gameover-score').textContent = String(this.scoring.levelScore);
      document.getElementById('gameover-clues').textContent = `${clues.collected} / ${clues.total}`;
      this.setState(GAME_STATES.GAME_OVER);
    }

    _syncHUD() {
      const lvl = this.levelManager.state;
      if (!lvl) return;
      const clues = this.levelManager.getCluesSummary();
      this.hud.update({
        levelId: lvl.id,
        levelTitle: lvl.title,
        objective: this.levelManager.getCurrentObjectiveText(),
        cluesCollected: clues.collected,
        cluesTotal: clues.total,
        health: this.player.health,
        maxHealth: this.player.maxHealth,
        stamina: this.player.stamina,
        maxStamina: this.player.maxStamina,
        timeRemaining: lvl.timeRemaining,
        score: this.scoring.levelScore,
      });
    }

    _updatePlaying(dt) {
      const lvl = this.levelManager.state;
      if (!lvl) return;

      if (this.seqFeedbackCooldown > 0) {
        this.seqFeedbackCooldown = Math.max(0, this.seqFeedbackCooldown - dt);
      }

      lvl.timeRemaining -= dt;
      if (lvl.timeRemaining <= 0) {
        lvl.timeRemaining = 0;
        this._syncHUD();
        this._triggerGameOver('Time ran out before all clues were secured!');
        return;
      }

      const solidObstacles = lvl.obstacles.concat(
        lvl.charts.map((c) => ({ x: c.x, y: c.y, w: c.w, h: c.h, solid: true }))
      );
      const exitBlocksMovement =
        !lvl.exit.unlocked || (lvl.finalChallenge && !lvl.finalChallenge.solved);
      if (exitBlocksMovement) {
        solidObstacles.push({
          x: lvl.exit.x,
          y: lvl.exit.y,
          w: lvl.exit.w,
          h: lvl.exit.h,
          solid: true,
        });
      }

      this.player.update(dt, this.controls, solidObstacles, this.bounds, this.sound);

      this.levelManager.updateHazards(dt);
      const playerBox = {
        x: this.player.x + 3,
        y: this.player.y + 3,
        w: this.player.w - 6,
        h: this.player.h - 6,
      };

      // Pickups
      for (let i = 0; i < (lvl.pickups || []).length; i += 1) {
        const p = lvl.pickups[i];
        if (!p.collected && NS.Collision.rectsOverlap(playerBox, p)) {
          this._attemptCollectPickup(p);
        }
      }

      // Hazards
      for (let i = 0; i < lvl.hazards.length; i += 1) {
        const haz = lvl.hazards[i];
        if (NS.Collision.circleIntersectsRect(haz.x, haz.y, haz.r - 2, playerBox)) {
          if (this.player.takeDamage(25)) {
            this.scoring.recordHazardHit();
            this.sound.playHit();
            this.renderer.triggerFlash('#ef4444', 0.42);
            this.renderer.spawnBurst(this.player.x + this.player.w / 2, this.player.y + this.player.h / 2, '#ef4444', 14);
            this.renderer.spawnFloatingText(this.player.x + this.player.w / 2, this.player.y - 6, '-25 HP  -10 PTS', '#f87171');
            this.hud.showToast('Hit by security scanner! (-25 HP, -10 pts)', 'error', 1800);

            if (this.player.health <= 0) {
              this._syncHUD();
              this._triggerGameOver('Too many security scanner hits! Use Shift to sprint past patrol lanes.');
              return;
            }
          }
        }
      }

      // Evidence walk-over collection
      for (let i = 0; i < lvl.evidence.length; i += 1) {
        const ev = lvl.evidence[i];
        if (ev.unlocked && !ev.collected && NS.Collision.rectsOverlap(playerBox, ev)) {
          this._attemptCollectEvidence(ev);
        }
      }

      // Exit activation
      if (
        lvl.exit.unlocked &&
        (!lvl.finalChallenge || lvl.finalChallenge.solved) &&
        NS.Collision.rectsOverlap(playerBox, lvl.exit)
      ) {
        this._attemptActivateExit();
        return;
      }

      const interactables = [];
      lvl.charts.forEach((c) => {
        if (c.visible) {
          interactables.push({
            id: c.id,
            kind: 'chart',
            x: c.x,
            y: c.y,
            w: c.w,
            h: c.h,
            visible: true,
            collected: false,
            interactRadius: 76,
            ref: c,
          });
        }
      });
      lvl.evidence.forEach((ev) => {
        if (ev.unlocked && !ev.collected) {
          interactables.push({
            id: ev.id,
            kind: 'evidence',
            x: ev.x,
            y: ev.y,
            w: ev.w,
            h: ev.h,
            visible: true,
            collected: false,
            interactRadius: 62,
            ref: ev,
          });
        }
      });
      if (lvl.exit.unlocked) {
        interactables.push({
          id: '__exit__',
          kind: 'exit',
          x: lvl.exit.x,
          y: lvl.exit.y,
          w: lvl.exit.w,
          h: lvl.exit.h,
          visible: true,
          collected: false,
          interactRadius: 84,
          ref: lvl.exit,
        });
      }

      this.nearestInteractable = NS.Collision.findNearestInteractable(this.player, interactables, 76);
      this._syncHUD();
    }

    _startVictoryConfetti() {
      const canvas = document.getElementById('victory-confetti');
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      const colors = ['#facc15', '#38bdf8', '#4ade80', '#f472b6', '#a78bfa'];
      const pieces = Array.from({ length: 70 }, () => ({
        x: Math.random() * canvas.width,
        y: Math.random() * canvas.height - canvas.height,
        w: 6 + Math.random() * 6,
        h: 4 + Math.random() * 6,
        vy: 55 + Math.random() * 90,
        vx: (Math.random() - 0.5) * 40,
        rot: Math.random() * Math.PI * 2,
        vrot: (Math.random() - 0.5) * 4,
        color: colors[Math.floor(Math.random() * colors.length)],
      }));

      let last = performance.now();
      const tick = (now) => {
        if (this.state !== GAME_STATES.FINAL_VICTORY) return;
        const dt = Math.min(0.05, (now - last) / 1000);
        last = now;
        ctx.clearRect(0, 0, canvas.width, canvas.height);

        pieces.forEach((p) => {
          p.x += p.vx * dt;
          p.y += p.vy * dt;
          p.rot += p.vrot * dt;
          if (p.y > canvas.height + 20) {
            p.y = -15;
            p.x = Math.random() * canvas.width;
          }
          ctx.save();
          ctx.translate(p.x, p.y);
          ctx.rotate(p.rot);
          ctx.fillStyle = p.color;
          ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
          ctx.restore();
        });

        this.confettiRaf = requestAnimationFrame(tick);
      };
      this.confettiRaf = requestAnimationFrame(tick);
    }

    startLoop() {
      this.lastFrameTime = performance.now();
      const loop = (now) => {
        const dt = Math.min(0.05, Math.max(0, (now - this.lastFrameTime) / 1000));
        this.lastFrameTime = now;

        if (this.state === GAME_STATES.PLAYING) {
          this._updatePlaying(dt);
        }

        this.renderer.updateEffects(dt);

        if (this.levelManager.state) {
          const priorityTarget = this.levelManager.getPriorityTarget();
          this.renderer.drawScene(
            this.levelManager.state,
            this.player,
            this.nearestInteractable,
            priorityTarget
          );
        }

        this.rafId = requestAnimationFrame(loop);
      };

      this.rafId = requestAnimationFrame(loop);
    }
  }

  NS.GAME_STATES = GAME_STATES;
  NS.DataDetectiveGame = DataDetectiveGame;

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = { GAME_STATES, DataDetectiveGame };
  }
})(typeof window !== 'undefined' ? window : globalThis);

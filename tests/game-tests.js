(function (root) {
  'use strict';

  const isNode = typeof module !== 'undefined' && module.exports && typeof window === 'undefined';

  let NS;
  if (isNode) {
    const path = require('path');
    const scoring = require(path.join(__dirname, '..', 'js', 'scoring.js'));
    const achievements = require(path.join(__dirname, '..', 'js', 'achievements.js'));
    const collision = require(path.join(__dirname, '..', 'js', 'collision.js'));
    const levelMgr = require(path.join(__dirname, '..', 'js', 'levelManager.js'));
    require(path.join(__dirname, '..', 'js', 'levels', 'level1.js'));
    require(path.join(__dirname, '..', 'js', 'levels', 'level2.js'));
    require(path.join(__dirname, '..', 'js', 'levels', 'level3.js'));
    require(path.join(__dirname, '..', 'js', 'levels', 'level4.js'));
    require(path.join(__dirname, '..', 'js', 'levels', 'level5.js'));
    require(path.join(__dirname, '..', 'js', 'levels', 'level6.js'));
    require(path.join(__dirname, '..', 'js', 'levels', 'level7.js'));
    require(path.join(__dirname, '..', 'js', 'levels', 'level8.js'));
    NS = globalThis.DataDetective;
    NS.ScoringSystem = scoring.ScoringSystem;
    NS.TOTAL_LEVELS = scoring.TOTAL_LEVELS;
    NS.AchievementSystem = achievements.AchievementSystem;
    NS.Collision = collision;
    NS.LevelManager = levelMgr.LevelManager;
  } else {
    NS = root.DataDetective;
  }

  function createMemoryStorage() {
    const map = {};
    return {
      getItem: (k) => (k in map ? map[k] : null),
      setItem: (k, v) => {
        map[k] = String(v);
      },
    };
  }

  function assert(condition, message) {
    if (!condition) {
      throw new Error(`Assertion failed: ${message}`);
    }
  }

  function runAllTests() {
    const results = [];
    const test = (name, fn) => {
      try {
        fn();
        results.push({ name, passed: true });
      } catch (err) {
        results.push({ name, passed: false, error: err.message });
      }
    };

    test('Scoring awards +150 on first-attempt correct answer and prevents duplicates', () => {
      const scoring = new NS.ScoringSystem(createMemoryStorage());
      const r1 = scoring.recordCorrectAnswer('c1');
      assert(r1.pointsAdded === 150 && r1.isFirstAttempt, 'Expected +150 first attempt');
      const r2 = scoring.recordCorrectAnswer('c1');
      assert(r2.pointsAdded === 0 && r2.duplicate, 'Duplicate correct answer must award 0');
      assert(scoring.levelScore === 150, 'Score should remain 150');
    });

    test('Scoring deducts -20 on wrong answer and removes first-try bonus', () => {
      const scoring = new NS.ScoringSystem(createMemoryStorage());
      scoring.recordCorrectAnswer('c1'); // 150
      scoring.recordWrongAnswer('c2'); // 130
      const r2 = scoring.recordCorrectAnswer('c2'); // +100 -> 230
      assert(r2.pointsAdded === 100 && !r2.isFirstAttempt, 'Expected +100 without bonus');
      assert(scoring.levelScore === 230, 'Expected total 230');
    });

    test('Scoring grants 1st hint free per level and deducts -10 on subsequent hints', () => {
      const scoring = new NS.ScoringSystem(createMemoryStorage());
      scoring.recordCorrectAnswer('c1'); // 150
      const h1 = scoring.recordHintUsed();
      assert(h1.isFree && h1.pointsDelta === 0, 'First hint must be free');
      const h2 = scoring.recordHintUsed();
      assert(!h2.isFree && h2.pointsDelta === -10, 'Second hint must cost -10');
      assert(scoring.levelScore === 140, 'Expected score 140');
    });

    test('Scoring clamps at 0 and awards +50 evidence, +25 pickup, & +200 level clear once', () => {
      const scoring = new NS.ScoringSystem(createMemoryStorage());
      scoring.recordHazardHit();
      assert(scoring.levelScore === 0, 'Score should clamp at 0');
      scoring.recordEvidenceCollected('e1');
      scoring.recordEvidenceCollected('e1');
      scoring.recordPickupCollected('p1');
      scoring.recordPickupCollected('p1');
      assert(scoring.levelScore === 75, 'Evidence +50 and pickup +25 once each');
      scoring.recordLevelComplete(1);
      scoring.recordLevelComplete(1);
      assert(scoring.levelScore === 275, 'Level complete should award +200 once');
    });

    test('Level progression unlocks sequentially across all 8 levels', () => {
      const scoring = new NS.ScoringSystem(createMemoryStorage());
      assert(scoring.isLevelUnlocked(1) === true, 'Level 1 unlocked initially');
      for (let i = 2; i <= 8; i += 1) {
        assert(scoring.isLevelUnlocked(i) === false, `Level ${i} locked initially`);
      }

      for (let i = 1; i <= 7; i += 1) {
        scoring.recordLevelComplete(i);
        assert(scoring.isLevelUnlocked(i + 1) === true, `Level ${i + 1} unlocked after Level ${i}`);
      }
      scoring.recordLevelComplete(8);
      assert(scoring.isLevelCompleted(8) === true, 'Level 8 marked completed');
    });

    test('AchievementSystem unlocks badges and avoids duplicate triggers', () => {
      const ach = new NS.AchievementSystem(createMemoryStorage());
      const first = ach.unlock('sharp_mind');
      assert(first && first.id === 'sharp_mind', 'First unlock returns badge');
      const dup = ach.unlock('sharp_mind');
      assert(dup === null, 'Duplicate unlock returns null');

      const endBadges = ach.evaluateLevelCompletion({
        levelId: 8,
        health: 100,
        maxHealth: 100,
        timeRemaining: 75,
        totalScore: 2000,
        completedCount: 8,
      });
      assert(endBadges.some((b) => b.id === 'grand_detective'), 'Grand detective unlocked');
      assert(endBadges.some((b) => b.id === 'untouchable'), 'Untouchable unlocked');
      assert(endBadges.some((b) => b.id === 'speed_reader'), 'Speed reader unlocked');
    });

    test('Collision resolves wall sliding and boundary clamping', () => {
      const bounds = { x: 24, y: 24, w: 912, h: 512 };
      const obstacles = [{ x: 100, y: 100, w: 40, h: 80, solid: true }];
      const entity = { x: 65, y: 110, w: 30, h: 34 };
      NS.Collision.resolveEntityMovement(entity, 20, 10, obstacles, bounds);
      assert(entity.x === 70, `Expected x=70 against obstacle, got ${entity.x}`);
      assert(entity.y === 120, `Expected y=120 vertical slide, got ${entity.y}`);

      NS.Collision.resolveEntityMovement(entity, -200, 0, obstacles, bounds);
      assert(entity.x === 24, 'Expected clamping at left wall x=24');
    });

    test('Level 1 enforces two-step progression and exact answers', () => {
      const lm = new NS.LevelManager(NS.LEVELS);
      const s = lm.loadLevel(1);
      assert(s.charts[0].correctAnswer === 'Ben', 'L1 chart 1 answer must be Ben');
      assert(s.charts[1].correctAnswer === 'Player C', 'L1 chart 2 answer must be Player C');
      lm.solveChart('l1_chart1');
      const ev1 = lm.collectEvidence('l1_ev1');
      assert(ev1.ok && ev1.unlockedChart && ev1.unlockedChart.id === 'l1_chart2', 'Collecting ev1 unlocks chart 2');
      lm.solveChart('l1_chart2');
      lm.collectEvidence('l1_ev2');
      assert(s.exit.unlocked === true, 'Exit unlocks after both clues');
    });

    test('Levels 2, 3, and 4 validate exact answers and sequential/final mechanics', () => {
      const lm = new NS.LevelManager(NS.LEVELS);
      const s2 = lm.loadLevel(2);
      assert(s2.charts[0].correctAnswer === 'Library', 'L2 chart 1');
      assert(s2.charts[1].correctAnswer === 'Team A (30 packages)', 'L2 chart 2');

      const s3 = lm.loadLevel(3);
      assert(s3.charts[0].correctAnswer === 'Friday', 'L3 chart 1');
      assert(s3.charts[1].correctAnswer === 'They increased every day', 'L3 chart 2');
      lm.solveChart('l3_chart1');
      lm.solveChart('l3_chart2');
      const bad = lm.collectEvidence('l3_ev2');
      assert(!bad.ok && bad.reason === 'wrong_sequence', 'L3 enforces 1->2->3 order');
      assert(lm.collectEvidence('l3_ev1').ok && lm.collectEvidence('l3_ev2').ok && lm.collectEvidence('l3_ev3').ok, 'L3 sequential collect');

      const s4 = lm.loadLevel(4);
      assert(s4.charts[0].correctAnswer === 'Detective B', 'L4 Bar');
      assert(s4.charts[1].correctAnswer === 'Photographs', 'L4 Pie');
      assert(s4.charts[2].correctAnswer === 'May', 'L4 Line');
      assert(s4.finalChallenge.correctAnswer === 'Detective Headquarters', 'L4 Master Mystery');
    });

    test('Levels 5, 6, 7, and 8 load cleanly and validate new chart answers & pickups', () => {
      const lm = new NS.LevelManager(NS.LEVELS);

      const s5 = lm.loadLevel(5);
      assert(s5.charts[0].correctAnswer === 'Finance', 'L5 Horizontal Bar');
      assert(s5.charts[1].correctAnswer === '18', 'L5 Numerical difference');
      assert(s5.charts[2].correctAnswer === 'Partner API & Guest Wi-Fi', 'L5 Pie combination');
      assert(s5.pickups.length === 2, 'L5 has pickups');

      const s6 = lm.loadLevel(6);
      assert(s6.charts[0].correctAnswer === 'Weekly', 'L6 Donut');
      assert(s6.charts[1].correctAnswer === 'South Local (90%)', 'L6 Grouped');
      assert(s6.charts[2].correctAnswer === '8 AM to 10 AM', 'L6 Line drop');
      lm.solveChart('l6_chart1');
      lm.solveChart('l6_chart2');
      lm.solveChart('l6_chart3');
      assert(!lm.collectEvidence('l6_ev3').ok, 'L6 sequential check');
      assert(lm.collectEvidence('l6_ev1').ok && lm.collectEvidence('l6_ev2').ok && lm.collectEvidence('l6_ev3').ok, 'L6 clues 1->2->3');
      assert(s6.exit.unlocked === true, 'L6 gate unlocked');

      const s7 = lm.loadLevel(7);
      assert(s7.charts[0].correctAnswer === 'Day 2', 'L7 Multi-Line crossover');
      assert(s7.charts[1].correctAnswer === '50 kWh', 'L7 Mean calculation');
      assert(s7.charts[2].correctAnswer === 'Week 3', 'L7 Multi-Line intersection');

      const s8 = lm.loadLevel(8);
      assert(s8.charts[0].correctAnswer === 'Mercer', 'L8 Horizontal Bar');
      assert(s8.charts[1].correctAnswer === 'London', 'L8 Donut');
      assert(s8.charts[2].correctAnswer === '12 AM', 'L8 Multi-Line peak');
      assert(s8.finalChallenge.correctAnswer === 'Mercer Holdings – London Penthouse (12 AM)', 'L8 Grand Finale');
      lm.solveFinalMystery();
      assert(s8.finalChallenge.solved === true, 'L8 mystery solved');
    });

    test('All 8 levels have obstruction-free spawns, valid chart options, hints, and priority targets', () => {
      const lm = new NS.LevelManager(NS.LEVELS);
      assert(lm.getLevelList().length === 8, 'Expected 8 levels');
      [1, 2, 3, 4, 5, 6, 7, 8].forEach((id) => {
        const s = lm.loadLevel(id);
        const spawnBox = { x: s.spawn.x, y: s.spawn.y, w: 30, h: 34 };
        s.obstacles.forEach((o) => {
          assert(!NS.Collision.rectsOverlap(spawnBox, o), `L${id} spawn overlaps obstacle ${o.label}`);
        });
        s.charts.forEach((c) => {
          assert(!NS.Collision.rectsOverlap(spawnBox, c), `L${id} spawn overlaps chart ${c.id}`);
          assert(c.options.includes(c.correctAnswer), `L${id} chart ${c.id} correctAnswer missing from options`);
          assert(typeof c.hint === 'string' && c.hint.length > 5, `L${id} chart ${c.id} missing hint`);
        });
        const target = lm.getPriorityTarget();
        assert(target && typeof target.x === 'number', `L${id} should provide priority compass target`);
      });
    });

    return results;
  }

  if (isNode) {
    const results = runAllTests();
    const failed = results.filter((r) => !r.passed);
    results.forEach((r) => {
      console.log(`${r.passed ? '[PASS]' : '[FAIL]'} ${r.name}${r.error ? ' -> ' + r.error : ''}`);
    });
    console.log(`\nSummary: ${results.length - failed.length}/${results.length} tests passed.`);
    process.exit(failed.length > 0 ? 1 : 0);
  } else {
    NS.runAllTests = runAllTests;
  }
})(typeof window !== 'undefined' ? window : globalThis);

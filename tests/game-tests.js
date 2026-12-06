(function (root) {
  'use strict';

  const isNode = typeof module !== 'undefined' && module.exports && typeof window === 'undefined';

  let NS;
  if (isNode) {
    const path = require('path');
    const scoring = require(path.join(__dirname, '..', 'js', 'scoring.js'));
    const collision = require(path.join(__dirname, '..', 'js', 'collision.js'));
    const levelMgr = require(path.join(__dirname, '..', 'js', 'levelManager.js'));
    require(path.join(__dirname, '..', 'js', 'levels', 'level1.js'));
    require(path.join(__dirname, '..', 'js', 'levels', 'level2.js'));
    require(path.join(__dirname, '..', 'js', 'levels', 'level3.js'));
    require(path.join(__dirname, '..', 'js', 'levels', 'level4.js'));
    NS = globalThis.DataDetective;
    NS.ScoringSystem = scoring.ScoringSystem;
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
      const r2 = scoring.recordCorrectAnswer('c2'); // +100 (no bonus) -> 230
      assert(r2.pointsAdded === 100 && !r2.isFirstAttempt, 'Expected +100 without bonus');
      assert(scoring.levelScore === 230, 'Expected total 230');
    });

    test('Scoring clamps at 0 and awards +50 evidence & +200 level clear once', () => {
      const scoring = new NS.ScoringSystem(createMemoryStorage());
      scoring.recordHazardHit();
      assert(scoring.levelScore === 0, 'Score should clamp at 0');
      scoring.recordEvidenceCollected('e1');
      scoring.recordEvidenceCollected('e1'); // duplicate ignored
      assert(scoring.levelScore === 50, 'Evidence should award +50 once');
      scoring.recordLevelComplete(1);
      scoring.recordLevelComplete(1); // duplicate ignored
      assert(scoring.levelScore === 250, 'Level complete should award +200 once');
    });

    test('Level progression unlocks sequentially and blocks locked levels', () => {
      const scoring = new NS.ScoringSystem(createMemoryStorage());
      assert(scoring.isLevelUnlocked(1) === true, 'Level 1 unlocked initially');
      assert(scoring.isLevelUnlocked(2) === false, 'Level 2 locked initially');
      assert(scoring.isLevelUnlocked(3) === false, 'Level 3 locked initially');
      assert(scoring.isLevelUnlocked(4) === false, 'Level 4 locked initially');

      scoring.recordLevelComplete(1);
      assert(scoring.isLevelUnlocked(2) === true, 'Level 2 unlocked after Level 1');
      assert(scoring.isLevelUnlocked(3) === false, 'Level 3 still locked');

      scoring.recordLevelComplete(2);
      scoring.recordLevelComplete(3);
      scoring.recordLevelComplete(4);
      assert(scoring.isLevelCompleted(4) === true, 'Level 4 marked completed');
    });

    test('Collision resolves wall sliding and boundary clamping', () => {
      const bounds = { x: 24, y: 24, w: 912, h: 512 };
      const obstacles = [{ x: 100, y: 100, w: 40, h: 80, solid: true }];
      const entity = { x: 65, y: 110, w: 30, h: 34 };
      // Move right 20px into obstacle at x=100 -> clamped at x=70
      NS.Collision.resolveEntityMovement(entity, 20, 10, obstacles, bounds);
      assert(entity.x === 70, `Expected x=70 against obstacle, got ${entity.x}`);
      assert(entity.y === 120, `Expected y=120 vertical slide, got ${entity.y}`);

      // Clamp left bound
      NS.Collision.resolveEntityMovement(entity, -200, 0, obstacles, bounds);
      assert(entity.x === 24, 'Expected clamping at left wall x=24');
    });

    test('Level 1 enforces two-step progression and exact answers', () => {
      const lm = new NS.LevelManager(NS.LEVELS);
      const s = lm.loadLevel(1);
      assert(s.charts[0].correctAnswer === 'Ben', 'L1 chart 1 answer must be Ben');
      assert(s.charts[1].correctAnswer === 'Player C', 'L1 chart 2 answer must be Player C');
      assert(s.charts[0].visible === true && s.charts[1].visible === false, 'L1 chart 2 starts locked');

      lm.solveChart('l1_chart1');
      const ev1 = lm.collectEvidence('l1_ev1');
      assert(ev1.ok && ev1.unlockedChart && ev1.unlockedChart.id === 'l1_chart2', 'Collecting ev1 unlocks chart 2');
      assert(s.exit.unlocked === false, 'Exit stays locked before step 2');

      lm.solveChart('l1_chart2');
      lm.collectEvidence('l1_ev2');
      assert(s.exit.unlocked === true, 'Exit unlocks after both clues');
    });

    test('Level 2 supports dual simultaneous targets and exact answers', () => {
      const lm = new NS.LevelManager(NS.LEVELS);
      const s = lm.loadLevel(2);
      assert(s.charts[0].correctAnswer === 'Library', 'L2 chart 1 answer must be Library');
      assert(s.charts[1].correctAnswer === 'Team A (30 packages)', 'L2 chart 2 answer must be Team A (30 packages)');
      assert(s.hazards.length >= 2, 'L2 should have moving hazards');

      lm.solveChart('l2_chart1');
      lm.collectEvidence('l2_ev1');
      assert(s.exit.unlocked === false, 'Exit stays locked until both targets completed');
      lm.solveChart('l2_chart2');
      lm.collectEvidence('l2_ev2');
      assert(s.exit.unlocked === true, 'Exit opens after both evidence samples');
    });

    test('Level 3 enforces sequential clue order (1 -> 2 -> 3) without softlocking', () => {
      const lm = new NS.LevelManager(NS.LEVELS);
      const s = lm.loadLevel(3);
      assert(s.charts[0].correctAnswer === 'Friday', 'L3 chart 1 answer must be Friday');
      assert(s.charts[1].correctAnswer === 'They increased every day', 'L3 chart 2 answer must be They increased every day');

      lm.solveChart('l3_chart1');
      lm.solveChart('l3_chart2');

      // Out of order attempt must fail gracefully
      const bad = lm.collectEvidence('l3_ev2');
      assert(!bad.ok && bad.reason === 'wrong_sequence' && bad.expectedSeq === 1, 'Expected wrong_sequence for #2 before #1');

      assert(lm.collectEvidence('l3_ev1').ok, 'Collect #1');
      assert(lm.collectEvidence('l3_ev2').ok, 'Collect #2');
      assert(lm.collectEvidence('l3_ev3').ok, 'Collect #3');
      assert(s.exit.unlocked === true, 'Central terminal unlocks after 1->2->3');
    });

    test('Level 4 validates Bar, Pie, Line, and Master Mystery final deduction', () => {
      const lm = new NS.LevelManager(NS.LEVELS);
      const s = lm.loadLevel(4);
      assert(s.charts[0].correctAnswer === 'Detective B', 'L4 Bar answer must be Detective B');
      assert(s.charts[1].correctAnswer === 'Photographs', 'L4 Pie answer must be Photographs');
      assert(s.charts[2].correctAnswer === 'May', 'L4 Line answer must be May');
      assert(s.finalChallenge.correctAnswer === 'Detective Headquarters', 'L4 Master Mystery answer must be Detective Headquarters');

      lm.solveChart('l4_chart1');
      lm.solveChart('l4_chart2');
      lm.solveChart('l4_chart3');
      lm.collectEvidence('l4_ev1');
      lm.collectEvidence('l4_ev2');
      lm.collectEvidence('l4_ev3');
      assert(s.exit.unlocked === true, 'Vault accessible after 3 clues');
      assert(s.finalChallenge.solved === false, 'Master Mystery still unsolved');
      lm.solveFinalMystery();
      assert(s.finalChallenge.solved === true, 'Master Mystery solved');
    });

    test('All 4 levels have obstruction-free player spawns and valid chart options', () => {
      const lm = new NS.LevelManager(NS.LEVELS);
      [1, 2, 3, 4].forEach((id) => {
        const s = lm.loadLevel(id);
        const spawnBox = { x: s.spawn.x, y: s.spawn.y, w: 30, h: 34 };
        s.obstacles.forEach((o) => {
          assert(!NS.Collision.rectsOverlap(spawnBox, o), `L${id} spawn overlaps obstacle ${o.label}`);
        });
        s.charts.forEach((c) => {
          assert(!NS.Collision.rectsOverlap(spawnBox, c), `L${id} spawn overlaps chart ${c.id}`);
          assert(c.options.includes(c.correctAnswer), `L${id} chart ${c.id} correctAnswer missing from options`);
        });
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

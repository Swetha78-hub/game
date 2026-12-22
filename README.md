# Data Detective – 2D Educational Puzzle Game (v2)

**Data Detective** is a single-screen 2D HTML5 Canvas educational puzzle-adventure game across **8 progressive investigation levels**, teaching players how to interpret bar charts, horizontal bar charts, grouped comparative charts, line & multi-line charts, pie charts, donut charts, numerical differences, and averages.

---

## What's New in v2

- **4 Brand-New Levels (8 Levels Total):** Cyber Security Vault, Underground Metro Hub, Weather Observatory, and the Syndicate Skyline Tower Finale.
- **New Chart Visualizations & Tools:** Horizontal Bar, Donut, and Dual Multi-Line charts, interactive mouse hover tooltips, and a **Data Table** toggle inside every chart terminal.
- **Field Mechanics & Power-Ups:** Sprint (`Shift` / mobile Sprint button) with stamina meter, **Medkit** (`+25 HP`), **Espresso Boost** (`+15s`), **Badge Shield** (`5.5s` hazard immunity), and a toggleable **Radar Minimap** (`M`).
- **Built-In Help & Deduction Suite:**
  - **Compass Hint (`H`):** Directional arrow & beacon pointing to your next priority objective.
  - **Partner Hint:** Tailored educational hint inside every chart modal (first hint per level is free).
  - **Field Guide & Case Journal (`J` / `?`):** 4-tab modal with Controls & Gear, Chart Reading Manual, live Case Journal, and Detective Rank & Achievements (8 unlockable badges).

---

## Game Controls

| Action | Desktop | Mobile / Touch |
| :--- | :--- | :--- |
| **Move Detective** | `WASD` or `Arrow Keys` | On-screen D-Pad |
| **Sprint** | Hold `Shift` | Hold `SPRINT` pill |
| **Inspect / Collect** | `E`, `Space`, or click nearby object | `INSPECT` button |
| **Quick Answer (Chart)** | `1` – `4` or Mouse click | Tap option button |
| **Compass / Chart Hint** | `H` | HUD Compass / Partner Hint button |
| **Case Journal & Guide** | `J` | HUD `?` button |
| **Toggle Radar Minimap** | `M` | HUD Map button |
| **Pause / Close** | `Esc` or `P` | HUD Pause / Close button |

---

## All 8 Levels

1. **Level 1 – The First Clue** (*Easy to Medium*, `120s`): Two-step bar charts (*Books Read*, *Stars Collected*).
2. **Level 2 – The Double Investigation** (*Medium*, `150s`): Simultaneous bar & grouped comparative charts with moving security scanners.
3. **Level 3 – The Trend Detective** (*Medium to Hard*, `180s`): Line charts and sequential clue order (`#1 -> #2 -> #3`).
4. **Level 4 – The Final Data Mystery** (*Hard*, `240s`): Bar, Pie, and Line synthesis at Detective Headquarters Vault.
5. **Level 5 – The Cyber Audit** (*Hard*, `180s`): Horizontal Bar, subtraction difference, and Pie combination in the Cyber Vault.
6. **Level 6 – The Metro Transit Mystery** (*Hard*, `200s`): Donut chart, grouped percentages, sharpest line drop, and sequential turnstile clues.
7. **Level 7 – The Climate Anomaly** (*Very Hard*, `210s`): Multi-line crossover, mean/average calculation, and line intersection.
8. **Level 8 – The Grand Syndicate Finale** (*Master*, `270s`): Horizontal Bar, Donut, Multi-Line spike, and the Grand Syndicate Master Vault deduction.

---

## How to Run Locally & Run Tests

- **Play Game:** Open `index.html` directly in any modern browser, or serve locally:
  ```powershell
  python -m http.server 8080
  ```
- **Run Automated Tests:** Open `tests/test-runner.html` in a browser, or run:
  ```powershell
  node tests/game-tests.js
  ```

---

## Project Structure

```text
data-detective/
├── index.html
├── README.md
├── LICENSE
├── .gitignore
├── css/
│   └── style.css
├── js/
│   ├── main.js
│   ├── game.js
│   ├── player.js
│   ├── controls.js
│   ├── collision.js
│   ├── levelManager.js
│   ├── chartSystem.js
│   ├── helpSystem.js
│   ├── achievements.js
│   ├── scoring.js
│   ├── hud.js
│   ├── audio.js
│   ├── renderer.js
│   └── levels/
│       ├── level1.js ... level8.js
└── tests/
    ├── game-tests.js
    └── test-runner.html
```

---

## License

MIT License — see [LICENSE](LICENSE).

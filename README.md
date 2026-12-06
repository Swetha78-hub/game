# Data Detective – 2D Educational Puzzle Game

**Data Detective** is a single-screen 2D HTML5 Canvas educational puzzle-adventure game where players step into the shoes of a detective to interpret bar charts, comparative charts, line charts, and pie charts, uncover hidden evidence clues, dodge security hazards, and solve a four-level investigation mystery.

---

## Game Objectives & Learning Outcomes

- Read and interpret **bar charts** to compare quantities and identify maximum/minimum values.
- Analyze **comparative grouped bar charts** by summing multi-day totals.
- Interpret **line charts** to detect peak values and recognize upward/downward **trends**.
- Read **pie charts** and match percentage slices to evidence categories.
- Combine multiple pieces of chart-derived evidence to solve a logical **Master Mystery** deduction.

---

## Features

- **4 Complete Playable Levels** with unique room themes, obstacles, moving security hazards, and progressively challenging data visualizations.
- **Centralized Game State System**: `MAIN_MENU`, `LEVEL_SELECT`, `PLAYING`, `PAUSED`, `CHART_INTERACTION`, `LEVEL_COMPLETE`, `GAME_OVER`, and `FINAL_VICTORY`.
- **Interactive Chart Panel**: Animated Canvas-rendered bar, grouped bar, line, and pie charts with clear labels, instant feedback, retry support, and anti-movement/hazard pause protection while answering.
- **HUD & Scoring System**: Live level indicator, current objective tracker, clue counter, health bar, countdown timer, and persistent best scores & level unlocks via `localStorage`.
- **Synthesized Web Audio SFX & Music**: Sound effects for footsteps, inspecting, clue discovery, correct/incorrect answers, hazard hits, level completion, game over, and victory—with full mute toggle.
- **Desktop & Mobile Ready**: Keyboard (`WASD` / `Arrow Keys`, `E` / `Space`, `Esc`), mouse interactions, and responsive on-screen touch D-pad + Inspect button.

---

## Technology Stack

- **HTML5** & **HTML5 Canvas API**
- **CSS3** (responsive flexbox/grid layout, custom HUD & modals)
- **Vanilla JavaScript** (zero external frameworks or build steps)
- **Web Audio API** (synthesized retro-detective sound effects and ambient loop)

---

## Project Structure

```text
data-detective/
├── index.html               # Single-screen game shell, HUD, and state overlays
├── README.md                # Project documentation
├── LICENSE                  # MIT License
├── .gitignore               # Git ignore rules
├── css/
│   └── style.css            # Responsive styling, HUD, modals, and mobile controls
├── js/
│   ├── main.js              # Application entry point
│   ├── game.js              # Centralized state machine and requestAnimationFrame loop
│   ├── player.js            # Detective character sprite, animations, and health
│   ├── controls.js          # Keyboard and mobile touch input handler
│   ├── collision.js         # AABB / circle collision detection and wall sliding
│   ├── levelManager.js      # Runtime level loader, hazard patrol, and clue progression
│   ├── chartSystem.js       # Animated Canvas renderer for bar, grouped bar, line, and pie charts
│   ├── scoring.js           # Scoring rules, duplicate protection, and localStorage persistence
│   ├── hud.js               # HUD updates, timer formatting, and toast notifications
│   ├── audio.js             # Web Audio API sound effects and background music
│   ├── renderer.js          # 2D room environment, stations, clues, hazards, and particles
│   └── levels/
│       ├── level1.js        # Level 1 – The First Clue
│       ├── level2.js        # Level 2 – The Double Investigation
│       ├── level3.js        # Level 3 – The Trend Detective
│       └── level4.js        # Level 4 – The Final Data Mystery
└── tests/
    ├── game-tests.js        # Automated unit & integration tests (Node + Browser)
    └── test-runner.html     # Zero-dependency browser test runner
```

---

## How to Run the Game Locally

No build tools, package managers, or dependencies are required.

### Option 1: Open Directly in a Browser
1. Download or clone the repository.
2. Double-click `index.html` (or open it in Chrome, Edge, Firefox, or Safari).

### Option 2: Run with a Local Static Server (Recommended)
Using Python:
```bash
python -m http.server 8080
```
Or using Node.js:
```bash
npx serve .
```
Then open `http://localhost:8080` in your browser.

---

## Game Controls

| Action | Desktop | Mobile / Touch |
| :--- | :--- | :--- |
| **Move Detective** | `WASD` or `Arrow Keys` | On-screen D-Pad |
| **Inspect / Collect** | `E`, `Space`, or click nearby object | On-screen `INSPECT` button |
| **Select Chart Answer** | Mouse click / tap | Tap option button |
| **Pause / Close Panel** | `Esc` or `P` | HUD Pause / Close button |

---

## Level Overview

1. **Level 1 – The First Clue** (*Easy to Medium*, `120s`)
   - Two-step bar chart tutorial in the Precinct Training Room.
   - Chart 1: *Books Read by Students* (`Ben` – 8 books).
   - Chart 2: *Stars Collected by Players* (`Player C` – 2 stars).
2. **Level 2 – The Double Investigation** (*Medium*, `150s`)
   - Forensic Laboratory with two simultaneously active charts and moving security scanners.
   - Target 1: *Visitors by City Location* (`Library` – 35 visitors).
   - Target 2: *Packages Delivered Over Two Days* (`Team A` – 30 total packages).
3. **Level 3 – The Trend Detective** (*Medium to Hard*, `180s`)
   - City Investigation Archive featuring line charts, patrol hazards, and sequential evidence collection (`#1 -> #2 -> #3`).
   - Challenge 1: *Weekly Rainfall Measurements* (`Friday` – 25 mm).
   - Challenge 2: *Science Exhibition Visitors* (`They increased every day`).
   - Collect clues in exact order (`#1 -> #2 -> #3`) to unlock the Central Investigation Terminal.
4. **Level 4 – The Final Data Mystery** (*Hard*, `240s`)
   - Detective Headquarters combining **Bar**, **Pie**, and **Line** charts plus moving HQ sweepers:
     - Bar Chart: *Cases Solved by Detectives* (`Detective B` – 18 cases).
     - Pie Chart: *Distribution of Collected Evidence* (`Photographs` – 30%).
     - Line Chart: *Monthly Temperature Data* (`May` – 30°C).
   - Combine all three verified findings at the **Final Vault** to deduce the missing master evidence location (`Detective Headquarters`) and trigger the Final Victory screen.

---

## Scoring System

| Event | Points |
| :--- | :--- |
| Correct chart answer | **+100 pts** |
| First-attempt bonus | **+50 pts** |
| Evidence clue collected | **+50 pts** |
| Level completed | **+200 pts** |
| Incorrect answer | **-20 pts** |
| Security scanner collision | **-10 pts** (and -25 HP) |

Scores are clamped at `0` minimum and cannot be farmed repeatedly for already-solved objectives.

---

## Running Tests

- **Browser:** Open `tests/test-runner.html` in any modern browser to view live pass/fail test results.
- **Node.js:** Run:
  ```bash
  node tests/game-tests.js
  ```

---

## License

This project is licensed under the MIT License — see [LICENSE](LICENSE) for details.

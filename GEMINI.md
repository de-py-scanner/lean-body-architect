# Lean Body Architect (v1.0.0)

Local-First Body Recomposition & Nutrition Web App built on the architecture of **Dog Crap Workout Tracker**.

## Stack
- React 19 + Vite + Tailwind CSS 3.4 (Dark Mode) + Recharts + Vitest
- LocalStorage persistence (`src/utils/storage.js`)
- 2-Way Cloud Sync via Google Drive / Google Sheets (`google-drive-sync.gs`, `src/utils/cloudSync.js`)
- Open Food Facts API client with local cache (`src/utils/openFoodFacts.js`)

## Core Engines
- `src/utils/tdeeEngine.js`: FFM, Katch-McArdle + Cunningham averaged BMR, Raw PAL vs. calibrated Real-World TDEE, NEAT 10k-step coupling, relative SMM / insulin sensitivity.
- `src/utils/somatotypes.js`: Modular somatotype registry (v1.0: Powerhouse Meso-Endomorph; v2.0+: Mesomorph, Endomorph, Ectomorph).
- `src/utils/coachingEngine.js`: Phase modes (`lean_bulk`, `cut`, `mini_cut` with 28-day hard limit & `>= +500 kcal` block), 3-tier macro priority system, and 5 If-Then coaching rules.
- `src/utils/progressAggregator.js`: Day, Week (with compensation check), and Year tabular aggregations.

## Commands
```bash
npm install
npm run dev
npm test
npm run build
```

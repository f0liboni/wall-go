# WALL GO

A minimalist, wooden-tabletop web implementation of **Wall Go** for **2 players** (inspired by the strategy game featured in *The Devil's Plan*), built with React, TypeScript, and Vite.

## Features

- **Wooden 7×7 Board (`A–G`, `1–7`)**: Warm walnut & maple board styling with carved wall grooves, painted wooden pawns (Terracotta vs. Indigo), and real-time tinted territory visualization.
- **Tablet-First, Single-Viewport Layout**: Automatically scales to fit **100% inside the screen with zero scrolling** in both tablet portrait and landscape orientations (as well as desktop and mobile), with generous touch targets for walls.
- **2-Player Game Modes**:
  - **1 vs AI** with 3 difficulty levels (**Easy**, **Medium**, and **Hard** featuring 2-ply minimax search with multi-source Voronoi & territory evaluation).
  - **2 Players (Local)** pass-and-play on the same device.
- **Official Ruleset**:
  - **Initial Placement**: *Devil's Plan* setup (2 pre-placed diagonal pieces per player + 2 each via snake draft) or *Free Draft* (all 4 pieces each via snake draft).
  - **Mandatory 2-Step Turn**: Move one piece **0, 1, or 2 squares** orthogonally (straight or L-shape) and build **1 permanent wall** on an open adjacent edge.
  - **Automatic End & Tiebreaker**: Ends as soon as both players' pieces are completely separated by walls. Each enclosed area containing only one player's piece(s) scores 1 point per square; ties are broken by the **largest single contiguous territory**.
- **Bilingual UI (`PT-BR` & `EN`)**: Automatically detects the player's language from browser preferences and geographic timezone, with a 1-click `PT / EN` toggle persisted in `localStorage`.
- **Extras**: Optional turn timer (`60s` / `90s`), undo move, built-in rules modal, and synthesized Web Audio tabletop sound effects.

## Getting Started

```bash
npm install
npm run dev
```

Open `http://localhost:5173` in your browser.

## Tests & Production Build

```bash
npm test
npm run build
```

## Tech Stack

- React 19 + TypeScript
- Vite
- Vitest
- Web Audio API (zero external audio assets)

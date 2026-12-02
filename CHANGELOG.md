# Changelog

All notable changes to **Wall Go** will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [1.0.1] - 2026-12-02

### Performance
- **Web Worker AI**: Moved AI initial placement and 2-ply turn search off the main thread (`ai.worker.ts` + `aiClient.ts` with automatic fallback) so animations and touch input stay responsive during AI turns.
- **Faster Position Evaluation**: Removed per-cell array and string-splitting allocations inside `evaluatePosition` hot loops (`ai.ts`) and skipped redundant territory analysis in `commitState` outside wall placements.
- **Reduced Re-renders on Touch & Timer Ticks**: Wrapped `Board` in `React.memo` and switched hover tracking to `onPointerEnter`/`onPointerLeave` filtered to `mouse` pointers, eliminating duplicate re-renders on every tablet tap.
- **Lighter Mobile/Tablet GPU Rendering**: Replaced `filter: brightness(...)` transitions with lightweight background highlights, scoped `:hover` effects to `@media (hover: hover) and (pointer: fine)`, added `contain: layout style` and `will-change` on animated indicators, and simplified stacked gradients, shadows, and modal `backdrop-filter` on touch/tablet screens.

## [1.0.0] - 2026-11-30

### Added
- **2-Player Wall Go Rules Engine**: Full 7×7 grid (`A–G`, `1–7`), 4 pieces per player, orthogonal 0–2 step movement (straight and L-shape), permanent adjacent wall placement, live connected-component territory detection, neutral zone shading, automatic game-end detection, and official tiebreaker (largest single contiguous territory).
- **Game Modes & AI**:
  - **1 vs AI** with 3 difficulty levels (Easy, Medium, and Hard featuring 2-ply minimax search with multi-source Voronoi & territory evaluation).
  - **2 Players (Local)** pass-and-play on the same device.
  - Configurable initial setup (*Devil's Plan* 2+2 diagonal starters or *Free Draft* snake placement) and optional turn timer (`60s` / `90s`).
- **Wooden Tabletop UI & Tablet Layout**:
  - Warm walnut & maple wooden board with carved wall grooves, Terracotta vs. Indigo painted wood pawns, and soft tinted wood-stain territories.
  - Single-viewport layout (`100dvh`) designed to fit 100% inside tablet portrait and landscape screens with zero scrolling and touch-friendly wall hitboxes.
  - Synthesized Web Audio tabletop sound effects with mute toggle and undo support.
- **Bilingual Support (`PT-BR` & `EN`)**: Automatic language detection from browser preferences and regional timezone, plus a top-bar language dropdown (`PT-BR` / `EN`) persisted in `localStorage`.
- **Rules & Strategy Guide**: Tabbed bilingual guide (*Quick Start*, *Complete Rules*, *Strategy*) with custom wooden mini-board SVG diagrams.
- **Automated Tests**: Vitest suite verifying setup, movement, territory enclosure, tiebreaker logic, and full AI vs. AI game completion.

### Fixed
- Synchronized `package-lock.json` with `package.json` for clean `npm ci` installs on Cloudflare Pages (`npm@10.9.2` / Node 24).
- Excluded TypeScript `.tsbuildinfo` cache artifacts from version control.

[1.0.1]: https://github.com/f0liboni/wall-go/compare/v1.0.0...v1.0.1
[1.0.0]: https://github.com/f0liboni/wall-go/releases/tag/v1.0.0

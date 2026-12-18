# Changelog

## [1.0.0] - 2026-12-18

### Fixed
- Pinned `typescript` (`~5.9.3`), `vite` (`^7.3.8`), and `@vitejs/plugin-react` (`^5.2.0`) so `tsc -b` and `vite build` succeed reliably.
- Added `build:headless` (`esbuild`) fallback in `tools/renderHeadless.mjs` (`ensureDistBuilt`) to generate `dist/headless.js` and `dist/headless.html` when `npm run build` does not produce `dist/headless.html`.
- Updated `sanitizeScorePlan` in `src/engine/validator.ts` to throw descriptive `Error` messages for invalid `mood`, `motion`, `transition`, or `layers` instead of silently coercing them, while keeping clamping with stderr warnings for numeric ranges (`bpm`, `durationSec`, `energy`, `tension`) and adding `--strict` to `tools/cli.mjs`.
- Addressed muffled `modern_tech` mixes by adding a `modern_tech` master-bus EQ tilt (reducing sub-bass below 90 Hz and lifting upper presence at 3.2 kHz) and an optional `brightness` (`--brightness <0..1>`) shimmer layer using `vibraphone`/`celesta`.

### Added
- `ScorePlan.schema.json` (JSON Schema 2020-12) at repository root, linked from `README.md`, `AGENTS.md`, `SKILL.md`, `CLAUDE.md`, and `llms.txt`.
- `## Requirements` section and verified golden `ScorePlan` example in `README.md`.
- `orchestra-music` `bin` entry in `package.json` with shebang in `tools/cli.mjs`, plus `llms.txt` at repo root.

### Changed
- Aligned `package.json` name (`orchestra-music-engine`) and version (`1.0.0`) with `README.md`.
- Updated `README.md`, `llms.txt`, and `package.json` description to clarify that no API keys or LLM calls are used, while sample libraries download once on first render and cache locally under `.cache/soundfonts/`.

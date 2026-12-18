# Orchestra Music Engine

Offline, 100% API-free Web Audio orchestra and motion-graphic music engine. Generates realistic, bar-synced, non-robotic background scores as `.wav`/`.mp3` files or self-contained JS snippets for single-file HTML videos.

## Quickstart

```bash
npm install
npm run build
npm run music:render -- --list-presets
npm run music:render -- --preset tech_commercial_128 --duration 16 --bpm 128 --seed 42 --analyze --out test_out/track.wav --embed-js test_out/embed.js
```

## CLI Flags (`npm run music:render`)

- `--preset <id>`: `tech_commercial_128`, `editorial_promo`, `kinetic_launch`, `suspense`, `drama`, `epic_reveal`, `fast_action`, `mystery`, `emotional_climax`
- `--palette <id>`: `cinematic_orchestra` (default), `modern_tech`, `indie_editorial`, `dark_hybrid`
- `--duration <sec>` (`15-180`), `--bpm <num>` (`60-150`), `--key <str>`, `--mood <str>`, `--seed <int>`
- `--reverb <0..1>`, `--humanize <0..1>`, `--tail <sec>`
- `--format <wav|mp3>` (uses `ffmpeg` if on `PATH`; falls back to WAV gracefully)
- `--out <path>`, `--embed-js <path>`, `--stems [dir]`, `--analyze`, `--list-presets`

## Cross-Platform Setup & Reliability
- If `dist/headless.html` is missing on a fresh clone, `music:render` automatically runs `npm run build` once.
- `tools/renderHeadless.mjs` uses Playwright's Chromium if installed, or automatically falls back to system Chrome/Edge on Windows, macOS, and Linux.
- External Soundfont requests are cached under `.cache/soundfonts/` (gitignored) with automatic fallback to `MusyngKite` / `FluidR3_GM` if any remote host times out.
- See [MUSICAL_RULES.md](MUSICAL_RULES.md) for the orchestration, SATB vocal, and anti-clutter rules.

## Sample Libraries, Licenses & Cache

All musical instruments use real sampled audio (zero raw oscillators for musical parts). Fetched samples are cached locally under `.cache/soundfonts/` (typically ~15-40 MB across active patches):

- **Grand Piano:** `SplendidGrandPiano` (CC0 / Public Domain)
- **Double Bass (Drone):** `Smolken` Double Bass Arco (CC0 1.0)
- **Mallet / Percussion:** `Versilian` VCSL Marimba, Bass Drum 1, Timpani 1 (CC0 1.0) & `DrumMachine` LM-2 (MIT / Open Sample Pack)
- **Strings & Brass:** `MusyngKite` / `FluidR3_GM` (MIT for `FluidR3_GM`; verify Soundfont license terms for commercial distribution)

## Verification

```bash
npm run build
npm run lint
node verify_engine.mjs
```

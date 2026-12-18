<div align="center">

<img src="assets/hero-banner.jpg" alt="Orchestra Music Engine Hero Banner" width="100%" />

# Orchestra Music Engine

**Zero API keys and zero LLM calls — deterministic Web Audio orchestra & motion-graphic music engine for developers and AI coding agents. Sample libraries download once on the first render and are cached locally.**

[![License: MIT](https://img.shields.io/badge/License-MIT-f59e0b?style=for-the-badge)](LICENSE)
[![API-Free](https://img.shields.io/badge/API--Free-No_LLM_Calls-10b981?style=for-the-badge)](#)
[![MCP Ready](https://img.shields.io/badge/MCP-Stdio_Server-38bdf8?style=for-the-badge)](#mcp-server-setup)
[![Release v1.0.0](https://img.shields.io/badge/Release-v1.0.0-a855f7?style=for-the-badge)](https://github.com/aliqatary07-design/orchestra-music-engine/releases/tag/v1.0.0)

<br />

<img src="assets/waveform.svg" alt="Animated Audio Waveform" width="85%" />

</div>

---

## Architecture Pipeline

<div align="center">
  <img src="assets/pipeline.svg" alt="Deterministic Audio Pipeline" width="100%" />
</div>

Strictly separates **Musical Direction** (a compact ~180-token `ScorePlan` from a coding agent or preset) from **Orchestral Performance** (a deterministic Web Audio engine using real sampled instruments—**zero raw oscillators for musical parts**).

---

## 3D Acoustic Stage & Mastering

<div align="center">
  <img src="assets/stage-3d.jpg" alt="3D Acoustic Orchestral Stage" width="90%" />
</div>

- **3-Row Depth Staging:** Front Row (`piano`, `cello`, `pizzicato`, `light_perc` with `24–26ms` pre-delay), Mid Row (`full_strings`, `ostinato_strings`, `woodwinds` at `16ms`), and Back Row (`brass`, `choir`, `epic_drums` at `6–8ms`).
- **SATB Opera Choir & Harmonic Gravity:** Classical 4-part `Bass / Tenor / Alto / Soprano` voice-leading (`voiceLeadSATB`) with contrary outer-voice motion, no voice crossing, and `voice_oohs` → `choir_aahs` energy transitions.
- **Per-Bar Expression Swells & Analog Warmth:** Dynamic `expressionGain` bowing/breath swells, Early Reflections tap matrix (`11–31ms`), `tanh` subtle warmth saturation, and `-2.0 dB` brickwall limiting (`<= -1.0 dBTP`).

---

## Demo Tracks (v1.0.0)

Listen directly to tracks rendered 100% locally via `npm run music:render`:

- **Tech & Product Commercial (`128 BPM · Am · modern_tech`):** [01_tech_product_30s.wav](https://github.com/aliqatary07-design/orchestra-music-engine/releases/download/v1.0.0/01_tech_product_30s.wav)
- **Cinematic Film Trailer + SATB Choir (`96 BPM · Cm · cinematic_orchestra`):** [02_cinematic_trailer_30s.wav](https://github.com/aliqatary07-design/orchestra-music-engine/releases/download/v1.0.0/02_cinematic_trailer_30s.wav)

---

## Requirements

- **Node.js 20+**
- **Chrome or Chromium binary** for headless Web Audio rendering: run `npx playwright install chromium`, or ensure a system browser such as `/usr/bin/google-chrome` is installed.
- **`ffmpeg`** (optional, only needed for `--format mp3` output; WAV works without it).

---

## Quickstart

Run `npm run build` before the first render so `dist/headless.html` is built (if Vite fails on a constrained environment, `renderHeadless` automatically falls back to `npm run build:headless` via `esbuild`).

```bash
npm install
npm run build
npm run music:render -- --list-presets
npm run music:render -- --preset tech_commercial_128 --duration 16 --bpm 128 --palette modern_tech --seed 42 --analyze --out test_out/track.wav --embed-js test_out/embed.js
```

### Valid ScorePlan Example

See [ScorePlan.schema.json](ScorePlan.schema.json) for the full JSON Schema (2020-12). Here is a valid `ScorePlan` verified to render:

```json
{"title":"Q-TRADE Session Bed","mood":"uplifting_motion","bpm":92,"key":"Am","durationSec":60,"chords":["Am","F","C","G"],"timeline":[{"sec":0,"energy":0.30,"tension":0.15,"layers":["drone","piano"],"motion":"pulse","transition":"none"},{"sec":12,"energy":0.45,"tension":0.18,"layers":["drone","piano","pizzicato"],"motion":"pulse","transition":"none"},{"sec":28,"energy":0.58,"tension":0.20,"layers":["drone","piano","pizzicato","ostinato_strings"],"motion":"flowing","transition":"swell"},{"sec":44,"energy":0.40,"tension":0.12,"layers":["drone","piano","ostinato_strings"],"motion":"flowing","transition":"none"}]}
```

### Launch Studio DAW UI

```bash
npm run dev
```

---

## Sound Palettes & Presets

| Palette (`--palette`) | Signature Timbres | Best For |
|---|---|---|
| `cinematic_orchestra` | `SplendidGrandPiano`, `Smolken` Double Bass, `MusyngKite` Strings/Brass/Choir, `Versilian` Drums | Film trailers, reveals, emotional drama |
| `modern_tech` | `WurlitzerEP200`, `synth_bass_2`, `Versilian` Marimba, `DrumMachine LM-2` | SaaS ads, product launches, motion graphics |
| `indie_editorial` | `CP80` Electric Piano, `Smolken` Pizzicato, `orchestral_harp`, `oboe` | Minimalist promos, brand stories, documentaries |
| `dark_hybrid` | `Mellotron 8VOICE CHOIR`, `synth_bass_2`, `cello`, `french_horn`, `Versilian` Timpani | Thrillers, mystery, dark tension |

**Built-in Presets (`--preset`):** `tech_commercial_128` · `editorial_promo` · `kinetic_launch` · `suspense` · `drama` · `epic_reveal` · `fast_action` · `mystery` · `emotional_climax`

---

## CLI Flags (`npm run music:render`)

- `--preset <id>` / `--plan <json>` / `--plan-file <path>`
- `--palette <id>`: `cinematic_orchestra` | `modern_tech` | `indie_editorial` | `dark_hybrid`
- `--duration <sec>` (`15–180`), `--bpm <num>` (`60–150`), `--key <str>`, `--mood <str>`, `--seed <int>`
- `--reverb <0..1>`, `--humanize <0..1>`, `--tail <sec>`, `--brightness <0..1>`
- `--strict` (reject out-of-range numeric values instead of clamping)
- `--format <wav|mp3>` (uses `ffmpeg` if on `PATH`; falls back to WAV gracefully)
- `--out <path>`, `--embed-js <path>`, `--stems [dir]`, `--analyze`, `--list-presets`

---

## MCP Server Setup

Add to Claude Code, Antigravity, or Codex MCP settings (`npm run music:mcp`):

```json
{
  "mcpServers": {
    "orchestra-music-engine": {
      "command": "node",
      "args": ["tools/mcp-server.mjs"]
    }
  }
}
```

---

## Sample Libraries, Licenses & Verification

All musical instruments use real sampled audio cached locally under `.cache/soundfonts/`:

- **Grand Piano:** `SplendidGrandPiano` (CC0 / Public Domain)
- **Double Bass:** `Smolken` Arco & Pizzicato (CC0 1.0)
- **Mallet & Percussion:** `Versilian` VCSL (CC0 1.0) & `DrumMachine` LM-2 (MIT / Open Sample Pack)
- **Strings, Brass, Choir & Winds:** `MusyngKite` / `FluidR3_GM` (MIT for `FluidR3_GM`) & `Mellotron`

```bash
npm run build
npm run lint
node verify_engine.mjs
```

See [MUSICAL_RULES.md](MUSICAL_RULES.md) for the complete orchestration, SATB vocal, and anti-clutter rules.

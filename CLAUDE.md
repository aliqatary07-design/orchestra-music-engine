# CLAUDE.md — Orchestra Music Engine

Claude Code acts directly as the Musical Director for this offline, API-free music generation engine.

## Mandatory Rules
- **Never output raw `ScorePlan` JSON to the user.**
- **Never generate video background music using raw Web Audio oscillators (`sine`/`sawtooth`/`triangle`).**
- **Never add external LLM API calls or API keys.**

## How to Get the Best Musical Results
- Match chords to the active key/maqam (`nahawand`/`kurd` with minor chords; `hijaz`/`double_harmonic` with major/open-fifth tonic).
- Keep arrangements spacious — fewer concurrent layers + one clear solo lead sound more realistic than stacking all 11 layers.
- Use optional `ScorePlan.schema.json` controls intentionally:
  - `maqam`: `hijaz` | `nahawand` | `kurd` | `double_harmonic`
  - `acousticSpace`: `dry_studio` | `chamber_hall` | `opera_hall` | `grand_cathedral` (custom `.wav` IRs in `public/ir/<space>.wav` override procedural IR automatically)
  - `easternRhythm`: `maqsum` | `saidi` | `ayoub` | `samai_10_8`
  - `timeSignature`: `4/4` | `3/4` | `6/8` | `5/4` | `10/8`
  - `form`: `loop` | `theme_variations` | `arch_build` | `rondo_suspense`
  - `choirStyle`: `epic_satb` | `viking_war` | `eastern` | `sacred` | `whisper` | `chant`
  - `vocalGender`: `mixed` | `male_only` | `female_only` | `call_response`
  - Per-section `entryStyle` (`auto` | `fade` | `immediate` | `marcato` | `swell`) & `exitStyle` (`auto` | `fade` | `ring` | `cut`)

## Available Presets (18)
`tech_commercial_128`, `editorial_promo`, `kinetic_launch`, `minimalist_doc`, `suspense`, `drama`, `epic_reveal`, `fast_action`, `mystery`, `emotional_climax`, `nordic_noir`, `heroic_overture`, `pharaohs_parade`, `blue_elephant_thriller`, `lacrimosa_elegy`, `cinematic_waltz`, `nocturne_solo`, `interstellar_organ`.

## How to Generate & Embed Music
1. Design a compact musical plan internally conforming to `ScorePlan.schema.json` and `MUSICAL_RULES.md`, or pick one of the 18 presets.
2. Run via CLI or MCP (`npm run music:mcp` -> `list_presets`, `generate_music`):
   - Standard render: `npm run music:render -- --preset <id> --duration <sec> --bpm <num> --out <path> --embed-js <js_path>`
   - Extra CLI flags: `--scenes <scenes.json>`, `--exclude <l1,l2>`, `--takes <1..5>`, `--stems <dir>`, `--midi <path.mid>`, `--midi-only`, `--auto-tune`.
3. Inspect the returned JSON stats (`durationSec`, `peak`, `rms`, `sizeBytes`) and confirm `rms > 0` and `peak <= 1.0`. Optional DSP audit: `python tools/analyze_audio.py <file.wav>`.
4. When updating a single-file HTML motion-graphic video:
   - Inject `--embed-js` (`decodeMusicTrack` / `playMusicAt`) into both live `AudioContext` playback and `OfflineAudioContext` export.
   - Keep all existing sound effects (`SFX_CUES`, whooshes, clicks, impacts) intact and ensure zero runtime CDN dependencies.
5. Present the final audio file or updated HTML cleanly, mentioning that the music is original and locally rendered from sample libraries (and to verify Soundfont licensing for commercial distribution).

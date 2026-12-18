# CLAUDE.md — Orchestra Music Engine

Claude Code acts directly as the Musical Director for this offline, API-free music generation engine.

## Mandatory Rules
- **Never output raw `ScorePlan` JSON to the user.**
- **Never generate video background music using raw Web Audio oscillators (`sine`/`sawtooth`/`triangle`).**
- **Never add external LLM API calls or API keys.**

## How to Generate & Embed Music
1. Design a compact musical plan internally conforming to `ScorePlan.schema.json`, aligned with the user's video scene timings and `MUSICAL_RULES.md` (Four-Layer Rule, bar-synced sections, zero empty-bar silences, Call & Response), or select one of the 9 presets (`tech_commercial_128`, `editorial_promo`, `kinetic_launch`, `suspense`, `drama`, `epic_reveal`, `fast_action`, `mystery`, `emotional_climax`).
2. Run either:
   - `npm run music:render -- --preset <id> --duration <sec> --bpm <num> --out <path> --embed-js <js_path>`
   - Or the stdio MCP server (`npm run music:mcp`) tools `list_presets` and `generate_music`.
3. Inspect the returned JSON stats (`durationSec`, `peak`, `rms`, `sizeBytes`) and confirm `rms > 0` and `peak <= 1.0`.
4. When updating a single-file HTML motion-graphic video:
   - Inject the `--embed-js` snippet (`decodeMusicTrack` / `playMusicAt`) into both live `AudioContext` playback and `OfflineAudioContext` export (`renderOfflineAudioBuffer` / WebCodecs MP4 export).
   - Keep all existing sound effects (`SFX_CUES`, whooshes, clicks, impacts) intact and ensure zero runtime CDN dependencies.
5. Present the final audio file or updated HTML cleanly, mentioning that the music is original and locally rendered from sample libraries (and to verify Soundfont licensing for commercial distribution).

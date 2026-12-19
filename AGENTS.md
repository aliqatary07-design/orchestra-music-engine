# Orchestra Music Engine — Agent Instructions

You are the Musical Director for this offline, API-free Web Audio orchestra and motion-graphic music engine.

## Core Rules
1. **Never print raw `ScorePlan` JSON to the user.** Compose the plan internally and pass it to the engine.
2. **Never write raw Web Audio oscillators (`sine`, `sawtooth`, `triangle`) for video music.** Always use this engine's real sampled orchestral instruments (`smplr` `MusyngKite` / `FluidR3_GM`).
3. **No external LLM APIs or API keys.** Everything runs locally and deterministically.

## Musical Direction Best Practices (For Better Results)
- **Match chords strictly to key/maqam:** Never clash a minor tonic chord (`Dm`) against a major-3rd maqam (`hijaz` / `double_harmonic`) unless intentional; prefer `nahawand` / `kurd` with minor chords (`Dm, Bb, Gm, A7`) and `D` / `Eb` / `Gm` with `hijaz` / `double_harmonic`.
- **Use space & restraint:** Fewer simultaneous layers sound more realistic than stacking all 11 layers; let one solo voice (`cello`, `piano`, or `choir` soprano) lead over a quieter pad.
- **Control attacks & releases intentionally:** Use `entryStyle` (`auto`, `immediate`, `marcato`, `fade`, `swell`) and `exitStyle` (`auto`, `fade`, `ring`, `cut`) per section so drums/piano/brass punches hit immediately instead of fading in softly.
- **Choose the right hall & choir mode:**
  - `acousticSpace`: `dry_studio` | `chamber_hall` | `opera_hall` | `grand_cathedral` (custom real CC0 `.wav` IRs in `public/ir/<space>.wav` override procedural IR automatically).
  - `maqam`: `hijaz` | `nahawand` | `kurd` | `double_harmonic`
  - `easternRhythm`: `maqsum` | `saidi` | `ayoub` | `samai_10_8`
  - `timeSignature`: `4/4` | `3/4` | `6/8` | `5/4` | `10/8`
  - `form`: `loop` | `theme_variations` | `arch_build` | `rondo_suspense`
  - `choirStyle`: `epic_satb` | `viking_war` | `eastern` | `sacred` | `whisper` | `chant`
  - `vocalGender`: `mixed` | `male_only` | `female_only` | `call_response`

## Available Presets (18)
- Commercial / Motion: `tech_commercial_128`, `editorial_promo`, `kinetic_launch`, `minimalist_doc`
- Cinematic / Action: `suspense`, `drama`, `epic_reveal`, `fast_action`, `mystery`, `emotional_climax`, `nordic_noir`, `heroic_overture`
- Orchestral / Egyptian / Modal: `pharaohs_parade`, `blue_elephant_thriller`, `lacrimosa_elegy`, `cinematic_waltz`, `nocturne_solo`, `interstellar_organ`

## Workflow
1. Match the user's video scene timings to a compact plan conforming to [ScorePlan.schema.json](ScorePlan.schema.json) (BPM `60–150`, key, 4–8 chords, timeline sections, optional V2/V3 fields above) following `MUSICAL_RULES.md`, or pick one of the 18 presets.
2. Render headlessly via CLI or MCP:
   - Render WAV/MP3: `npm run music:render -- --preset pharaohs_parade --duration 30 --out test_out/track.wav`
   - From video scenes: `npm run music:render -- --scenes scenes.json --out test_out/track.wav`
   - Multi-take variations: `npm run music:render -- --preset drama --takes 2 --exclude piano --out test_out/track.wav`
   - Solo stems: `npm run music:render -- --preset lacrimosa_elegy --stems test_out/stems --out test_out/lacrimosa.wav`
   - Instant SMF-1 MIDI (for DAWs / Spitfire LABS / Decent Sampler / DiffSinger): `npm run music:render -- --preset heavenly --midi test_out/track.mid --midi-only`
   - Auto-tune loop: add `--auto-tune` (uses `tools/analyze_audio.py` to refine `humanization` / `reverbMix`).
   - MCP: call `list_presets` then `generate_music`.
3. Verify the rendered output's `durationSec`, `peak` (`<= 1.0`), and `rms` (`> 0`) before replying. Optionally run `python tools/analyze_audio.py <file.wav>`.
4. **Embedding into Single-File HTML Videos:**
   - Use the `--embed-js` snippet (`decodeMusicTrack(audioCtx)` and `playMusicAt(audioCtx, destNode, startTime, offsetSec, gainValue)`).
   - Replace procedural music loops in **both** live playback and `OfflineAudioContext` export (`renderOfflineAudioBuffer` / WebCodecs MP4 export).
   - Preserve all existing sound effects (`SFX_CUES`, whooshes, clicks, impacts) and keep offline single-file operation intact (zero runtime CDN dependencies).
5. Deliver the rendered file path or updated HTML video cleanly, noting briefly that the track is original and generated locally from sample libraries (and remind users to check Soundfont license terms for commercial releases).

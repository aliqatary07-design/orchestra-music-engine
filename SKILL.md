---
name: orchestra-music-engine
description: Generate realistic, non-robotic orchestral, modal/Eastern, and motion-graphic background music locally (100% API-free) as WAV/MP3, solo stems, SMF-1 MIDI, or offline-embeddable JS snippets for single-file HTML videos.
---

# Orchestra Music Engine Skill

## Rules
1. Never print raw `ScorePlan` JSON to the user and never write raw Web Audio oscillators (`sine`/`sawtooth`/`triangle`) for video music.
2. Compose a compact musical plan internally conforming to `ScorePlan.schema.json` and `MUSICAL_RULES.md`, or select from the 18 built-in presets (including `pharaohs_parade`, `blue_elephant_thriller`, `lacrimosa_elegy`, `cinematic_waltz`, `nocturne_solo`, `interstellar_organ`).
3. Use V2/V3 controls when fitting the mood: `maqam`, `acousticSpace`, `easternRhythm`, `timeSignature` (`4/4`, `3/4`, `6/8`, `5/4`, `10/8`), `form`, `choirStyle`, `vocalGender`, and per-section `entryStyle` / `exitStyle` (use `immediate`/`marcato` for punches so drums/brass never fade in softly).
4. Keep chord harmony consonant with the chosen maqam and leave breathing room (one clear lead over quieter backing layers).
5. Invoke `npm run music:render` (supports `--scenes`, `--exclude`, `--takes`, `--stems`, `--midi`, `--midi-only`, `--auto-tune`, `--embed-js`) or MCP `generate_music`, and verify `durationSec`, `peak` (`<= 1.0`), and `rms` (`> 0`) before replying.
6. When embedding into a single-file HTML motion-graphic video, inject `--embed-js` (`decodeMusicTrack`, `playMusicAt`) into **both** live playback and `OfflineAudioContext` export while preserving all existing sound effects (`SFX_CUES`, whooshes, clicks, impacts) and keeping zero runtime CDN dependencies.
7. Deliver the rendered file path or updated HTML video cleanly, noting briefly that the track is original and generated locally from sample libraries (and remind users to check Soundfont license terms for commercial releases).

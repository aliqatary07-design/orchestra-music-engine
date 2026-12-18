---
name: orchestra-music-engine
description: Generate realistic, non-robotic orchestral and motion-graphic background music locally (100% API-free) as WAV/MP3 or offline-embeddable JS snippets for single-file HTML videos.
---

# Orchestra Music Engine Skill

## Rules
1. Never print raw `ScorePlan` JSON to the user and never write raw Web Audio oscillators (`sine`/`sawtooth`/`triangle`) for video music.
2. Compose a compact musical plan internally conforming to `ScorePlan.schema.json`, matched to the video's scene timings and `MUSICAL_RULES.md` (Four-Layer Rule, bar-synced sections, zero empty-bar silences, Call & Response), and invoke `npm run music:render` or MCP `generate_music`.
3. Verify the rendered file's `durationSec`, `peak` (`<= 1.0`), and `rms` (`> 0`) before replying.
4. When embedding into a single-file HTML motion-graphic video, inject the `--embed-js` snippet (`decodeMusicTrack`, `playMusicAt`) to replace procedural music loops in **both** live playback and `OfflineAudioContext` export (`renderOfflineAudioBuffer` / WebCodecs MP4 export), while preserving all existing sound effects (`SFX_CUES`, whooshes, clicks, impacts) and keeping zero runtime CDN dependencies.
5. Deliver the rendered audio file path or updated HTML video cleanly, noting that the track is original and generated locally from sample libraries (and remind users to check Soundfont license terms for commercial releases).

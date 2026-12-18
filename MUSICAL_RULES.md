# Musical Direction, Orchestration & Rhythm Rules

This document translates proven orchestration and rhythm-section textbooks—**Samuel Adler's *The Study of Orchestration***, **Berklee Contemporary Arranging (The Four-Layer Rule)**, and modern **Bass-Kick Lock & Call-and-Response** groove principles—into concrete mathematical rules for the engine and AI Musical Directors.

## 1. The Four-Layer Rule (Vertical Clarity)
Never stack all 9 layers in the same frequency register. Every active section should map cleanly to 4 functional roles:
1. **Foundation (Bass & Kick):** `drone` (MIDI `28–43`, `C1–G2`) + `epic_drums` (`C2`). Locked together on Beat 1 (`t = 0`), with fifth/octave movement at `beat 2.5` and a scalar approach tone at `beat 3.5` leading by `±1` or `±2` semitones into the next bar's root.
2. **Harmonic Pad (Sustain Bed):** `piano` left-hand root sustain (`1.02x` bar overlap), `full_strings` (`MIDI 60–84`), or `brass` (`MIDI 43–67`). Ensures zero dead air between melodic phrases.
3. **Rhythmic Groove / Pulse:** `light_perc` (`LM-2` / `TR-808` 8th hi-hats + snare on beats 2 & 4) + `pizzicato` (`MIDI 60–79`) + `ostinato_strings` (`MIDI 55–74`, `0.92x` note duration so patterns flow without choppy gaps).
4. **Lead & Counter-Melody (Call & Response):** `piano` top motif (`MIDI 60–84`, `1.45x` sustain-pedal legato) and `cello` (`MIDI 48–67`, `1.09x` legato overlap).

## 2. Mathematical Composition & Phrasing Rules
- **Bar-Synced Grid:** Every section start `sec` and transition cue snaps to `round(sec / barSec) * barSec`, where `barSec = (60 / bpm) * 4`.
- **Smooth Voice-Leading:** Next chord voicing minimizes total semitone distance: `minimize sum(|prev[i] - next[i]|)` within each layer's non-overlapping MIDI range.
- **4-Bar Phrase Grammar (`A / A' / B / A''`):**
  - Bars `0, 1` (`A`, `A'`): State the motif; cello plays the **Call** (ending on 3rd/5th or scale tension).
  - Bar `2` (`B`): Shift motif up 1 chord degree; cello begins the **Response**.
  - Bar `3` (`A''`): Turnaround passing tone on beat `2.5+` + drum fill (`beats 3.25, 3.5, 3.75`) leading smoothly into the next phrase.
- **Final Bar Cadence:** Always resolve `isLastBar` onto the tonic chord (`chords[0]`) with sustained `piano`, `cello`, `full_strings`, `brass`, and `drone` decaying naturally into the `3.0s` Concert Hall Reverb tail.

## 3. Smooth Flow & Transition Rules (Zero Dead Silences)
- **Continuous Sustain Bed:** Never leave an empty bar (`> 0.5s` silence). Keep `drop_silence` strictly as a brief breath (`<= 0.75 * beatSec`) right before an `impact`, never a full empty bar.
- **Crossfade Timing:** Entering layers fade in *at* the section downbeat (`atTime -> atTime + 0.55s`), and exiting layers ring out smoothly (`atTime -> atTime + 0.85s`) instead of cutting off before the bar ends.
- **Whoosh / Riser Tail:** Noise buffers extend `+0.25s` past the downbeat peak and decay exponentially to `0.0001` before ramping to `0`.

## 4. Groove Dynamics & Humanization
- **Beat Accent Curve:** Beat 1 = `1.10x`, Beat 3 = `1.04x`, Beats 2 & 4 = `0.96x`, offbeats/ghost notes = `0.86x`.
- **Layer-Aware Jitter:** Rhythm/bass (`drone`, `light_perc`, `epic_drums`) stay tight (`±3ms`), `ostinato_strings`/`pizzicato` (`±5ms` + subtle `6ms` commercial 16th swing), expressive leads (`piano`, `cello`, `full_strings`, `brass`, `choir`, `woodwinds`) (`±14ms` + `12ms` chord roll).

## 5. Opera & Choral SATB Vocal Rules (`choir` Layer)
Based on classical opera and 4-part choral orchestration:
- **Vocal Ranges & Comfortable Tessitura (MIDI):**
  - **Bass (Male low):** Range `E2–E4` (`40–64`), Tessitura `G2–C4` (`43–60`)
  - **Tenor (Male high):** Range `C3–G4` (`48–67`), Tessitura `E3–E4` (`52–64`) — avoids sustained soft parking on the *secundo passaggio* (`F4–A4`).
  - **Alto (Female low):** Range `F3–D5` (`53–74`), Tessitura `A3–C5` (`57–72`)
  - **Soprano (Female high):** Range `C4–A5` (`60–81`), Tessitura `E4–F5` (`64–77`) — scales up smoothly with `energy` (`targetSoprano = 65 + energy * 10`).
- **Strict SATB Voice-Leading & Spacing Math (`voiceLeadSATB`):**
  1. **No Voice Crossing:** `Bass < Tenor < Alto < Soprano` strictly enforced.
  2. **Upper-Voice Spacing (`<= 12` semitones):** `Soprano - Alto <= 12` and `Alto - Tenor <= 12`.
  3. **Tenor–Bass Overtone Clearance (`>= 5` semitones):** `Tenor - Bass >= 5` prevents low-mid mud.
  4. **Counterpoint Scoring:** Minimizes total semitone movement (`1.4 * sum(|next - prev|)`), rewards **contrary motion** between Bass & Soprano (`-2.5` cost), and penalizes **parallel 5ths (`7`) & parallel octaves (`0`)** (`+25` cost).
  5. **Timbre & Energy Blend:** Low energy (`< 0.45`) uses warm closed `voice_oohs` (Bass/Tenor/Alto); rising energy (`>= 0.45`) opens into soaring `choir_aahs` with Soprano + `15ms` staggered breath entries.

## 6. Fast-Rhythm & Anti-Clutter Rules (`>= 115 BPM`)
- **Zero Minor-Second Harmonic Clashes:** Passing tones and melodic gravity notes exclude pitches `±1` semitone away from any active chord tone (`avoidChordPcs`), preventing clashes when borrowed chords (`V7` / `bVI`) appear.
- **No Slow-Attack String Smearing:** Cap `ostinato_strings` at 8th-notes (`stepSec * 0.78`) when `bpm >= 115` (16th-notes are reserved for `< 115 BPM`).
- **Tight Keyboard/EP Articulation:** At `bpm >= 115`, use `0.88x` note duration (no `1.45x` sustain smear) and omit redundant left-hand sustain pads when strings hold the harmony.
- **Density Gate & Kick/Snare Lock:** When both `piano` and `ostinato_strings` are busy at `>= 115 BPM`, `pizzicato` drops to 2-hit punctuation (`[1.5, 3.5]`). `epic_drums` locks kick to `[0, 1.5, 2]` so it never collides with `light_perc` backbeat snares on `[1, 3]`.

## 7. 3D Acoustic Stage, Early Reflections & Analog Warmth
- **3-Row Depth Staging:** Front (`piano`, `cello`, `pizzicato`, `light_perc`: `24–26ms` pre-delay, bright air), Mid (`full_strings`, `ostinato_strings`, `woodwinds`: `16ms` pre-delay), Back (`brass`, `choir`, `epic_drums`: `6–8ms` pre-delay, warmer LPF).
- **Early Reflections + Expression Swells:** Stereo tap matrix (`11ms, 17ms, 23ms, 31ms`), per-bar `expressionGain` swells on sustained sections, `tanh` analog warmth on low/brass layers, and `-2.0 dB` limiter + `0.88` ceiling (`<= -1.0 dBTP`).



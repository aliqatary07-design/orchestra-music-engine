export interface PaletteInfo {
  id: string;
  timbres: string;
  bestFor: string;
  licenseNotes: string;
}

export interface PresetInfo {
  id: string;
  name: string;
  subtitle: string;
  bpm: number;
  key: string;
  durationSec: number;
}

export interface StageRow {
  row: string;
  preDelay: string;
  instruments: string;
  role: string;
}

export interface ComparisonRow {
  dimension: string;
  orchestraEngine: string;
  rawOscillators: string;
  cloudMusicApis: string;
}

export interface FaqItem {
  question: string;
  answer: string;
}

export const SITE_URL = "https://aliqatary07-design.github.io/orchestra-music-engine/";
export const REPO_URL = "https://github.com/aliqatary07-design/orchestra-music-engine";
export const RELEASE_URL = `${REPO_URL}/releases/tag/v1.0.0`;
export const LAST_UPDATED = "2026-12-18";

export const DEMO_TRACKS = [
  {
    id: "tech_commercial",
    title: "Tech & Product Commercial",
    meta: "128 BPM · Am · modern_tech · 30s",
    opusUrl: "./assets/audio/01_tech_product_30s.webm",
    aacUrl: "./assets/audio/01_tech_product_30s.m4a",
    preset: "tech_commercial_128",
  },
  {
    id: "cinematic_trailer",
    title: "Cinematic Film Trailer + SATB Choir",
    meta: "96 BPM · Cm · cinematic_orchestra · 30s",
    opusUrl: "./assets/audio/02_cinematic_trailer_30s.webm",
    aacUrl: "./assets/audio/02_cinematic_trailer_30s.m4a",
    preset: "epic_reveal",
  },
];

export const STAGE_ROWS: StageRow[] = [
  {
    row: "Front Row",
    preDelay: "24–26 ms",
    instruments: "piano, cello, pizzicato, light_perc",
    role: "Bright transient air and intimate lead/groove presence.",
  },
  {
    row: "Mid Row",
    preDelay: "16 ms",
    instruments: "full_strings, ostinato_strings, woodwinds",
    role: "Balanced stereo sustain bed and rhythmic string pulse.",
  },
  {
    row: "Back Row",
    preDelay: "6–8 ms",
    instruments: "brass, choir, epic_drums",
    role: "Deep hall bloom, warmer low-pass contour, and cinematic weight.",
  },
];

export const PALETTES: PaletteInfo[] = [
  {
    id: "cinematic_orchestra",
    timbres: "SplendidGrandPiano, Smolken Double Bass, MusyngKite Strings/Brass/Choir, Versilian Drums",
    bestFor: "Film trailers, product reveals, and emotional drama.",
    licenseNotes: "CC0 1.0 (Piano, Bass, Drums) + MusyngKite / FluidR3_GM",
  },
  {
    id: "modern_tech",
    timbres: "WurlitzerEP200, synth_bass_2, Versilian Marimba, DrumMachine LM-2",
    bestFor: "SaaS ads, product launches, and kinetic motion graphics.",
    licenseNotes: "MIT (LM-2) + CC0 1.0 (Versilian)",
  },
  {
    id: "indie_editorial",
    timbres: "CP80 Electric Piano, Smolken Pizzicato, orchestral_harp, oboe",
    bestFor: "Minimalist promos, brand stories, and documentaries.",
    licenseNotes: "CC0 1.0 (Smolken) + Soundfont library",
  },
  {
    id: "dark_hybrid",
    timbres: "Mellotron 8VOICE CHOIR, synth_bass_2, cello, french_horn, Versilian Timpani",
    bestFor: "Thrillers, mystery sequences, and dark underscore tension.",
    licenseNotes: "CC0 1.0 (Versilian) + Mellotron / Soundfont",
  },
];

export const PRESETS: PresetInfo[] = [
  { id: "tech_commercial_128", name: "Tech Commercial 128", subtitle: "Modern Commercial & Motion-Graphic Groove", bpm: 128, key: "Am", durationSec: 20 },
  { id: "editorial_promo", name: "Editorial Promo", subtitle: "Minimal Sleek Pulse & Clean Resolve", bpm: 116, key: "C", durationSec: 24 },
  { id: "kinetic_launch", name: "Kinetic Launch", subtitle: "Rapid Rhythmic Energy & Logo Drop", bpm: 132, key: "Em", durationSec: 20 },
  { id: "epic_reveal", name: "Horizon Dawn", subtitle: "Suspense to Epic Reveal", bpm: 96, key: "Cm", durationSec: 60 },
  { id: "drama", name: "Letters in the Rain", subtitle: "Emotional Drama & Storytelling", bpm: 82, key: "Am", durationSec: 60 },
  { id: "suspense", name: "Shadow Protocol", subtitle: "Suspense & Covert Tension", bpm: 74, key: "Dm", durationSec: 45 },
  { id: "fast_action", name: "Kinetic Pursuit", subtitle: "Fast Action & High Hype", bpm: 132, key: "Em", durationSec: 45 },
  { id: "mystery", name: "Cold Case File", subtitle: "Mystery & Investigation", bpm: 88, key: "F#m", durationSec: 50 },
  { id: "emotional_climax", name: "The Last Goodbye", subtitle: "Uplifting Motion & Climax", bpm: 92, key: "G", durationSec: 60 },
];

export const COMPARISON_ROWS: ComparisonRow[] = [
  {
    dimension: "Audio Source",
    orchestraEngine: "Real sampled instruments (SplendidGrandPiano, Smolken, Versilian, MusyngKite)",
    rawOscillators: "Synthetic sine, sawtooth, and triangle waves",
    cloudMusicApis: "Remote neural audio generation",
  },
  {
    dimension: "API Keys & Network",
    orchestraEngine: "100% offline & API-free (local .cache/soundfonts/)",
    rawOscillators: "Offline",
    cloudMusicApis: "Requires API key, billing, and cloud roundtrips",
  },
  {
    dimension: "Scene & Bar Sync",
    orchestraEngine: "Deterministic bar-synced ScorePlan (~180 tokens) + 4-layer arranging",
    rawOscillators: "Manual millisecond scheduling",
    cloudMusicApis: "Non-deterministic; cannot snap precisely to video scene cuts",
  },
  {
    dimension: "SATB Voice Leading",
    orchestraEngine: "Classical 4-part Bass/Tenor/Alto/Soprano counterpoint with no voice crossing",
    rawOscillators: "None",
    cloudMusicApis: "Black-box audio",
  },
  {
    dimension: "HTML Video Export",
    orchestraEngine: "Offline --embed-js snippet for live Web Audio + OfflineAudioContext MP4",
    rawOscillators: "Manual Web Audio wiring",
    cloudMusicApis: "Large external MP3/WAV downloads",
  },
];

export const INTEGRATION_TABS = [
  {
    id: "cli",
    label: "CLI Render",
    description: "Render a deterministic 16-second commercial track to WAV and an offline-embeddable JS snippet.",
    code: `npm install
npm run build
npm run music:render -- --preset tech_commercial_128 --duration 16 --bpm 128 --palette modern_tech --seed 42 --analyze --out test_out/track.wav --embed-js test_out/embed.js`,
  },
  {
    id: "mcp",
    label: "MCP Server",
    description: "Connect Claude Code, Antigravity, or Codex over stdio with list_presets and generate_music.",
    code: `{
  "mcpServers": {
    "orchestra-music-engine": {
      "command": "node",
      "args": ["tools/mcp-server.mjs"]
    }
  }
}`,
  },
  {
    id: "embed",
    label: "HTML Video Embed",
    description: "Drop the generated --embed-js helpers into single-file HTML motion graphics with zero CDN calls.",
    code: `const musicBuffer = await decodeMusicTrack(audioCtx);
playMusicAt(audioCtx, masterBus, startTime, 0, 0.85);`,
  },
];

export const FAQS: FaqItem[] = [
  {
    question: "What is Orchestra Music Engine?",
    answer:
      "Orchestra Music Engine is an offline, 100% API-free Web Audio orchestra and motion-graphic music engine. It separates Musical Direction (a compact ~180-token ScorePlan JSON) from Orchestral Performance using real sampled instruments cached locally under .cache/soundfonts/.",
  },
  {
    question: "Does Orchestra Music Engine require external AI APIs or internet access at runtime?",
    answer:
      "No. Everything runs locally and deterministically with zero external LLM APIs or runtime CDN dependencies. Once sample libraries are cached locally, CLI rendering, MCP generation, and --embed-js single-file HTML exports operate completely offline.",
  },
  {
    question: "How does the engine avoid robotic loops and harmonic clashes?",
    answer:
      "It enforces Berklee's Four-Layer Rule (Foundation, Harmonic Pad, Rhythmic Groove, Lead & Counter-Melody), bar-synced section transitions, Call & Response 4-bar phrasing, layer-aware humanization jitter, and anti-clutter rules above 115 BPM that filter minor-second clashes and cap slow-attack string smearing.",
  },
  {
    question: "How does the SATB Opera Choir engine work?",
    answer:
      "The choir layer runs voiceLeadSATB across classical Bass (E2–E4), Tenor (C3–G4), Alto (F3–D5), and Soprano (C4–A5) ranges. It enforces no voice crossing, upper-voice spacing within 12 semitones, at least 5 semitones between Tenor and Bass, contrary outer-voice motion, and transitions from voice_oohs to choir_aahs as energy rises past 0.45.",
  },
  {
    question: "What licenses apply to the sampled instruments?",
    answer:
      "Core sampled instruments include SplendidGrandPiano (CC0 / Public Domain), Smolken Double Bass (CC0 1.0), Versilian VCSL percussion and mallets (CC0 1.0), DrumMachine LM-2 (MIT), and MusyngKite / FluidR3_GM (MIT for FluidR3_GM). Users should verify individual Soundfont license terms before commercial release.",
  },
];

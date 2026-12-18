import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const ROOT_DIR = path.resolve(__dirname, "..");

export const VALID_MOODS = [
  "suspense",
  "drama",
  "epic_action",
  "suspense_to_epic",
  "dark_tension",
  "uplifting_motion",
];

export const VALID_LAYERS = [
  "drone",
  "piano",
  "cello",
  "pizzicato",
  "ostinato_strings",
  "full_strings",
  "brass",
  "choir",
  "woodwinds",
  "light_perc",
  "epic_drums",
];

export const VALID_TRANSITIONS = [
  "none",
  "riser",
  "swell",
  "impact",
  "drop_silence",
];

export function loadPresets() {
  const p = path.join(ROOT_DIR, "src", "engine", "presets.json");
  return JSON.parse(fs.readFileSync(p, "utf8"));
}

export function buildScorePlan(opts) {
  const presets = loadPresets();
  let basePlan;

  if (opts.plan) {
    basePlan = typeof opts.plan === "string" ? JSON.parse(opts.plan) : opts.plan;
  } else if (opts.planFile) {
    basePlan = JSON.parse(fs.readFileSync(opts.planFile, "utf8"));
  } else {
    const presetId = opts.preset || "tech_commercial_128";
    const found = presets.find((p) => p.id === presetId);
    if (!found) {
      throw new Error(
        `Unknown preset "${presetId}". Available: ${presets.map((p) => p.id).join(", ")}`
      );
    }
    basePlan = structuredClone(found.plan);
  }

  // Apply overrides when provided
  if (opts.duration !== undefined && opts.duration !== null) {
    const targetDur = Math.max(15, Math.min(180, Math.round(Number(opts.duration))));
    const oldDur = Math.max(1, Number(basePlan.durationSec) || targetDur);
    const scale = targetDur / oldDur;
    basePlan.durationSec = targetDur;
    if (Array.isArray(basePlan.timeline)) {
      basePlan.timeline = basePlan.timeline.map((sec, idx) => ({
        ...sec,
        sec: idx === 0 ? 0 : Math.round(sec.sec * scale * 10) / 10,
      }));
    }
  }
  if (opts.bpm !== undefined && opts.bpm !== null) {
    basePlan.bpm = Math.max(60, Math.min(150, Math.round(Number(opts.bpm))));
  }
  if (opts.key) {
    basePlan.key = String(opts.key).trim();
  }
  if (opts.mood && VALID_MOODS.includes(opts.mood)) {
    basePlan.mood = opts.mood;
  }
  if (Array.isArray(opts.chords) && opts.chords.length >= 2) {
    basePlan.chords = opts.chords;
  }
  if (Array.isArray(opts.timeline) && opts.timeline.length > 0) {
    basePlan.timeline = opts.timeline;
  }

  return basePlan;
}

export function hasFfmpeg() {
  const res = spawnSync("ffmpeg", ["-version"], { stdio: "ignore" });
  return res.status === 0;
}

export function transcodeWavToMp3(wavBuffer, outMp3Path) {
  const tmpWav = `${outMp3Path}.tmp.wav`;
  fs.mkdirSync(path.dirname(outMp3Path), { recursive: true });
  fs.writeFileSync(tmpWav, wavBuffer);
  try {
    const res = spawnSync(
      "ffmpeg",
      ["-y", "-i", tmpWav, "-codec:a", "libmp3lame", "-b:a", "192k", outMp3Path],
      { encoding: "utf8" }
    );
    if (res.status !== 0) {
      throw new Error(res.stderr || "ffmpeg transcode failed");
    }
    return fs.readFileSync(outMp3Path);
  } finally {
    if (fs.existsSync(tmpWav)) fs.unlinkSync(tmpWav);
  }
}

export function buildEmbedJsSnippet(audioBuffer, mimeType, title = "MusicTrack") {
  const b64 = audioBuffer.toString("base64");
  const safeTitle = JSON.stringify(title);
  return `// Embedded Orchestra Engine Track: ${safeTitle} (${mimeType})
const __MUSIC_DATA_URI = "data:${mimeType};base64,${b64}";
const __musicBufferCache = new WeakMap();

export async function decodeMusicTrack(audioCtx) {
  if (__musicBufferCache.has(audioCtx)) {
    return __musicBufferCache.get(audioCtx);
  }
  const resp = await fetch(__MUSIC_DATA_URI);
  const arr = await resp.arrayBuffer();
  const decoded = await audioCtx.decodeAudioData(arr);
  __musicBufferCache.set(audioCtx, decoded);
  return decoded;
}

export async function playMusicAt(audioCtx, destNode, startTime = 0, offsetSec = 0, gainValue = 0.72) {
  const buffer = await decodeMusicTrack(audioCtx);
  const source = audioCtx.createBufferSource();
  source.buffer = buffer;
  const gainNode = audioCtx.createGain();
  gainNode.gain.setValueAtTime(gainValue, Math.max(0, startTime));
  source.connect(gainNode);
  gainNode.connect(destNode || audioCtx.destination);
  const when = Math.max(audioCtx.currentTime || 0, startTime);
  source.start(when, Math.max(0, offsetSec));
  return {
    source,
    gainNode,
    stop: (stopTime) => {
      try { source.stop(stopTime); } catch {}
    },
  };
}
`;
}

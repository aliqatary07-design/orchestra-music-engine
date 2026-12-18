import fs from "node:fs";
import path from "node:path";
import { analyzeWavFile } from "./analyzeWav.mjs";
import { renderBatchHeadless } from "./renderHeadless.mjs";

const STEMS_DIR = path.resolve("test_out", "audit_stems");
fs.mkdirSync(STEMS_DIR, { recursive: true });

const PATCH_TESTS = [
  { id: "drone", layer: "drone", key: "Dm", chords: ["Dm", "Bb"], energy: 0.7 },
  { id: "piano", layer: "piano", key: "Am", chords: ["Am", "F"], energy: 0.65 },
  { id: "cello", layer: "cello", key: "Dm", chords: ["Dm", "Gm"], energy: 0.7 },
  { id: "pizzicato", layer: "pizzicato", key: "Am", chords: ["Am", "C"], energy: 0.7 },
  { id: "ostinato_strings", layer: "ostinato_strings", key: "Dm", chords: ["Dm", "Bb"], energy: 0.8 },
  { id: "full_strings", layer: "full_strings", key: "Am", chords: ["Am", "F"], energy: 0.8 },
  { id: "brass", layer: "brass", key: "Dm", chords: ["Dm", "A7"], energy: 0.85 },
  { id: "light_perc", layer: "light_perc", key: "Am", chords: ["Am", "G"], energy: 0.7 },
  { id: "epic_drums", layer: "epic_drums", key: "Dm", chords: ["Dm", "Bb"], energy: 0.9 },
];

const jobs = PATCH_TESTS.map((test) => ({
  id: test.id,
  plan: {
    title: `Audit_${test.id}`,
    mood: "drama",
    bpm: 120,
    key: test.key,
    durationSec: 4,
    chords: test.chords,
    timeline: [
      {
        sec: 0,
        energy: test.energy,
        tension: 0.4,
        layers: [test.layer],
        motion: "driving",
        transition: "none",
      },
    ],
  },
  options: { reverbMix: 0.25, humanization: 0.0, tailSec: 1.0 },
}));

const rendered = await renderBatchHeadless(jobs);
const results = [];
for (const item of rendered) {
  const outPath = path.join(STEMS_DIR, `${item.id}.wav`);
  fs.writeFileSync(outPath, item.wavBuffer);
  const metrics = analyzeWavFile(outPath);
  results.push({
    layer: item.id,
    peakDb: metrics.peakDb,
    rmsDb: metrics.rmsDb,
    lufs: metrics.estimatedLufs,
    sub80: metrics.bandsPct["<80Hz"],
    lowMid250_600: metrics.bandsPct["250-600Hz"],
    harsh2k_5k: metrics.bandsPct["2-5kHz"],
    air5k_12k: metrics.bandsPct["5-12kHz"],
  });
}

console.log(JSON.stringify(results, null, 2));

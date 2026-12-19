import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, "..");

const tmpOut = path.join(os.tmpdir(), "musicmaker-musicality-bundle.mjs");
await build({
  stdin: {
    contents: `
      export { arrangeScore } from "./src/engine/arranger.ts";
      export { humanizeScore } from "./src/engine/humanizer.ts";
      export { sanitizeScorePlan } from "./src/engine/validator.ts";
      export { exportScoreToMidi } from "./src/engine/midiExporter.ts";
      export {
        parseStructureTags,
        extendScorePlan,
        replaceScoreSection,
        applyExcludeLayers,
      } from "./src/engine/scoreEditor.ts";
    `,
    resolveDir: root,
    loader: "ts",
  },
  bundle: true,
  platform: "node",
  format: "esm",
  outfile: tmpOut,
  logLevel: "silent",
});

const {
  arrangeScore,
  humanizeScore,
  sanitizeScorePlan,
  exportScoreToMidi,
  parseStructureTags,
  extendScorePlan,
  replaceScoreSection,
  applyExcludeLayers,
} = await import(
  `file://${tmpOut.replace(/\\/g, "/")}`
);

const presets = JSON.parse(
  fs.readFileSync(path.join(root, "src", "engine", "presets.json"), "utf8")
);

assert.ok(Array.isArray(presets) && presets.length >= 12, `Expected >= 12 presets, got ${presets.length}`);

let totalNotesChecked = 0;

for (const preset of presets) {
  const plan = sanitizeScorePlan(preset.plan, { strict: true });
  const scoreA = humanizeScore(arrangeScore(plan, null, 42), 0.9, 42);
  const scoreB = humanizeScore(arrangeScore(plan, null, 42), 0.9, 42);

  // Determinism check
  assert.equal(
    scoreA.notes.length,
    scoreB.notes.length,
    `[${preset.id}] Non-deterministic note count`
  );
  assert.ok(scoreA.notes.length > 0, `[${preset.id}] Generated zero notes`);

  // Integrity check (no NaN, valid velocity & duration, non-negative timing)
  for (const n of scoreA.notes) {
    assert.ok(Number.isFinite(n.time) && n.time >= 0, `[${preset.id}] Invalid time: ${n.time}`);
    assert.ok(Number.isFinite(n.duration) && n.duration > 0, `[${preset.id}] Invalid duration: ${n.duration}`);
    assert.ok(
      Number.isFinite(n.velocity) && n.velocity > 0 && n.velocity <= 1.0,
      `[${preset.id}] Invalid velocity: ${n.velocity}`
    );
  }

  // Exact match determinism on first & last note
  assert.equal(scoreA.notes[0].time, scoreB.notes[0].time, `[${preset.id}] Non-deterministic first note time`);
  assert.equal(
    scoreA.notes[scoreA.notes.length - 1].velocity,
    scoreB.notes[scoreB.notes.length - 1].velocity,
    `[${preset.id}] Non-deterministic last note velocity`
  );

  totalNotesChecked += scoreA.notes.length;
  console.log(
    `PASS  ${preset.id.padEnd(24)} notes=${String(scoreA.notes.length).padStart(4)}  chords=${scoreA.chordEvents.length}  space=${plan.acousticSpace ?? "default"}  maqam=${plan.maqam ?? "western"}`
  );
}

console.log(`\nALL ${presets.length} PRESETS PASSED (${totalNotesChecked} notes verified).`);

// Test Suno-inspired scoreEditor helpers
const taggedPlan = parseStructureTags("[Intro] [Build] [Pause] [Climax] [Outro]", {
  title: "Tag Test",
  mood: "suspense_to_epic",
  bpm: 84,
  key: "Dm",
  chords: ["Dm", "Bb", "Gm", "A7"],
  sectionDurationSec: 8,
});
assert.equal(taggedPlan.timeline.length, 5, "parseStructureTags should create 5 sections");
assert.equal(taggedPlan.durationSec, 40, "parseStructureTags duration mismatch");

const extended = extendScorePlan(
  taggedPlan,
  [{ energy: 0.3, tension: 0.2, motion: "static", layers: ["piano", "cello"] }],
  12
);
assert.equal(extended.durationSec, 52, "extendScorePlan duration mismatch");
assert.equal(extended.timeline.length, 6, "extendScorePlan section count mismatch");

const replaced = replaceScoreSection(extended, 20, 30, {
  energy: 0.99,
  entryStyle: "immediate",
  layers: ["brass", "choir", "epic_drums"],
});
const climaxSec = replaced.timeline.find((s) => s.sec === 24);
assert.equal(climaxSec?.energy, 0.99, "replaceScoreSection did not patch target section");
assert.equal(climaxSec?.entryStyle, "immediate", "replaceScoreSection entryStyle mismatch");

const excluded = applyExcludeLayers(replaced, ["piano", "light_perc"]);
for (const s of excluded.timeline) {
  assert.ok(s.layers.length >= 1, "applyExcludeLayers emptied a section");
  if (s.layers.length > 1 || s.layers[0] !== "piano") {
    assert.ok(!s.layers.includes("piano"), "applyExcludeLayers failed to strip piano");
  }
}
console.log("PASS  scoreEditor helpers (tags, extend, replace, exclude).");

// Test Standard MIDI File (SMF Format 1) export
const midiScore = humanizeScore(arrangeScore(taggedPlan, null, 42), 0.85, 42);
const midiBytes = exportScoreToMidi(midiScore);
assert.ok(midiBytes.byteLength > 100, "MIDI output too small");
assert.equal(
  String.fromCharCode(midiBytes[0], midiBytes[1], midiBytes[2], midiBytes[3]),
  "MThd",
  "MIDI missing MThd header"
);
assert.equal(midiBytes[9], 1, "MIDI format must be SMF Format 1");
const numTracks = (midiBytes[10] << 8) | midiBytes[11];
assert.ok(numTracks >= 3, `Expected >= 3 MIDI tracks, got ${numTracks}`);
console.log(`PASS  midiExporter SMF-1 (${midiBytes.byteLength} bytes, ${numTracks} tracks).`);

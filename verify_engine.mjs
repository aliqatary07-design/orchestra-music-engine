import assert from "node:assert/strict";
import { createServer } from "vite";

const server = await createServer({
  root: process.cwd(),
  server: { middlewareMode: true },
  appType: "custom",
});

try {
  const { Note } = await server.ssrLoadModule("@tonaljs/tonal");
  const { audioBufferToWav16 } = await server.ssrLoadModule("smplr");
  const { arrangeScore } = await server.ssrLoadModule("/src/engine/arranger.ts");
  const { sanitizeScorePlan } = await server.ssrLoadModule("/src/engine/validator.ts");
  const { humanizeScore } = await server.ssrLoadModule("/src/engine/humanizer.ts");
  const { CINEMATIC_PRESETS } = await server.ssrLoadModule("/src/engine/presets.ts");
  const { SmplrInstrumentBank } = await server.ssrLoadModule("/src/engine/instrumentBank.ts");

  assert.equal(CINEMATIC_PRESETS.length, 9, "Expected 9 presets");

  for (const preset of CINEMATIC_PRESETS) {
    const sanitized = sanitizeScorePlan(preset.plan);
    assert.equal(sanitized.title, preset.plan.title);

    const arranged1 = arrangeScore(sanitized, null, 42);
    const arranged2 = arrangeScore(sanitized, null, 42);
    assert.ok(arranged1.notes.length > 0, `${preset.id}: expected arranged notes`);
    assert.ok(arranged1.chordEvents.length > 0, `${preset.id}: expected chord events`);

    // Determinism check for identical seed
    const hum1 = humanizeScore(arranged1, 0.85, 42);
    const hum2 = humanizeScore(arranged2, 0.85, 42);
    assert.equal(hum1.notes.length, hum2.notes.length);
    assert.deepEqual(hum1.notes.slice(0, 10), hum2.notes.slice(0, 10));

    // Bar-aligned transitions check
    const barSec = (60 / sanitized.bpm) * 4;
    for (const tr of arranged1.transitions) {
      const rem = Math.abs((tr.time / barSec) - Math.round(tr.time / barSec));
      assert.ok(
        rem < 0.02 || tr.time >= sanitized.durationSec - barSec,
        `${preset.id}: transition at ${tr.time}s not bar-aligned (barSec=${barSec})`
      );
    }

    // Register & range checks per layer
    for (const n of hum1.notes) {
      assert.ok(n.time >= 0, `${preset.id}: negative note time ${n.time}`);
      assert.ok(n.duration > 0, `${preset.id}: non-positive duration ${n.duration}`);
      assert.ok(
        n.time + n.duration <= sanitized.durationSec + 0.55,
        `${preset.id}: note sustain past end`
      );
      assert.ok(
        n.velocity >= 0.08 && n.velocity <= 1.0,
        `${preset.id}: velocity out of range ${n.velocity}`
      );
      const midi = Note.midi(n.note);
      assert.ok(
        midi !== null && midi >= 21 && midi <= 108,
        `${preset.id}: invalid note ${n.note} (midi=${midi})`
      );
      if (n.layer === "drone") {
        assert.ok(midi >= 24 && midi <= 45, `${preset.id}: drone MIDI ${midi} out of sub range`);
      }
      if (n.layer === "piano" || n.layer === "full_strings") {
        assert.ok(midi >= 58 && midi <= 88, `${preset.id}: ${n.layer} MIDI ${midi} in mud/out of range`);
      }
    }

    const fastArranged = arrangeScore(sanitized, 140, 42);
    assert.ok(fastArranged.notes.length > 0, `${preset.id}: tempo override failed`);
  }

  // Edge case sanitizeScorePlan check: clamping numeric ranges + rejecting invalid enums
  const edge = sanitizeScorePlan({
    title: "  Edge  ",
    mood: "drama",
    key: "Am",
    bpm: 300,
    durationSec: 5,
    chords: ["Am", "F", "C", "G"],
    timeline: [
      { sec: 2, energy: 2, tension: -1, layers: ["cello"], motion: "flowing" },
    ],
  });
  assert.equal(edge.bpm, 150);
  assert.equal(edge.durationSec, 15);
  assert.equal(edge.timeline[0].sec, 0);
  assert.equal(edge.timeline[0].energy, 1);
  assert.equal(edge.timeline[0].tension, 0);
  assert.deepEqual(edge.timeline[0].layers, ["cello"]);

  assert.throws(
    () =>
      sanitizeScorePlan({
        title: "Bad Motion",
        mood: "drama",
        key: "Am",
        bpm: 100,
        durationSec: 30,
        chords: ["Am", "F", "C", "G"],
        timeline: [{ sec: 0, energy: 0.5, tension: 0.5, layers: ["piano"], motion: "gentle" }],
      }),
    /motion/i
  );
  assert.throws(
    () =>
      sanitizeScorePlan({
        title: "Bad Layer",
        mood: "drama",
        key: "Am",
        bpm: 100,
        durationSec: 30,
        chords: ["Am", "F", "C", "G"],
        timeline: [{ sec: 0, energy: 0.5, tension: 0.5, layers: ["invalid"], motion: "pulse" }],
      }),
    /layers/i
  );

  // Verify audioBufferToWav16 header & clamping
  const sampleRate = 44100;
  const length = 100;
  const left = new Float32Array(length);
  const right = new Float32Array(length);
  left[0] = 1.5;
  right[0] = -1.5;
  left[1] = 0.5;
  right[1] = -0.5;

  const mockBuffer = {
    numberOfChannels: 2,
    sampleRate,
    length,
    duration: length / sampleRate,
    getChannelData: (ch) => (ch === 0 ? left : right),
  };

  const wavBlob = audioBufferToWav16(mockBuffer);
  const buf = await wavBlob.arrayBuffer();
  const view = new DataView(buf);

  const riff = String.fromCharCode(view.getUint8(0), view.getUint8(1), view.getUint8(2), view.getUint8(3));
  const wave = String.fromCharCode(view.getUint8(8), view.getUint8(9), view.getUint8(10), view.getUint8(11));
  assert.equal(riff, "RIFF");
  assert.equal(wave, "WAVE");
  assert.equal(view.getUint16(20, true), 1);
  assert.equal(view.getUint16(22, true), 2);
  assert.equal(view.getUint32(24, true), sampleRate);
  assert.equal(view.getUint16(34, true), 16);
  assert.equal(view.getUint32(40, true), length * 4);
  assert.equal(view.getInt16(44, true), 32767);
  assert.equal(view.getInt16(46, true), -32768);
  assert.equal(buf.byteLength, 44 + length * 4);

  // Verify SmplrInstrumentBank velocity conversion (0..1 -> 1..127)
  const bank = new SmplrInstrumentBank();
  const capturedVelocities = [];
  bank.assignInstrument("piano", "primary", {
    start: (ev) => capturedVelocities.push(ev.velocity),
    stop: () => {},
    disconnect: () => {},
    load: Promise.resolve(),
  });
  bank.playNote("piano", "C4", 0, 1, 0.0);
  bank.playNote("piano", "C4", 0, 1, 0.5);
  bank.playNote("piano", "C4", 0, 1, 1.0);
  bank.playNote("piano", "C4", 0, 1, 1.5);
  assert.deepEqual(capturedVelocities, [1, 64, 127, 127]);

  console.log("ALL_ENGINE_CHECKS_PASSED");
} finally {
  await server.close();
}

#!/usr/bin/env node
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { build as esbuild } from "esbuild";
import { analyzeWavFile } from "./analyzeWav.mjs";
import { renderBatchHeadless, renderScoreHeadless } from "./renderHeadless.mjs";
import {
  VALID_LAYERS,
  buildEmbedJsSnippet,
  buildScorePlan,
  hasFfmpeg,
  loadPresets,
  transcodeWavToMp3,
} from "./scoreHelpers.mjs";

function parseArgs(argv) {
  const args = {};
  for (let i = 0; i < argv.length; i++) {
    const token = argv[i];
    if (!token.startsWith("--")) continue;
    const key = token.slice(2);
    const next = argv[i + 1];
    if (!next || next.startsWith("--")) {
      args[key] = true;
    } else {
      args[key] = next;
      i++;
    }
  }
  return args;
}

async function main() {
  const args = parseArgs(process.argv.slice(2));

  if (args["list-presets"]) {
    const presets = loadPresets().map((p) => ({
      id: p.id,
      name: p.name,
      subtitle: p.subtitle,
      bpm: p.plan.bpm,
      key: p.plan.key,
      durationSec: p.plan.durationSec,
      mood: p.plan.mood,
    }));
    process.stdout.write(`${JSON.stringify({ presets }, null, 2)}\n`);
    return;
  }

  let scorePlan;
  if (args.scenes) {
    const sceneFile = path.resolve(String(args.scenes));
    const scenesData = JSON.parse(fs.readFileSync(sceneFile, "utf8"));
    const scenesList = Array.isArray(scenesData) ? scenesData : scenesData.scenes || [];
    const sorted = [...scenesList].sort((a, b) => a.sec - b.sec);
    const dur = Number(args.duration || scenesData.durationSec || 45);
    const mood = args.mood || scenesData.mood || "suspense_to_epic";
    const isComm = mood === "uplifting_motion";
    const timeline = (sorted.length ? sorted : [{ sec: 0, intensity: 0.4 }]).map((sc, idx) => {
      const energy = Math.max(0.08, Math.min(1, Number(sc.intensity ?? 0.5)));
      const layers =
        energy < 0.28
          ? isComm ? ["piano", "pizzicato"] : ["drone", "piano"]
          : energy < 0.55
          ? isComm ? ["piano", "pizzicato", "light_perc"] : ["drone", "piano", "cello"]
          : energy < 0.8
          ? ["drone", "cello", "ostinato_strings", "full_strings", "woodwinds"]
          : ["drone", "cello", "full_strings", "brass", "choir", "epic_drums"];
      const motion = energy < 0.25 ? "static" : energy < 0.55 ? "flowing" : energy < 0.8 ? "pulse" : "driving";
      const transition =
        idx === 0
          ? "none"
          : sc.cutType === "hard"
          ? "impact"
          : sc.cutType === "climax"
          ? "riser"
          : sc.cutType === "silence"
          ? "drop_silence"
          : sc.cutType === "reveal"
          ? "swell"
          : "none";
      return {
        sec: idx === 0 ? 0 : Math.max(0, Math.min(dur, Number(sc.sec || 0))),
        energy,
        tension: Math.max(0, Math.min(1, Number(sc.tension ?? 0.35 + energy * 0.45))),
        layers,
        motion,
        transition,
      };
    });
    scorePlan = buildScorePlan({
      plan: JSON.stringify({
        title: scenesData.title || "Storyboard Score",
        mood,
        bpm: Number(args.bpm || scenesData.bpm || 84),
        key: args.key || scenesData.key || "Dm",
        durationSec: dur,
        chords: scenesData.chords || ["Dm", "Bb", "Gm", "A7"],
        timeline,
        ...(scenesData.maqam ? { maqam: scenesData.maqam } : {}),
        ...(scenesData.acousticSpace ? { acousticSpace: scenesData.acousticSpace } : {}),
        ...(scenesData.easternRhythm ? { easternRhythm: scenesData.easternRhythm } : {}),
        ...(scenesData.timeSignature ? { timeSignature: scenesData.timeSignature } : {}),
        ...(scenesData.form ? { form: scenesData.form } : {}),
      }),
    });
  } else {
    scorePlan = buildScorePlan({
      preset: args.preset,
      plan: args.plan,
      planFile: args["plan-file"],
      duration: args.duration,
      bpm: args.bpm,
      key: args.key,
      mood: args.mood,
    });
  }

  let reverbMix = args.reverb !== undefined ? Number(args.reverb) : 0.45;
  let humanization = args.humanize !== undefined ? Number(args.humanize) : 0.85;
  const tailSec = args.tail !== undefined ? Number(args.tail) : 3.0;
  const seed = args.seed !== undefined ? Math.round(Number(args.seed)) : 42;
  const palette = args.palette || "cinematic_orchestra";
  const brightness = args.brightness !== undefined ? Number(args.brightness) : 0;
  const strict = Boolean(args.strict);
  const requestedFormat = (args.format || "wav").toLowerCase();
  const takes = Math.max(1, Math.min(5, Math.round(Number(args.takes || 1))));

  // Optional --exclude layer1,layer2 (Suno-style instrument exclusion)
  if (typeof args.exclude === "string" && args.exclude.trim()) {
    const banned = new Set(
      args.exclude
        .split(",")
        .map((s) => s.trim())
        .filter((s) => VALID_LAYERS.includes(s))
    );
    if (banned.size > 0) {
      scorePlan.timeline = scorePlan.timeline.map((sec) => {
        const kept = sec.layers.filter((l) => !banned.has(l));
        return { ...sec, layers: kept.length > 0 ? kept : [sec.layers[0]] };
      });
    }
  }

  // Optional --midi <path.mid> (instant multi-track SMF Format 1 export for Spitfire LABS / Kontakt / DiffSinger / DAWs)
  let midiPath = null;
  if (args.midi) {
    midiPath = path.resolve(
      typeof args.midi === "string"
        ? args.midi
        : path.join("test_out", `${scorePlan.title.replace(/[^a-z0-9_-]+/gi, "_")}.mid`)
    );
    const tmpMod = path.join(os.tmpdir(), "musicmaker-midi-export.mjs");
    await esbuild({
      stdin: {
        contents: `
          export { arrangeScore } from "./src/engine/arranger.ts";
          export { humanizeScore } from "./src/engine/humanizer.ts";
          export { exportScoreToMidi } from "./src/engine/midiExporter.ts";
        `,
        resolveDir: process.cwd(),
        loader: "ts",
      },
      bundle: true,
      platform: "node",
      format: "esm",
      outfile: tmpMod,
      logLevel: "silent",
    });
    const mod = await import(`file://${tmpMod.replace(/\\/g, "/")}`);
    const arranged = mod.arrangeScore(scorePlan, null, seed);
    const humanized = mod.humanizeScore(arranged, humanization, seed);
    const midiBytes = mod.exportScoreToMidi(humanized);
    fs.mkdirSync(path.dirname(midiPath), { recursive: true });
    fs.writeFileSync(midiPath, midiBytes);
    if (args["midi-only"]) {
      process.stdout.write(
        `${JSON.stringify({ midiPath, bytes: midiBytes.byteLength, notes: humanized.notes.length, title: scorePlan.title }, null, 2)}\n`
      );
      return;
    }
  }

  if (takes > 1) {
    const baseOut = path.resolve(
      args.out || path.join("test_out", `score_${Date.now()}.wav`)
    );
    const parsedOut = path.parse(baseOut);
    const jobs = Array.from({ length: takes }, (_, i) => ({
      id: `take${i + 1}`,
      plan: scorePlan,
      options: { reverbMix, humanization, tailSec, seed: seed + i * 101, palette, brightness, strict },
    }));
    console.error(`[music:render] Rendering ${takes} variations (takes) of "${scorePlan.title}"...`);
    const outputs = await renderBatchHeadless(jobs);
    const results = outputs.map((out, i) => {
      const takePath = path.join(parsedOut.dir, `${parsedOut.name}_take${i + 1}.wav`);
      fs.mkdirSync(parsedOut.dir, { recursive: true });
      fs.writeFileSync(takePath, out.wavBuffer);
      return {
        take: i + 1,
        seed: seed + i * 101,
        outputPath: takePath,
        durationSec: Number(out.stats.durationSec.toFixed(3)),
        peak: Number(out.stats.peak.toFixed(4)),
        rms: Number(out.stats.rms.toFixed(5)),
        sizeBytes: out.wavBuffer.byteLength,
      };
    });
    process.stdout.write(`${JSON.stringify({ title: scorePlan.title, takes: results }, null, 2)}\n`);
    return;
  }

  console.error(
    `[music:render] Rendering "${scorePlan.title}" (${scorePlan.durationSec}s, ${scorePlan.bpm} BPM, ${scorePlan.key}, seed=${seed}, palette=${palette})...`
  );

  const { wavBuffer, stats } = await renderScoreHeadless(scorePlan, {
    reverbMix,
    humanization,
    tailSec,
    seed,
    palette,
    brightness,
    strict,
  });

  let finalFormat = "wav";
  let finalBuffer = wavBuffer;
  const defaultExt = requestedFormat === "mp3" ? "mp3" : "wav";
  let outputPath = path.resolve(
    args.out || path.join("test_out", `score_${Date.now()}.${defaultExt}`)
  );

  if (requestedFormat === "mp3") {
    if (hasFfmpeg()) {
      finalBuffer = transcodeWavToMp3(wavBuffer, outputPath);
      finalFormat = "mp3";
    } else {
      console.error(
        "[music:render] Warning: ffmpeg not found on PATH. Keeping WAV output instead of MP3."
      );
      if (outputPath.toLowerCase().endsWith(".mp3")) {
        outputPath = outputPath.replace(/\.mp3$/i, ".wav");
      }
      fs.mkdirSync(path.dirname(outputPath), { recursive: true });
      fs.writeFileSync(outputPath, wavBuffer);
    }
  } else {
    fs.mkdirSync(path.dirname(outputPath), { recursive: true });
    fs.writeFileSync(outputPath, wavBuffer);
  }

  let embedJsPath = null;
  if (args["embed-js"]) {
    embedJsPath = path.resolve(args["embed-js"]);
    fs.mkdirSync(path.dirname(embedJsPath), { recursive: true });
    let embedBuf = wavBuffer;
    let embedMime = "audio/wav";
    if (hasFfmpeg()) {
      const tmpMp3 = `${embedJsPath}.tmp.mp3`;
      try {
        embedBuf = transcodeWavToMp3(wavBuffer, tmpMp3);
        embedMime = "audio/mpeg";
      } finally {
        if (fs.existsSync(tmpMp3)) fs.unlinkSync(tmpMp3);
      }
    }
    const snippet = buildEmbedJsSnippet(embedBuf, embedMime, scorePlan.title);
    fs.writeFileSync(embedJsPath, snippet, "utf8");
  }

  let stemsDir = null;
  if (args.stems) {
    stemsDir = path.resolve(
      typeof args.stems === "string" ? args.stems : path.join("test_out", "stems")
    );
    fs.mkdirSync(stemsDir, { recursive: true });
    const activeSet = new Set();
    for (const sec of scorePlan.timeline || []) {
      for (const l of sec.layers || []) activeSet.add(l);
    }
    const layersToRender = VALID_LAYERS.filter((l) => activeSet.has(l));
    console.error(`[music:render] Exporting ${layersToRender.length} solo stems to ${stemsDir}...`);
    const stemJobs = layersToRender.map((layer) => ({
      id: layer,
      plan: scorePlan,
      options: { reverbMix, humanization, tailSec, seed, soloLayer: layer },
    }));
    const stemOutputs = await renderBatchHeadless(stemJobs);
    for (const stem of stemOutputs) {
      fs.writeFileSync(path.join(stemsDir, `${stem.id}.wav`), stem.wavBuffer);
    }
  }

  let analysis = null;
  if (args.analyze) {
    const wavForAnalysis = finalFormat === "wav" ? outputPath : null;
    if (wavForAnalysis) {
      analysis = analyzeWavFile(wavForAnalysis);
    }
  }

  let autoTuneReport = null;
  if (args["auto-tune"] && finalFormat === "wav") {
    const analyzerScript = path.resolve("tools", "analyze_audio.py");
    if (fs.existsSync(analyzerScript)) {
      const rounds = [];
      for (let round = 0; round < 2; round++) {
        try {
          const outText = execFileSync("python", [analyzerScript, outputPath], {
            encoding: "utf8",
          });
          const report = JSON.parse(outText);
          const bench = report.benchmark_comparison || {};
          const ioiOk = bench.ioi_cv_rubato?.in_range ?? true;
          const crestOk = bench.crest_factor_db?.in_range ?? true;
          rounds.push({ round: round + 1, crest_db: report.crest_factor_db, ioi_cv: report.ioi_cv_rubato, humanization, reverbMix });
          if (ioiOk && crestOk) break;
          if (!ioiOk) {
            humanization = report.ioi_cv_rubato > 1.17 ? Math.max(0.35, Number((humanization - 0.18).toFixed(2))) : Math.min(1.0, Number((humanization + 0.12).toFixed(2)));
          }
          if (!crestOk && report.crest_factor_db < 12.7) {
            reverbMix = Math.min(0.75, Number((reverbMix + 0.08).toFixed(2)));
          }
          const tuned = await renderScoreHeadless(scorePlan, {
            reverbMix,
            humanization,
            tailSec,
            seed,
            palette,
            brightness,
            strict,
          });
          fs.writeFileSync(outputPath, tuned.wavBuffer);
          stats.peak = tuned.stats.peak;
          stats.rms = tuned.stats.rms;
          finalBuffer = tuned.wavBuffer;
        } catch (err) {
          console.error(`[music:render] auto-tune skipped: ${err instanceof Error ? err.message : String(err)}`);
          break;
        }
      }
      autoTuneReport = rounds;
    }
  }

  const result = {
    outputPath,
    format: finalFormat,
    durationSec: Number(stats.durationSec.toFixed(3)),
    sampleRate: stats.sampleRate,
    peak: Number(stats.peak.toFixed(4)),
    rms: Number(stats.rms.toFixed(5)),
    sizeBytes: finalBuffer.byteLength,
    seed,
    presetOrMood: args.preset || scorePlan.mood,
    embedJsPath,
    ...(stemsDir ? { stemsDir } : {}),
    ...(midiPath ? { midiPath } : {}),
    ...(analysis ? { analysis } : {}),
    ...(autoTuneReport ? { autoTuneReport } : {}),
  };

  process.stdout.write(`${JSON.stringify(result, null, 2)}\n`);
}

main().catch((err) => {
  console.error(
    `[music:render] Error: ${err instanceof Error ? err.message : String(err)}`
  );
  process.exit(1);
});

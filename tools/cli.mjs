#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";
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

  const scorePlan = buildScorePlan({
    preset: args.preset,
    plan: args.plan,
    planFile: args["plan-file"],
    duration: args.duration,
    bpm: args.bpm,
    key: args.key,
    mood: args.mood,
  });

  const reverbMix = args.reverb !== undefined ? Number(args.reverb) : 0.45;
  const humanization = args.humanize !== undefined ? Number(args.humanize) : 0.85;
  const tailSec = args.tail !== undefined ? Number(args.tail) : 3.0;
  const seed = args.seed !== undefined ? Math.round(Number(args.seed)) : 42;
  const palette = args.palette || "cinematic_orchestra";
  const brightness = args.brightness !== undefined ? Number(args.brightness) : 0;
  const strict = Boolean(args.strict);
  const requestedFormat = (args.format || "wav").toLowerCase();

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
    ...(analysis ? { analysis } : {}),
  };

  process.stdout.write(`${JSON.stringify(result, null, 2)}\n`);
}

main().catch((err) => {
  console.error(
    `[music:render] Error: ${err instanceof Error ? err.message : String(err)}`
  );
  process.exit(1);
});

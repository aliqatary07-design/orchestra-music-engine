import fs from "node:fs";
import path from "node:path";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";
import { renderScoreHeadless } from "./renderHeadless.mjs";
import {
  VALID_LAYERS,
  VALID_MOODS,
  VALID_TRANSITIONS,
  buildEmbedJsSnippet,
  buildScorePlan,
  hasFfmpeg,
  loadPresets,
  transcodeWavToMp3,
} from "./scoreHelpers.mjs";

const server = new McpServer({
  name: "orchestra-music-engine",
  version: "1.0.0",
});

server.registerTool(
  "list_presets",
  {
    description:
      "List all built-in cinematic and motion-graphic presets, valid mood/layer/transition values, and compact ScorePlan rules.",
    inputSchema: {},
  },
  async () => {
    const presets = loadPresets().map((p) => ({
      id: p.id,
      name: p.name,
      subtitle: p.subtitle,
      bpm: p.plan.bpm,
      key: p.plan.key,
      durationSec: p.plan.durationSec,
      mood: p.plan.mood,
    }));

    return {
      content: [
        {
          type: "text",
          text: JSON.stringify(
            {
              presets,
              validMoods: VALID_MOODS,
              validLayers: VALID_LAYERS,
              validTransitions: VALID_TRANSITIONS,
              rules: {
                bpmRange: [60, 150],
                durationSecRange: [15, 180],
                energyRange: [0.0, 1.0],
                tensionRange: [0.0, 1.0],
                motions: ["static", "pulse", "driving", "flowing"],
              },
            },
            null,
            2
          ),
        },
      ],
    };
  }
);

server.registerTool(
  "generate_music",
  {
    description:
      "Render realistic, non-robotic orchestral/motion-graphic music headlessly to WAV or MP3 and optionally return an offline-ready embeddable JS snippet.",
    inputSchema: {
      preset: z.string().optional(),
      duration_sec: z.number().min(15).max(180).optional(),
      bpm: z.number().min(60).max(150).optional(),
      key: z.string().optional(),
      mood: z.string().optional(),
      chords: z.array(z.string()).optional(),
      timeline: z
        .array(
          z.object({
            sec: z.number(),
            energy: z.number().min(0).max(1),
            tension: z.number().min(0).max(1),
            layers: z.array(z.string()),
            motion: z.enum(["static", "pulse", "driving", "flowing"]),
            transition: z
              .enum(["none", "riser", "swell", "impact", "drop_silence"])
              .optional(),
          })
        )
        .optional(),
      reverb_mix: z.number().min(0).max(1).optional(),
      humanize_amount: z.number().min(0).max(1).optional(),
      tail_sec: z.number().min(0.5).max(8).optional(),
      seed: z.number().int().optional(),
      palette: z
        .enum([
          "cinematic_orchestra",
          "modern_tech",
          "indie_editorial",
          "dark_hybrid",
        ])
        .optional(),
      brightness: z.number().min(0).max(1).optional(),
      format: z.enum(["wav", "mp3"]).optional(),
      output_path: z.string().optional(),
      return_embed_snippet: z.boolean().optional(),
    },
  },
  async (params) => {
    const scorePlan = buildScorePlan({
      preset: params.preset,
      duration: params.duration_sec,
      bpm: params.bpm,
      key: params.key,
      mood: params.mood,
      chords: params.chords,
      timeline: params.timeline,
    });

    const { wavBuffer, stats } = await renderScoreHeadless(scorePlan, {
      reverbMix: params.reverb_mix ?? 0.45,
      humanization: params.humanize_amount ?? 0.85,
      tailSec: params.tail_sec ?? 3.0,
      seed: params.seed ?? 42,
      palette: params.palette ?? "cinematic_orchestra",
      brightness: params.brightness ?? 0,
    });

    const requestedFormat = params.format ?? "wav";
    let finalFormat = "wav";
    let finalBuffer = wavBuffer;
    let outputPath = path.resolve(
      params.output_path ||
        path.join(
          "test_out",
          `mcp_score_${Date.now()}.${requestedFormat === "mp3" ? "mp3" : "wav"}`
        )
    );

    if (requestedFormat === "mp3" && hasFfmpeg()) {
      finalBuffer = transcodeWavToMp3(wavBuffer, outputPath);
      finalFormat = "mp3";
    } else {
      if (requestedFormat === "mp3") {
        console.error(
          "[music:mcp] Warning: ffmpeg not found on PATH; saving WAV instead of MP3."
        );
        outputPath = outputPath.replace(/\.mp3$/i, ".wav");
      }
      fs.mkdirSync(path.dirname(outputPath), { recursive: true });
      fs.writeFileSync(outputPath, wavBuffer);
    }

    let embedSnippet;
    if (params.return_embed_snippet) {
      let embedBuf = wavBuffer;
      let embedMime = "audio/wav";
      if (hasFfmpeg()) {
        const tmpMp3 = `${outputPath}.embed.mp3`;
        try {
          embedBuf = transcodeWavToMp3(wavBuffer, tmpMp3);
          embedMime = "audio/mpeg";
        } finally {
          if (fs.existsSync(tmpMp3)) fs.unlinkSync(tmpMp3);
        }
      }
      embedSnippet = buildEmbedJsSnippet(embedBuf, embedMime, scorePlan.title);
    }

    return {
      content: [
        {
          type: "text",
          text: JSON.stringify(
            {
              outputPath,
              format: finalFormat,
              durationSec: Number(stats.durationSec.toFixed(3)),
              sampleRate: stats.sampleRate,
              peak: Number(stats.peak.toFixed(4)),
              rms: Number(stats.rms.toFixed(5)),
              sizeBytes: finalBuffer.byteLength,
              presetOrMood: params.preset || scorePlan.mood,
              ...(embedSnippet ? { embedSnippet } : {}),
            },
            null,
            2
          ),
        },
      ],
    };
  }
);

const transport = new StdioServerTransport();
await server.connect(transport);

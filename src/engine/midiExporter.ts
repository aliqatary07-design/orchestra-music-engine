import { Note } from "@tonaljs/tonal";
import type { ArrangedScore, LayerName } from "./types";

const LAYER_MIDI_META: Record<LayerName, { channel: number; program: number; name: string }> = {
  drone: { channel: 0, program: 43, name: "Sub Drone / Contrabass" },
  piano: { channel: 1, program: 0, name: "Grand Piano" },
  cello: { channel: 2, program: 42, name: "Cello" },
  pizzicato: { channel: 3, program: 45, name: "Pizzicato Strings" },
  ostinato_strings: { channel: 4, program: 48, name: "Ostinato Strings" },
  full_strings: { channel: 5, program: 49, name: "Full Strings" },
  brass: { channel: 6, program: 60, name: "French Horns / Brass" },
  choir: { channel: 7, program: 52, name: "Choir SATB" },
  woodwinds: { channel: 8, program: 71, name: "Woodwinds" },
  light_perc: { channel: 9, program: 0, name: "Light Percussion" },
  epic_drums: { channel: 9, program: 0, name: "Epic Drums" },
};

function writeVarLen(value: number): number[] {
  let v = Math.max(0, Math.round(value));
  const bytes: number[] = [v & 0x7f];
  while ((v >>= 7) > 0) {
    bytes.unshift((v & 0x7f) | 0x80);
  }
  return bytes;
}

function writeUint32BE(v: number): number[] {
  return [(v >>> 24) & 0xff, (v >>> 16) & 0xff, (v >>> 8) & 0xff, v & 0xff];
}

function writeUint16BE(v: number): number[] {
  return [(v >>> 8) & 0xff, v & 0xff];
}

function textBytes(str: string): number[] {
  return [...new TextEncoder().encode(str)];
}

function buildTrackChunk(events: Array<{ tick: number; data: number[] }>): number[] {
  const sorted = [...events].sort((a, b) => a.tick - b.tick);
  const body: number[] = [];
  let prevTick = 0;
  for (const ev of sorted) {
    const delta = Math.max(0, ev.tick - prevTick);
    body.push(...writeVarLen(delta), ...ev.data);
    prevTick = ev.tick;
  }
  // End of Track meta event
  body.push(0x00, 0xff, 0x2f, 0x00);
  return [...textBytes("MTrk"), ...writeUint32BE(body.length), ...body];
}

function parseTimeSig(ts?: string): { num: number; denomPow: number } {
  switch (ts) {
    case "3/4":
      return { num: 3, denomPow: 2 };
    case "6/8":
      return { num: 6, denomPow: 3 };
    case "5/4":
      return { num: 5, denomPow: 2 };
    case "10/8":
      return { num: 10, denomPow: 3 };
    default:
      return { num: 4, denomPow: 2 };
  }
}

/**
 * Export an ArrangedScore to a multi-track Standard MIDI File (SMF Format 1) Uint8Array.
 * Each active orchestral layer gets its own named track ready for Spitfire LABS,
 * Decent Sampler, Kontakt, DiffSinger/OpenUtau, or any DAW.
 */
export function exportScoreToMidi(score: ArrangedScore): Uint8Array {
  const ticksPerBeat = 480;
  const bpm = Math.max(30, Math.min(240, score.plan.bpm || 90));
  const secToTick = (sec: number) => Math.max(0, Math.round((sec * bpm * ticksPerBeat) / 60));
  const usPerBeat = Math.round(60_000_000 / bpm);
  const { num, denomPow } = parseTimeSig(score.plan.timeSignature);
  const titleBytes = textBytes(score.plan.title || "MUSICmaker Score");

  // Track 0: Conductor / Meta track (title, tempo, time signature)
  const metaTrack = buildTrackChunk([
    { tick: 0, data: [0xff, 0x03, ...writeVarLen(titleBytes.length), ...titleBytes] },
    {
      tick: 0,
      data: [
        0xff,
        0x51,
        0x03,
        (usPerBeat >>> 16) & 0xff,
        (usPerBeat >>> 8) & 0xff,
        usPerBeat & 0xff,
      ],
    },
    { tick: 0, data: [0xff, 0x58, 0x04, num, denomPow, 24, 8] },
  ]);

  // Group notes by layer
  const byLayer = new Map<LayerName, ArrangedScore["notes"]>();
  for (const n of score.notes) {
    const list = byLayer.get(n.layer) ?? [];
    list.push(n);
    byLayer.set(n.layer, list);
  }

  const trackChunks: number[][] = [metaTrack];

  for (const [layer, notes] of byLayer.entries()) {
    const meta = LAYER_MIDI_META[layer];
    const nameBytes = textBytes(meta.name);
    const events: Array<{ tick: number; data: number[] }> = [
      { tick: 0, data: [0xff, 0x03, ...writeVarLen(nameBytes.length), ...nameBytes] },
    ];
    if (meta.channel !== 9) {
      events.push({ tick: 0, data: [0xc0 | meta.channel, meta.program] });
    }

    for (const n of notes) {
      const midi = Note.midi(String(n.note)) ?? 60;
      const safeMidi = Math.max(0, Math.min(127, Math.round(midi)));
      const vel = Math.max(1, Math.min(127, Math.round(n.velocity * 127)));
      const onTick = secToTick(n.time);
      const offTick = Math.max(onTick + 1, secToTick(n.time + n.duration));
      events.push({ tick: onTick, data: [0x90 | meta.channel, safeMidi, vel] });
      events.push({ tick: offTick, data: [0x80 | meta.channel, safeMidi, 0] });
    }

    trackChunks.push(buildTrackChunk(events));
  }

  const header = [
    ...textBytes("MThd"),
    ...writeUint32BE(6),
    ...writeUint16BE(1), // SMF Format 1 (multi-track synchronous)
    ...writeUint16BE(trackChunks.length),
    ...writeUint16BE(ticksPerBeat),
  ];

  const allBytes = [...header, ...trackChunks.flat()];
  return new Uint8Array(allBytes);
}

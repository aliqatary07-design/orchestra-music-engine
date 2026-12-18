import fs from "node:fs";

function readWav(filePath) {
  const buf = fs.readFileSync(filePath);
  const view = new DataView(buf.buffer, buf.byteOffset, buf.byteLength);
  const riff = String.fromCharCode(view.getUint8(0), view.getUint8(1), view.getUint8(2), view.getUint8(3));
  const wave = String.fromCharCode(view.getUint8(8), view.getUint8(9), view.getUint8(10), view.getUint8(11));
  if (riff !== "RIFF" || wave !== "WAVE") {
    throw new Error(`Not a valid RIFF/WAVE file: ${filePath}`);
  }
  const numChannels = view.getUint16(22, true);
  const sampleRate = view.getUint32(24, true);
  const bitsPerSample = view.getUint16(34, true);

  // Find data chunk
  let offset = 12;
  let dataOffset = 44;
  let dataSize = buf.byteLength - 44;
  while (offset + 8 <= buf.byteLength) {
    const id = String.fromCharCode(
      view.getUint8(offset),
      view.getUint8(offset + 1),
      view.getUint8(offset + 2),
      view.getUint8(offset + 3)
    );
    const size = view.getUint32(offset + 4, true);
    if (id === "data") {
      dataOffset = offset + 8;
      dataSize = size;
      break;
    }
    offset += 8 + size;
  }

  const bytesPerSample = bitsPerSample / 8;
  const numFrames = Math.floor(dataSize / (numChannels * bytesPerSample));
  const mono = new Float32Array(numFrames);

  let pos = dataOffset;
  for (let i = 0; i < numFrames; i++) {
    let sum = 0;
    for (let ch = 0; ch < numChannels; ch++) {
      const s =
        bitsPerSample === 16
          ? view.getInt16(pos, true) / 32768
          : view.getFloat32(pos, true);
      sum += s;
      pos += bytesPerSample;
    }
    mono[i] = sum / numChannels;
  }

  return { mono, sampleRate, numChannels, bitsPerSample, numFrames, durationSec: numFrames / sampleRate };
}

// Radix-2 Cooley-Tukey FFT (real-to-complex magnitude via complex FFT)
function fft(re, im) {
  const n = re.length;
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) {
      [re[i], re[j]] = [re[j], re[i]];
      [im[i], im[j]] = [im[j], im[i]];
    }
  }
  for (let len = 2; len <= n; len <<= 1) {
    const ang = (-2 * Math.PI) / len;
    const wlenRe = Math.cos(ang);
    const wlenIm = Math.sin(ang);
    for (let i = 0; i < n; i += len) {
      let wRe = 1;
      let wIm = 0;
      for (let j = 0; j < len / 2; j++) {
        const uRe = re[i + j];
        const uIm = im[i + j];
        const vRe = re[i + j + len / 2] * wRe - im[i + j + len / 2] * wIm;
        const vIm = re[i + j + len / 2] * wIm + im[i + j + len / 2] * wRe;
        re[i + j] = uRe + vRe;
        im[i + j] = uIm + vIm;
        re[i + j + len / 2] = uRe - vRe;
        im[i + j + len / 2] = uIm - vIm;
        const nextWRe = wRe * wlenRe - wIm * wlenIm;
        wIm = wRe * wlenIm + wIm * wlenRe;
        wRe = nextWRe;
      }
    }
  }
}

// Simple K-weighted loudness approximation (ITU-R BS.1770 high-shelf + HPF biquad)
function estimateLufs(mono, sampleRate) {
  // Stage 1: +4dB high shelf around 1500Hz (approximate K-weighting pre-filter)
  // Stage 2: 2nd-order HPF at ~38Hz
  // Using standard 48kHz/44.1kHz biquad coefficients for K-weighting
  const f0 = 1681.974450955533;
  const G = 3.999843853973347;
  const Q = 0.7071752369554196;
  const K = Math.tan((Math.PI * f0) / sampleRate);
  const Vh = Math.pow(10, G / 20);
  const Vb = Math.pow(Vh, 0.4996667741545416);
  const a0 = 1 + K / Q + K * K;
  const b0 = (Vh + (Vb * K) / Q + K * K) / a0;
  const b1 = (2 * (K * K - Vh)) / a0;
  const b2 = (Vh - (Vb * K) / Q + K * K) / a0;
  const a1 = (2 * (K * K - 1)) / a0;
  const a2 = (1 - K / Q + K * K) / a0;

  let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
  let sumSq = 0;
  for (let i = 0; i < mono.length; i++) {
    const x = mono[i];
    const y = b0 * x + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2;
    x2 = x1; x1 = x;
    y2 = y1; y1 = y;
    sumSq += y * y;
  }
  const meanSq = sumSq / Math.max(1, mono.length);
  return meanSq > 0 ? -0.691 + 10 * Math.log10(meanSq) : -100;
}

export function analyzeWavFile(filePath) {
  const { mono, sampleRate, numChannels, durationSec, numFrames } = readWav(filePath);
  let peak = 0;
  let sumSq = 0;
  let nonFinite = 0;
  for (let i = 0; i < mono.length; i++) {
    const s = mono[i];
    if (!Number.isFinite(s)) {
      nonFinite++;
      continue;
    }
    const abs = Math.abs(s);
    if (abs > peak) peak = abs;
    sumSq += s * s;
  }
  const rms = Math.sqrt(sumSq / Math.max(1, numFrames));
  const peakDb = peak > 0 ? 20 * Math.log10(peak) : -100;
  const rmsDb = rms > 0 ? 20 * Math.log10(rms) : -100;
  const crestFactorDb = peakDb - rmsDb;
  const lufs = estimateLufs(mono, sampleRate);

  const fftSize = 4096;
  const hop = 2048;
  const hann = new Float32Array(fftSize);
  for (let i = 0; i < fftSize; i++) {
    hann[i] = 0.5 * (1 - Math.cos((2 * Math.PI * i) / (fftSize - 1)));
  }

  const bands = [
    { name: "<80Hz", min: 0, max: 80, energy: 0 },
    { name: "80-250Hz", min: 80, max: 250, energy: 0 },
    { name: "250-600Hz", min: 250, max: 600, energy: 0 },
    { name: "600-2kHz", min: 600, max: 2000, energy: 0 },
    { name: "2-5kHz", min: 2000, max: 5000, energy: 0 },
    { name: "5-12kHz", min: 5000, max: 12000, energy: 0 },
    { name: ">12kHz", min: 12000, max: sampleRate / 2, energy: 0 },
  ];

  const re = new Float32Array(fftSize);
  const im = new Float32Array(fftSize);
  let totalEnergy = 0;

  for (let start = 0; start + fftSize <= mono.length; start += hop) {
    for (let i = 0; i < fftSize; i++) {
      re[i] = mono[start + i] * hann[i];
      im[i] = 0;
    }
    fft(re, im);
    for (let k = 1; k < fftSize / 2; k++) {
      const freq = (k * sampleRate) / fftSize;
      const magSq = re[k] * re[k] + im[k] * im[k];
      totalEnergy += magSq;
      for (const b of bands) {
        if (freq >= b.min && freq < b.max) {
          b.energy += magSq;
          break;
        }
      }
    }
  }

  const bandDistribution = {};
  for (const b of bands) {
    bandDistribution[b.name] =
      totalEnergy > 0 ? Number(((b.energy / totalEnergy) * 100).toFixed(2)) : 0;
  }

  return {
    file: filePath,
    durationSec: Number(durationSec.toFixed(3)),
    sampleRate,
    channels: numChannels,
    nonFinite,
    peak: Number(peak.toFixed(4)),
    peakDb: Number(peakDb.toFixed(2)),
    rms: Number(rms.toFixed(5)),
    rmsDb: Number(rmsDb.toFixed(2)),
    crestFactorDb: Number(crestFactorDb.toFixed(2)),
    estimatedLufs: Number(lufs.toFixed(2)),
    bandsPct: bandDistribution,
  };
}

if (process.argv[1] && import.meta.url.endsWith(process.argv[1].replace(/\\/g, "/").split("/").pop())) {
  const target = process.argv[2];
  if (!target) {
    console.error("Usage: node tools/analyzeWav.mjs <path-to-wav>");
    process.exit(1);
  }
  console.log(JSON.stringify(analyzeWavFile(target), null, 2));
}

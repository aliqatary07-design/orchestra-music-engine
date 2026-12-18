#!/usr/bin/env python3
"""
Offline Motif Contour Extractor for MUSICmaker.

Extracts melodic interval contours and rhythmic ratios from a reference audio file
using Basic Pitch (if installed locally) or falls back to an onset-energy rhythmic
motif summary using numpy/scipy.

Usage:
    python tools/import_motif.py references/public_domain/mozart/mozart_lacrimosa.ogg --out references/motifs/lacrimosa_motif.json
"""

import argparse
import json
import os
from extract_style import decode_to_temp_wav
from analyze_audio import load_wav_mono
import numpy as np
from scipy.signal import stft, find_peaks


def extract_rhythmic_motif(x: np.ndarray, sr: int, max_steps: int = 8) -> dict:
    freqs, times, Z = stft(x, fs=sr, nperseg=2048, noverlap=1536)
    mag = np.abs(Z)
    flux = np.sum(np.maximum(np.diff(mag, axis=1), 0.0), axis=0)
    flux_norm = (flux - np.mean(flux)) / (np.std(flux) + 1e-9)
    hop_sec = float(times[1] - times[0]) if len(times) > 1 else 0.023
    peaks, props = find_peaks(flux_norm, height=0.85, distance=max(1, int(0.14 / hop_sec)))

    if len(peaks) < 3:
        return {"source": "onset_fallback", "steps": []}

    sel = peaks[:max_steps]
    t0 = float(times[sel[0]])
    iois = np.diff(times[sel])
    base = float(np.median(iois)) if len(iois) > 0 and np.median(iois) > 0 else 0.5
    heights = props["peak_heights"][: len(sel)]
    h_max = float(np.max(heights)) if len(heights) > 0 else 1.0

    steps = []
    for i, pk in enumerate(sel):
        rel_beat = round((float(times[pk]) - t0) / base, 2)
        accent = round(min(1.0, max(0.45, float(heights[i]) / (h_max + 1e-9))), 2)
        dur = round(float(iois[i] / base), 2) if i < len(iois) else 1.0
        steps.append({"beat": rel_beat, "durBeats": min(2.0, max(0.25, dur)), "accent": accent})

    return {"source": "onset_fallback", "median_beat_sec": round(base, 3), "steps": steps}


def main():
    parser = argparse.ArgumentParser(description="Extract a rhythmic/melodic motif JSON from reference audio.")
    parser.add_argument("input", help="Path to reference audio (.wav, .ogg, .oga, .mp3)")
    parser.add_argument("--out", help="Optional output JSON path")
    parser.add_argument("--max-sec", type=int, default=45)
    args = parser.parse_args()

    ext = os.path.splitext(args.input)[1].lower()
    tmp_wav = None
    try:
        wav_path = args.input if ext == ".wav" else decode_to_temp_wav(args.input, args.max_sec)
        if wav_path != args.input:
            tmp_wav = wav_path
        x, sr = load_wav_mono(wav_path)
        motif = extract_rhythmic_motif(x, sr)
        motif["file"] = os.path.basename(args.input)
        text = json.dumps(motif, indent=2, ensure_ascii=False)
        if args.out:
            os.makedirs(os.path.dirname(os.path.abspath(args.out)), exist_ok=True)
            with open(args.out, "w", encoding="utf-8") as f:
                f.write(text)
            print(f"SAVED: {args.out}")
        else:
            print(text)
    finally:
        if tmp_wav and os.path.exists(tmp_wav):
            os.remove(tmp_wav)


if __name__ == "__main__":
    main()

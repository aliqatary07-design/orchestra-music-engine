#!/usr/bin/env python3
"""
Audio Musicality & Reference Analyzer for MUSICmaker.

Computes dynamic range (crest factor, p95-p10 spread), silence/breath pockets,
frequency register balance, spectral centroid brightness/movement, onset flux
rubato (IOI CV), and Krumhansl-Schmuckler key/chroma entropy for any WAV file,
then compares the result against classical acoustic reference ranges.

Usage:
    python tools/analyze_audio.py path/to/track.wav
"""

import json
import sys
import wave
import numpy as np
from scipy.signal import stft, find_peaks

NOTE_NAMES = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"]
KRUM_MAJ = np.array([6.35, 2.23, 3.48, 2.33, 4.38, 4.09, 2.52, 5.19, 2.39, 3.66, 2.29, 2.88])
KRUM_MIN = np.array([6.33, 2.68, 3.52, 5.38, 2.60, 3.53, 2.54, 4.75, 3.98, 2.69, 3.34, 3.17])

# Measured benchmarks from references/public_domain/ (9 classical recordings)
CLASSICAL_BENCHMARKS = {
    "crest_factor_db": (12.7, 26.6),
    "dynamic_spread_p95_p10_db": (15.0, 32.2),
    "air_6k_plus_pct": (0.0, 1.5),
    "ioi_cv_rubato": (0.37, 1.17),
    "chroma_entropy_bits": (3.1, 3.5),
}


def load_wav_mono(path: str):
    with wave.open(path, "rb") as w:
        sr = w.getframerate()
        ch = w.getnchannels()
        sampwidth = w.getsampwidth()
        raw = w.readframes(w.getnframes())
    if sampwidth == 2:
        data = np.frombuffer(raw, dtype=np.int16).astype(np.float32) / 32768.0
    elif sampwidth == 4:
        data = np.frombuffer(raw, dtype=np.int32).astype(np.float32) / 2147483648.0
    else:
        raise ValueError(f"Unsupported WAV sample width: {sampwidth} bytes")
    if ch > 1:
        data = data.reshape(-1, ch).mean(axis=1)
    return data, sr


def estimate_key(chroma_mean):
    if np.std(chroma_mean) < 1e-9:
        return "unknown", 0.0
    best_key, best_corr = "unknown", -2.0
    for shift in range(12):
        c_maj = float(np.corrcoef(chroma_mean, np.roll(KRUM_MAJ, shift))[0, 1])
        c_min = float(np.corrcoef(chroma_mean, np.roll(KRUM_MIN, shift))[0, 1])
        if c_maj > best_corr:
            best_corr, best_key = c_maj, f"{NOTE_NAMES[shift]} major"
        if c_min > best_corr:
            best_corr, best_key = c_min, f"{NOTE_NAMES[shift]} minor"
    return best_key, round(best_corr, 3)


def analyze(x: np.ndarray, sr: int) -> dict:
    eps = 1e-9
    dur = len(x) / sr
    rms = float(np.sqrt(np.mean(x * x)) + eps)
    peak = float(np.max(np.abs(x)) + eps)
    rms_db = 20.0 * np.log10(rms)
    peak_db = 20.0 * np.log10(peak)
    crest_db = peak_db - rms_db

    win = int(sr * 0.1)
    n_frames = len(x) // win
    if n_frames > 1:
        framed = x[: n_frames * win].reshape(n_frames, win)
        fr_db = 20.0 * np.log10(np.sqrt(np.mean(framed * framed, axis=1) + eps))
        dyn_spread_db = float(np.percentile(fr_db, 95) - np.percentile(fr_db, 10))
        breath_pct = float(np.mean(fr_db < (peak_db - 32.0)) * 100.0)
    else:
        dyn_spread_db, breath_pct = 0.0, 0.0

    freqs, times, Z = stft(x, fs=sr, nperseg=2048, noverlap=1536)
    mag = np.abs(Z)
    power = mag * mag
    total_power = float(np.sum(power) + eps)

    bands = {
        "sub_bass_20_120": (20, 120),
        "low_mid_120_400": (120, 400),
        "mid_400_2000": (400, 2000),
        "upper_mid_2k_6k": (2000, 6000),
        "air_6k_plus": (6000, sr / 2),
    }
    band_pct = {
        k: round(float(np.sum(power[(freqs >= lo) & (freqs < hi)]) / total_power * 100.0), 1)
        for k, (lo, hi) in bands.items()
    }

    centroid = np.sum(freqs[:, None] * mag, axis=0) / (np.sum(mag, axis=0) + eps)
    flux = np.sum(np.maximum(np.diff(mag, axis=1), 0.0), axis=0)
    flux_norm = (flux - np.mean(flux)) / (np.std(flux) + eps)
    hop_sec = float(times[1] - times[0]) if len(times) > 1 else 0.023
    onset_peaks, _ = find_peaks(flux_norm, height=0.85, distance=max(1, int(0.11 / hop_sec)))

    if len(onset_peaks) >= 4:
        ioi = np.diff(onset_peaks) * hop_sec
        ioi_clip = ioi[(ioi > 0.1) & (ioi < 3.0)]
        ioi_cv = round(float(np.std(ioi_clip) / (np.mean(ioi_clip) + eps)), 3) if len(ioi_clip) >= 3 else 0.0
    else:
        ioi_cv = 0.0

    chroma_mask = (freqs >= 55.0) & (freqs <= 2000.0)
    midi = 69.0 + 12.0 * np.log2(freqs[chroma_mask] / 440.0)
    pc = np.round(midi).astype(int) % 12
    p_sub = power[chroma_mask, :]
    chroma = np.zeros((12, p_sub.shape[1]), dtype=np.float32)
    for k in range(12):
        idx = pc == k
        if np.any(idx):
            chroma[k] = np.sum(p_sub[idx], axis=0)
    chroma_mean = np.mean(chroma / (np.sum(chroma, axis=0) + eps), axis=1)
    est_key, key_corr = estimate_key(chroma_mean)
    p_dist = chroma_mean / (np.sum(chroma_mean) + eps)
    entropy = round(float(-np.sum(p_dist * np.log2(p_dist + eps))), 2)

    checks = {
        "crest_factor_db": (round(crest_db, 1), CLASSICAL_BENCHMARKS["crest_factor_db"]),
        "dynamic_spread_p95_p10_db": (round(dyn_spread_db, 2), CLASSICAL_BENCHMARKS["dynamic_spread_p95_p10_db"]),
        "air_6k_plus_pct": (band_pct["air_6k_plus"], CLASSICAL_BENCHMARKS["air_6k_plus_pct"]),
        "ioi_cv_rubato": (ioi_cv, CLASSICAL_BENCHMARKS["ioi_cv_rubato"]),
        "chroma_entropy_bits": (entropy, CLASSICAL_BENCHMARKS["chroma_entropy_bits"]),
    }

    return {
        "duration_sec": round(dur, 2),
        "rms_db": round(rms_db, 1),
        "peak_db": round(peak_db, 1),
        "crest_factor_db": round(crest_db, 1),
        "dynamic_spread_p95_p10_db": round(dyn_spread_db, 2),
        "breath_below_minus32db_pct": round(breath_pct, 1),
        "bands_pct": band_pct,
        "spectral_centroid_mean_hz": round(float(np.mean(centroid)), 1),
        "spectral_centroid_std_hz": round(float(np.std(centroid)), 1),
        "onset_rate_per_sec": round(float(len(onset_peaks) / max(dur, 1.0)), 2),
        "ioi_cv_rubato": ioi_cv,
        "estimated_key": est_key,
        "key_correlation": key_corr,
        "chroma_entropy_bits": entropy,
        "benchmark_comparison": {
            k: {
                "value": val,
                "target_range": [lo, hi],
                "in_range": bool(lo <= val <= hi),
            }
            for k, (val, (lo, hi)) in checks.items()
        },
    }


def main():
    if len(sys.argv) < 2:
        print("Usage: python tools/analyze_audio.py <path-to-wav>")
        sys.exit(1)
    x, sr = load_wav_mono(sys.argv[1])
    report = analyze(x, sr)
    print(json.dumps(report, indent=2, ensure_ascii=False))


if __name__ == "__main__":
    main()

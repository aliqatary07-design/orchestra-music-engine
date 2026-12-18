#!/usr/bin/env python3
"""
Offline Reference-to-Style Profile Extractor for MUSICmaker.

Analyzes any reference audio file (.wav, .ogg, .oga, .mp3) using ffmpeg + numpy/scipy
and outputs a compact StyleProfile JSON capturing its dynamic range, rubato looseness,
spectral balance, brightness movement, and harmonic entropy.

Usage:
    python tools/extract_style.py references/public_domain/mozart/mozart_lacrimosa.ogg --out references/styles/lacrimosa.json
"""

import argparse
import json
import os
import subprocess
import tempfile
from analyze_audio import analyze, load_wav_mono

DEFAULT_FFMPEG = r"C:\Program Files\Softdeluxe\Free Download Manager\ffmpeg.exe"


def find_ffmpeg() -> str:
    if os.path.exists(DEFAULT_FFMPEG):
        return DEFAULT_FFMPEG
    return "ffmpeg"


def decode_to_temp_wav(src_path: str, max_sec: int = 120) -> str:
    fd, wav_path = tempfile.mkstemp(suffix=".wav", prefix="musicmaker_style_")
    os.close(fd)
    cmd = [
        find_ffmpeg(), "-y", "-v", "error",
        "-i", src_path,
        "-t", str(max_sec),
        "-ac", "1",
        "-ar", "22050",
        "-sample_fmt", "s16",
        wav_path,
    ]
    subprocess.run(cmd, check=True)
    return wav_path


def build_style_profile(src_path: str, metrics: dict) -> dict:
    ioi_cv = metrics["ioi_cv_rubato"]
    air_pct = metrics["bands_pct"]["air_6k_plus"]
    dyn_spread = metrics["dynamic_spread_p95_p10_db"]

    recommended_space = (
        "grand_cathedral"
        if dyn_spread >= 25.0 or metrics["breath_below_minus32db_pct"] >= 35.0
        else "opera_hall"
        if dyn_spread >= 14.0
        else "chamber_hall"
    )
    recommended_humanization = round(min(1.0, max(0.35, ioi_cv * 0.9)), 2)
    recommended_reverb = round(min(0.8, max(0.28, metrics["breath_below_minus32db_pct"] / 80.0 + 0.25)), 2)

    return {
        "source_file": os.path.basename(src_path),
        "acoustic_metrics": {
            "crest_factor_db": metrics["crest_factor_db"],
            "dynamic_spread_p95_p10_db": dyn_spread,
            "breath_below_minus32db_pct": metrics["breath_below_minus32db_pct"],
            "spectral_centroid_mean_hz": metrics["spectral_centroid_mean_hz"],
            "spectral_centroid_std_hz": metrics["spectral_centroid_std_hz"],
            "air_6k_plus_pct": air_pct,
            "ioi_cv_rubato": ioi_cv,
            "estimated_key": metrics["estimated_key"],
            "chroma_entropy_bits": metrics["chroma_entropy_bits"],
            "bands_pct": metrics["bands_pct"],
        },
        "engine_recommendations": {
            "acousticSpace": recommended_space,
            "humanization": recommended_humanization,
            "reverbMix": recommended_reverb,
            "palette": "cinematic_orchestra" if air_pct <= 2.0 else "modern_tech",
        },
    }


def main():
    parser = argparse.ArgumentParser(description="Extract a MUSICmaker StyleProfile JSON from reference audio.")
    parser.add_argument("input", help="Path to reference audio file (.wav, .ogg, .oga, .mp3)")
    parser.add_argument("--out", help="Optional output JSON path")
    parser.add_argument("--max-sec", type=int, default=120, help="Max seconds to analyze (default: 120)")
    args = parser.parse_args()

    ext = os.path.splitext(args.input)[1].lower()
    tmp_wav = None
    try:
        wav_path = args.input if ext == ".wav" else decode_to_temp_wav(args.input, args.max_sec)
        if wav_path != args.input:
            tmp_wav = wav_path
        x, sr = load_wav_mono(wav_path)
        metrics = analyze(x, sr)
        profile = build_style_profile(args.input, metrics)
        text = json.dumps(profile, indent=2, ensure_ascii=False)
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

import argparse
import json
from pathlib import Path
import re
import subprocess

import imageio_ffmpeg
import numpy as np


ROOT = Path(__file__).resolve().parents[1]
CAST = ROOT / "packages/content/src/crew-voices.json"
OUTPUT = ROOT / "apps/client/src/assets/voices"
FFMPEG = imageio_ffmpeg.get_ffmpeg_exe()


def create_engine(directory):
    import sherpa_onnx

    model = sherpa_onnx.OfflineTtsKokoroModelConfig(
        model=str(directory / "model.onnx"),
        voices=str(directory / "voices.bin"),
        tokens=str(directory / "tokens.txt"),
        lexicon=str(directory / "lexicon-zh.txt"),
        data_dir=str(directory / "espeak-ng-data"),
        lang="zh",
    )
    config = sherpa_onnx.OfflineTtsModelConfig(kokoro=model, num_threads=4)
    return sherpa_onnx.OfflineTts(sherpa_onnx.OfflineTtsConfig(model=config))


def render(engine, row, path):
    audio = engine.generate(row.get("reading", row["text"]), sid=row["speaker"], speed=row["speed"])
    rate = audio.sample_rate
    samples = np.asarray(audio.samples, dtype="<f4")
    active = np.flatnonzero(np.abs(samples) > 0.003)
    if not active.size:
        raise ValueError(f"No speech for {path.stem}")
    start = max(0, active[0] - round(rate * 0.035))
    end = active[-1] + round(rate * 0.075)
    pauses = np.where(np.diff(active) > rate * 0.22)[0]
    keep = np.ones(len(samples), dtype=bool)
    for offset in pauses:
        keep[active[offset] + round(rate * 0.1):active[offset + 1] - round(rate * 0.1)] = False
    speech = samples[start:end][keep[start:end]]
    filters = ["highpass=f=75"]
    if len(speech) > rate * 1.84:
        filters.append(f"atempo={min(1.22, len(speech) / (rate * 1.84)):.3f}")
    if "-mechanical-" in path.stem:
        filters.append("aecho=0.85:0.9:13|27:0.23|0.1")
    elif "-undead-" in path.stem or "-elemental-" in path.stem:
        filters.append("aecho=0.85:0.9:65|105:0.13|0.07")
    source = [FFMPEG, "-nostats", "-f", "f32le", "-ar", str(rate), "-ac", "1", "-i", "-"]
    measured = subprocess.run([
        *source, "-af", ",".join([*filters, "ebur128"]), "-f", "null", "-",
    ], check=True, input=speech.tobytes(), capture_output=True)
    loudness = float(re.findall(rb"I:\s+(-?[\d.]+) LUFS", measured.stderr)[-1])
    filters.extend([f"volume={-18 - loudness:.1f}dB", "alimiter=limit=0.72:level=0:latency=1:release=50"])
    subprocess.run([
        *source, "-v", "error",
        "-af", ",".join(filters), "-ar", "24000", "-ac", "1", "-c:a", "libmp3lame",
        "-b:a", "64k", "-y", str(path),
    ], check=True, input=speech.tobytes())


def check(path):
    decoded = subprocess.run([
        FFMPEG, "-nostats", "-xerror", "-i", str(path), "-af", "ebur128", "-f", "f32le", "-",
    ], check=True, capture_output=True)
    if b"24000 Hz, mono" not in decoded.stderr:
        raise ValueError(f"Expected 24 kHz mono for {path.stem}")
    loudness = float(re.findall(rb"I:\s+(-?[\d.]+) LUFS", decoded.stderr)[-1])
    samples = np.frombuffer(decoded.stdout, dtype="<f4")
    duration = len(samples) / 24000
    if not 0.55 <= duration <= 3 or not -21 <= loudness <= -16 or np.max(np.abs(samples)) >= 1:
        raise ValueError(f"Check length or level of {path.stem} ({duration:.2f}s, {loudness} LUFS)")
    return duration


def main():
    parser = argparse.ArgumentParser()
    mode = parser.add_mutually_exclusive_group(required=True)
    mode.add_argument("--model", type=Path, help="Extracted kokoro-multi-lang-v1_1 directory")
    mode.add_argument("--check", action="store_true", help="Only decode and validate the existing MP3 files")
    parser.add_argument("ids", nargs="*", help="Limit to these unit IDs")
    args = parser.parse_args()
    cast = json.loads(CAST.read_text(encoding="utf-8"))
    ids = args.ids or list(cast)
    if not args.check:
        engine = create_engine(args.model)
        OUTPUT.mkdir(parents=True, exist_ok=True)
    durations = []
    for unit_id in ids:
        row = cast[unit_id]
        path = OUTPUT / f"{unit_id}.mp3"
        if not args.check:
            render(engine, row, path)
        durations.append(check(path))
        print(f"{unit_id} {durations[-1]:.2f}s", flush=True)
    print(f"{len(ids)} clips, {sum(1 <= time <= 2 for time in durations)} between 1 and 2 seconds")


if __name__ == "__main__":
    main()

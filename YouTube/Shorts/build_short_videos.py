#!/usr/bin/env python3
"""
YouTube Shorts Generator (Kokoro af_heart + faster-whisper + FFmpeg 1080x1920)
for *The Joke of Gods* by Walusimbi Leon.

Processes all 10 curated excerpts sequentially inside a single workflow job,
reusing loaded Kokoro and Whisper models across clips, enforcing 30s-60s duration,
rendering 1080x1920 vertical videos with cover art and live word-highlighted text,
and outputting all 10 MP4 + SRT files to --output-dir.
"""

from __future__ import annotations

import argparse
import json
import os
import re
import shutil
import subprocess
import sys
import time
from pathlib import Path
from typing import Any, Dict, List, Optional

BASE_DIR = Path(__file__).resolve().parent
AUDIOBOOKS_DIR = BASE_DIR.parent / "Audiobooks"
REPO_ROOT = BASE_DIR.parent.parent
MANIFEST_PATH = BASE_DIR / "shorts_manifest.json"

if str(AUDIOBOOKS_DIR) not in sys.path:
    sys.path.insert(0, str(AUDIOBOOKS_DIR))

from generate_audiobook import (  # noqa: E402
    KokoroEngine,
    SAMPLE_RATE,
    SPEAKER_SWITCH_PAUSE_SEC,
    parse_script_file,
)
from generate_subtitles import (  # noqa: E402
    align_script_to_whisper,
    group_phrases,
    parse_script_tokens,
    write_ass_subtitles,
    write_srt_subtitles,
)
from voices import CHARACTER_PROFILES, get_voice_profile  # noqa: E402


def _run_checked(cmd: List[str], label: str) -> None:
    res = subprocess.run(cmd, capture_output=True, text=True)
    if res.returncode != 0:
        raise RuntimeError(f"{label} failed (exit {res.returncode}):\n{res.stderr}")


def _probe_duration(path: Path) -> float:
    out = subprocess.check_output(
        [
            "ffprobe",
            "-v",
            "error",
            "-show_entries",
            "format=duration",
            "-of",
            "default=noprint_wrappers=1:nokey=1",
            str(path),
        ],
        text=True,
    ).strip()
    return float(out)


def _slug_filename(prefix: str, num: int, ext: str) -> str:
    safe_prefix = re.sub(r"[^A-Za-z0-9._-]+", "_", prefix).strip("_") or "The_Joke_of_Gods"
    return f"{safe_prefix}_Short_{num:02d}.{ext}"


def build_all_shorts(
    manifest_path: Path,
    output_dir: Path,
    repo_prefix: str = "The-Joke-of-Gods",
    speed: str = "0.85",
    bitrate: str = "128k",
    audio_bitrate: str = "128k",
    whisper_model: str = "base.en",
    font_size: int = 72,
    alignment: int = 2,
    margin_v: int = 620,
    margin_l: int = 70,
    margin_r: int = 70,
    line_wrap_chars: int = 15,
    max_words: int = 4,
    max_chars: int = 26,
    fps: int = 12,
    preset: str = "superfast",
    crf: int = 23,
    min_sec: float = 30.5,
    max_sec: float = 59.0,
    device: Optional[str] = None,
    dry_run: bool = False,
) -> List[Dict[str, Any]]:
    items: List[Dict[str, Any]] = json.loads(manifest_path.read_text(encoding="utf-8"))
    if not items:
        raise ValueError(f"Empty manifest: {manifest_path}")

    print(f"Loaded {len(items)} short video definitions from {manifest_path}")
    for item in items:
        script_path = REPO_ROOT / item["script"]
        cover_path = REPO_ROOT / item["cover"]
        if not script_path.is_file():
            raise FileNotFoundError(f"Missing short script: {script_path}")
        if not cover_path.is_file():
            raise FileNotFoundError(f"Missing cover photo: {cover_path}")
        events, speaker_counts = parse_script_file(script_path)
        speech_cnt = sum(1 for e in events if e.kind == "speech")
        print(
            f"  Short {item['num']:02d}: {item['title']} "
            f"({item['words']} words, {speech_cnt} segments, speakers={list(speaker_counts.keys())})"
        )

    if dry_run:
        print(
            f"[Dry Run] All {len(items)} scripts and cover photos verified cleanly "
            f"(voice={CHARACTER_PROFILES['NARRATOR'].voice_id}, speed={speed}, bitrate={bitrate})."
        )
        return []

    ffmpeg_bin = shutil.which("ffmpeg")
    ffprobe_bin = shutil.which("ffprobe")
    if not ffmpeg_bin or not ffprobe_bin:
        raise RuntimeError("ffmpeg and ffprobe are required to build short videos.")

    import numpy as np
    import soundfile as sf
    from faster_whisper import WhisperModel

    output_dir.mkdir(parents=True, exist_ok=True)
    scratch_dir = output_dir / "_scratch"
    scratch_dir.mkdir(parents=True, exist_ok=True)

    print(f"\n[1/3] Initializing Kokoro TTS (voice={CHARACTER_PROFILES['NARRATOR'].voice_id})...")
    kokoro_engine = KokoroEngine(device=device)

    print(f"[2/3] Loading faster-whisper '{whisper_model}' (cpu/int8)...")
    whisper = WhisperModel(whisper_model, device="cpu", compute_type="int8")

    results: List[Dict[str, Any]] = []
    t_total = time.time()

    for item in items:
        num = int(item["num"])
        title = item["title"]
        script_path = REPO_ROOT / item["script"]
        cover_path = REPO_ROOT / item["cover"]
        print(f"\n=== Producing Short {num:02d}/{len(items)}: {title} ===")

        raw_wav = scratch_dir / f"short_{num:02d}_raw.wav"
        clip_mp3 = scratch_dir / f"short_{num:02d}.mp3"
        wav16k = scratch_dir / f"short_{num:02d}_16k.wav"
        ass_path = scratch_dir / f"short_{num:02d}.ass"

        mp4_name = _slug_filename(repo_prefix, num, "mp4")
        srt_name = _slug_filename(repo_prefix, num, "srt")
        mp4_path = output_dir / mp4_name
        srt_path = output_dir / srt_name

        # 1. Synthesize raw Kokoro audio
        events, _ = parse_script_file(script_path)
        prev_speaker: Optional[str] = None
        pieces: List[np.ndarray] = [np.zeros(int(SAMPLE_RATE * 0.35), dtype=np.float32)]

        for ev in events:
            if ev.kind == "pause":
                n_s = int(SAMPLE_RATE * ev.pause_seconds)
                if n_s > 0:
                    pieces.append(np.zeros(n_s, dtype=np.float32))
                continue
            speaker = ev.speaker or "NARRATOR"
            profile = get_voice_profile(speaker)
            if prev_speaker is not None and prev_speaker != speaker:
                pieces.append(np.zeros(int(SAMPLE_RATE * SPEAKER_SWITCH_PAUSE_SEC), dtype=np.float32))
            arr = kokoro_engine.synthesize_line(profile, ev.text or "")
            if arr.size > 0:
                peak = float(np.max(np.abs(arr)))
                if peak > 0.98:
                    arr = arr * (0.98 / peak)
                pieces.append(arr)
                pieces.append(np.zeros(int(SAMPLE_RATE * 0.25), dtype=np.float32))
            prev_speaker = speaker

        pieces.append(np.zeros(int(SAMPLE_RATE * 0.45), dtype=np.float32))
        full_audio = np.concatenate(pieces)
        sf.write(str(raw_wav), full_audio, SAMPLE_RATE, subtype="PCM_16")

        # 2. Apply SPEED=0.85, verify 30s..60s duration, encode MP3 at 128k
        base_speed = float(speed)
        raw_dur = _probe_duration(raw_wav)
        est_dur = raw_dur / base_speed
        eff_speed = base_speed
        pad_tail = 0.0

        if est_dur > max_sec:
            # Gentle tempo adjustment only if needed so clip stays strictly under 60s
            eff_speed = min(1.35, raw_dur / (max_sec - 0.5))
            print(f"  [Duration Guard] Estimated {est_dur:.1f}s > {max_sec}s; adjusting tempo to {eff_speed:.3f}")
        elif est_dur < min_sec:
            pad_tail = (min_sec + 0.5) - est_dur
            print(f"  [Duration Guard] Estimated {est_dur:.1f}s < {min_sec}s; padding {pad_tail:.1f}s tail")

        af_chain = []
        if abs(eff_speed - 1.0) > 1e-3:
            af_chain.append(f"atempo={eff_speed:.4f}")
        if pad_tail > 0.0:
            af_chain.append(f"apad=pad_dur={pad_tail:.2f}")

        mp3_cmd = [ffmpeg_bin, "-y", "-i", str(raw_wav)]
        if af_chain:
            mp3_cmd.extend(["-af", ",".join(af_chain)])
        mp3_cmd.extend([
            "-ar", "44100",
            "-ac", "1",
            "-codec:a", "libmp3lame",
            "-b:a", bitrate,
            str(clip_mp3),
            "-loglevel", "warning",
        ])
        _run_checked(mp3_cmd, f"MP3 encode Short {num:02d}")
        raw_wav.unlink(missing_ok=True)

        clip_dur = _probe_duration(clip_mp3)
        print(f"  Audio ready: {clip_dur:.2f}s ({bitrate}, eff_speed={eff_speed:.2f})")

        # 3. Extract 16k WAV and run Whisper alignment
        _run_checked(
            [
                ffmpeg_bin, "-y", "-i", str(clip_mp3),
                "-vn", "-ac", "1", "-ar", "16000", "-c:a", "pcm_s16le",
                str(wav16k), "-loglevel", "warning",
            ],
            f"WAV 16k extract Short {num:02d}",
        )

        from generate_subtitles import TimedWord  # noqa: E402

        segments, _info = whisper.transcribe(
            str(wav16k),
            language="en",
            word_timestamps=True,
            vad_filter=True,
            vad_parameters={"min_silence_duration_ms": 200},
        )
        whisper_words: List[TimedWord] = []
        for seg in segments:
            for w in getattr(seg, "words", None) or []:
                txt = (w.word or "").strip()
                if not txt:
                    continue
                ws = max(0.0, float(w.start))
                we = max(ws + 0.04, float(w.end))
                whisper_words.append(TimedWord(text=txt, start=ws, end=we))
        wav16k.unlink(missing_ok=True)

        script_tokens = parse_script_tokens(script_path)
        aligned_words, ratio = align_script_to_whisper(
            script_tokens, whisper_words, total_duration=clip_dur
        )
        final_words = aligned_words if ratio >= 0.35 else whisper_words
        print(f"  Subtitle alignment: {ratio * 100:.1f}% ({len(final_words)} words)")

        phrases = group_phrases(
            final_words,
            max_words=max_words,
            max_chars=max_chars,
            pause_break_sec=0.55,
        )
        write_ass_subtitles(
            phrases,
            ass_path,
            pause_clear_sec=0.55,
            font_name="DejaVu Sans",
            font_size=font_size,
            alignment=alignment,
            margin_v=margin_v,
            margin_l=margin_l,
            margin_r=margin_r,
            play_res_x=1080,
            play_res_y=1920,
            line_wrap_chars=line_wrap_chars,
        )
        write_srt_subtitles(phrases, srt_path, pause_clear_sec=0.55)

        # 4. Render 1080x1920 YouTube Short with blurred cosmos + top cover card + live captions
        ass_escaped = str(ass_path).replace("\\", "/").replace(":", "\\:")
        filter_complex = (
            "[0:v]split=2[bg][fg];"
            "[bg]scale=1080:1920:force_original_aspect_ratio=increase,"
            "crop=1080:1920,boxblur=24:4,eq=brightness=-0.24:saturation=0.95[bgdark];"
            "[fg]scale=1080:-1[cover];"
            f"[bgdark][cover]overlay=0:110,ass={ass_escaped},format=yuv420p[vout]"
        )

        _run_checked(
            [
                ffmpeg_bin,
                "-y",
                "-loop", "1",
                "-framerate", str(fps),
                "-i", str(cover_path),
                "-i", str(clip_mp3),
                "-filter_complex", filter_complex,
                "-map", "[vout]",
                "-map", "1:a:0",
                "-t", f"{clip_dur:.3f}",
                "-c:v", "libx264",
                "-tune", "stillimage",
                "-preset", preset,
                "-crf", str(crf),
                "-r", str(fps),
                "-c:a", "aac",
                "-b:a", audio_bitrate,
                "-ar", "44100",
                "-shortest",
                "-movflags", "+faststart",
                str(mp4_path),
                "-loglevel", "warning",
            ],
            f"Render MP4 Short {num:02d}",
        )

        clip_mp3.unlink(missing_ok=True)
        ass_path.unlink(missing_ok=True)

        final_dur = _probe_duration(mp4_path)
        size_mb = mp4_path.stat().st_size / (1024 * 1024)
        print(f"  [Done] {mp4_name} ({final_dur:.1f}s, {size_mb:.1f} MB)")

        results.append(
            {
                "num": num,
                "title": title,
                "mp4_name": mp4_name,
                "srt_name": srt_name,
                "duration_sec": round(final_dur, 1),
                "size_mb": round(size_mb, 2),
                "words": item["words"],
            }
        )

    shutil.rmtree(scratch_dir, ignore_errors=True)
    summary_path = output_dir / "shorts_summary.json"
    summary_path.write_text(json.dumps(results, indent=2) + "\n", encoding="utf-8")
    print(f"\nAll {len(results)} short videos generated in {time.time() - t_total:.1f}s!")
    return results


def main(argv: Optional[List[str]] = None) -> int:
    parser = argparse.ArgumentParser(
        description="Build all 10 YouTube Shorts with Kokoro af_heart + Whisper captions."
    )
    parser.add_argument("--manifest", type=Path, default=MANIFEST_PATH)
    parser.add_argument("--output-dir", type=Path, default=REPO_ROOT / "dist")
    parser.add_argument("--repo-prefix", default=os.environ.get("REPO_NAME", "The-Joke-of-Gods"))
    parser.add_argument("--speed", default=os.environ.get("SPEED", "0.85"))
    parser.add_argument("--bitrate", default=os.environ.get("BITRATE", "128k"))
    parser.add_argument("--audio-bitrate", default=os.environ.get("AUDIO_BITRATE", "128k"))
    parser.add_argument("--model", default=os.environ.get("WHISPER_MODEL", "base.en"))
    parser.add_argument("--font-size", type=int, default=int(os.environ.get("FONT_SIZE", "72")))
    parser.add_argument("--alignment", type=int, default=int(os.environ.get("ALIGNMENT", "2")))
    parser.add_argument("--margin-v", type=int, default=int(os.environ.get("MARGIN_V", "620")))
    parser.add_argument("--margin-l", type=int, default=70)
    parser.add_argument("--margin-r", type=int, default=70)
    parser.add_argument("--line-wrap-chars", type=int, default=15)
    parser.add_argument("--max-words", type=int, default=4)
    parser.add_argument("--max-chars", type=int, default=26)
    parser.add_argument("--fps", type=int, default=int(os.environ.get("FPS", "12")))
    parser.add_argument("--preset", default=os.environ.get("PRESET", "superfast"))
    parser.add_argument("--crf", type=int, default=int(os.environ.get("CRF", "23")))
    parser.add_argument("--device", default=None, choices=["cpu", "cuda", "mps"])
    parser.add_argument("--dry-run", action="store_true")
    args = parser.parse_args(argv)

    build_all_shorts(
        manifest_path=args.manifest,
        output_dir=args.output_dir,
        repo_prefix=args.repo_prefix,
        speed=args.speed,
        bitrate=args.bitrate,
        audio_bitrate=args.audio_bitrate,
        whisper_model=args.model,
        font_size=args.font_size,
        alignment=args.alignment,
        margin_v=args.margin_v,
        margin_l=args.margin_l,
        margin_r=args.margin_r,
        line_wrap_chars=args.line_wrap_chars,
        max_words=args.max_words,
        max_chars=args.max_chars,
        fps=args.fps,
        preset=args.preset,
        crf=args.crf,
        device=args.device,
        dry_run=args.dry_run,
    )
    return 0


if __name__ == "__main__":
    sys.exit(main())

"""Extract and audit Gym visual stills. Requires Pillow and opencv-python."""
import argparse
from collections import Counter, defaultdict
from concurrent.futures import ThreadPoolExecutor, as_completed
from hashlib import sha256
import json
import os
from pathlib import Path
import re
import subprocess
from zipfile import BadZipFile, ZipFile

import cv2
import numpy as np
from PIL import Image, ImageOps, ImageSequence

ROOT = Path(__file__).resolve().parents[1]
ASSETS = ROOT / "assets/gym-visual/stills"
OUTPUT = ROOT / ".expo/gym-visual-stills"
VERSION = 2
STATIC = re.compile(r"\b(isometric|static|hold|plank|stretch)\b", re.I)
COMPLEX = re.compile(r"\b(alternat\w*|circular|rotation|walk|run|jump|burpee|complex|combination)\b", re.I)
HOLD = re.compile(r"\bhold\b[^.]{0,85}\b(seconds|minutes|duration|as long|position)\b", re.I)
DYNAMIC_HOLD = re.compile(r"\b(twist|lift|raise|tap|rocking|dynamic|fly|adduction|wipers|push-up)\b", re.I)


def write(path, data):
    temp = path.with_suffix(path.suffix + ".tmp")
    temp.write_bytes(data)
    temp.replace(path)


def json_bytes(data):
    return (json.dumps(data, ensure_ascii=False, indent=2) + "\n").encode()


def white(frame):
    rgba = frame.convert("RGBA")
    canvas = Image.new("RGB", rgba.size, "white")
    canvas.paste(rgba, mask=rgba.getchannel("A"))
    return canvas


def valid(path):
    with Image.open(path) as image:
        image.load()
        if image.format != "WEBP" or image.size != (512, 512) or image.n_frames != 1:
            raise ValueError(f"Invalid WebP: {path}")


def archive_stills(files, digests):
    destination = OUTPUT / "illustrations.zip"
    names = [path.relative_to(ASSETS).as_posix() for path in files]
    if destination.exists():
        try:
            with ZipFile(destination) as archive:
                if archive.namelist() == names and all(
                    sha256(archive.read(name)).hexdigest() == digest
                    for name, digest in zip(names, digests, strict=True)
                ):
                    return
        except (BadZipFile, OSError):
            pass
    temporary = destination.with_suffix(".zip.tmp")
    with ZipFile(temporary, "w") as archive:
        for path, name in zip(files, names, strict=True):
            archive.write(path, name)
    temporary.replace(destination)


def process(source, row, cached, force, override):
    id_ = row["id"]
    destination = ASSETS / id_
    outputs = [destination / f"{phase}.webp" for phase in ("start", "end")]
    try:
        gif = (source / row["gif_url"]).read_bytes()
        thumb = (source / row["image"]).read_bytes()
        signature = sha256(gif + thumb + json_bytes([VERSION, row, override])).hexdigest()
        if not force and cached and cached.get("signature") == signature and "error" not in cached:
            try:
                for path, digest in zip(outputs, cached["outputs"], strict=True):
                    valid(path)
                    if sha256(path.read_bytes()).hexdigest() != digest:
                        raise ValueError("Changed output")
                return cached
            except (OSError, ValueError):
                pass
        with Image.open(source / row["image"]) as image:
            image.load()
        with Image.open(source / row["gif_url"]) as image:
            if image.format != "GIF":
                raise ValueError("Source is not a GIF")
            frames = [white(frame) for frame in ImageSequence.Iterator(image)]
        features = np.array([cv2.resize(np.asarray(frame), (72, 72), interpolation=cv2.INTER_AREA)
                             for frame in frames], dtype=np.float32)
        def distances(anchor):
            return np.mean(np.abs(features - features[anchor]), axis=(1, 2, 3))
        initial = distances(0)
        departures = np.flatnonzero(initial > max(0.4, float(initial.max()) * 0.10))
        setup_length = int(departures[0]) if len(departures) else len(frames)
        # Find a representative frame in the contiguous setup pose.
        setup = features[:setup_length]
        prototype = np.median(setup, axis=0)
        start = int(np.mean(np.abs(setup - prototype), axis=(1, 2, 3)).argmin())
        distance = distances(start)
        amplitude = float(distance.max())
        named_static = bool(STATIC.search(row["name"]))
        instructions = row.get("instructions", {}).get("en", "")
        held = named_static and not DYNAMIC_HOLD.search(row["name"]) and bool(HOLD.search(instructions))
        still = amplitude < (2.0 if held else 0.65)
        cyclic = bool(len(frames) > 3 and distance[-1] < max(0.65, amplitude * 0.25))
        # Choose the first substantial turning point, including repeated loops.
        threshold = amplitude * 0.82
        end = int(distance.argmax())
        for index in range(max(start + 1, setup_length), len(frames) - 1):
            if distance[index] >= threshold and distance[index] >= distance[index - 1] and distance[index] > distance[index + 1]:
                end = index
                break
        if still:
            end = start
        if override is not None:
            start, end = override
            if not 0 <= min(start, end) <= max(start, end) < len(frames):
                raise ValueError("Frame override outside GIF")
        flags = []
        if still and not named_static:
            flags.append("motion_missing_or_isometric")
        if not still and named_static and not held:
            flags.append("static_label_with_motion")
        if not still and (amplitude < 2 or distances(start)[end] < 1.2):
            flags.append("weak_phase_separation")
        if not still and (np.array_equal(features[start], features[end]) or frames[start].tobytes() == frames[end].tobytes()):
            flags.append("identical_dynamic_frames")
        if COMPLEX.search(row["name"]):
            flags.append("multiple_phases_or_continuous_movement")
        if not still and not cyclic and end == len(frames) - 1:
            flags.append("endpoint_at_gif_boundary")
        if not still and len(frames) > 2:
            jumps = np.mean(np.abs(np.diff(features, axis=0)), axis=(1, 2, 3))
            if float(jumps.max()) > max(3.0, float(np.median(jumps)) * 5, amplitude * 0.65):
                flags.append("abrupt_frame_transition")
        if any(not row.get("instruction_steps", {}).get(lang) for lang in ("en", "fr", "es")):
            flags.append("missing_instructions")
        destination.mkdir(parents=True, exist_ok=True)
        for path, index in zip(outputs, (start, end), strict=True):
            temp = path.with_suffix(".tmp")
            canvas = ImageOps.pad(frames[index], (512, 512), Image.Resampling.LANCZOS, color="white")
            canvas.save(temp, format="WEBP", quality=88, method=4, exact=True)
            valid(temp)
            temp.replace(path)
        digests = [sha256(path.read_bytes()).hexdigest() for path in outputs]
        if not still and digests[0] == digests[1] and "identical_dynamic_frames" not in flags:
            flags.append("identical_dynamic_frames")
        rendered = sha256()
        for frame in frames:
            rendered.update(frame.tobytes())
        return {"signature": signature, "gif": sha256(gif).hexdigest(), "renderedGif": rendered.hexdigest(), "frames": len(frames),
                "start": start, "end": end, "cyclic": cyclic, "static": still, "isometric": held,
                "amplitude": round(amplitude, 3), "flags": flags, "outputs": digests}
    except (OSError, ValueError, KeyError, cv2.error) as error:
        return {"error": str(error), "flags": ["processing_error"]}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("source", type=Path, help="Complete checkout of hasaneyldrm/exercises-dataset")
    parser.add_argument("--workers", type=int, default=min(8, os.cpu_count() or 1))
    parser.add_argument("--only", nargs="+", help="Force reprocessing of these exercise IDs")
    parser.add_argument("--overrides", type=Path, help="JSON mapping exercise IDs to zero-based start/end frame pairs")
    args = parser.parse_args()
    cv2.setNumThreads(1)
    OUTPUT.mkdir(parents=True, exist_ok=True)
    state_path = OUTPUT / "progress.jsonl"
    state = {}
    needs_separator = False
    if state_path.exists():
        saved = state_path.read_bytes()
        needs_separator = bool(saved and not saved.endswith(b"\n"))
        for line in saved.splitlines():
            try:
                id_, result = json.loads(line)
                state[id_] = result
            except (ValueError, UnicodeError):
                continue
    rows = json.loads((args.source / "data/exercises.json").read_text(encoding="utf-8"))
    ids = {row["id"] for row in rows}
    if len(ids) != len(rows) or any(not re.fullmatch(r"\d+", id_) for id_ in ids):
        parser.error("Source IDs must be numeric and unique")
    overrides = json.loads(args.overrides.read_text(encoding="utf-8")) if args.overrides else {}
    selected = set(args.only or [])
    if (selected | overrides.keys()) - ids:
        parser.error("Unknown exercise ID")
    work = [row for row in rows if not selected or row["id"] in selected]
    with ThreadPoolExecutor(max_workers=args.workers) as pool, state_path.open("ab") as progress:
        if needs_separator:
            progress.write(b"\n")
        futures = {pool.submit(process, args.source, row, state.get(row["id"]),
                               row["id"] in selected, overrides.get(row["id"])): row["id"] for row in work}
        from concurrent.futures import as_completed
        for count, future in enumerate(as_completed(futures), 1):
            id_ = futures[future]
            result = future.result()
            if state.get(id_) != result:
                progress.write(json.dumps([id_, result]).encode() + b"\n")
                progress.flush()
                state[id_] = result
            if count % 100 == 0:
                print(f"{count}/{len(work)}", flush=True)
    by_media = defaultdict(list)
    by_name = defaultdict(list)
    for row in rows:
        id_ = row["id"]
        if result := state.get(id_):
            if "renderedGif" in result:
                by_media[result["renderedGif"]].append(id_)
        name = re.sub(r"\s*\(version\s*\d+\)\s*$", "", row["name"].casefold())
        by_name[(name, row["equipment"], row["target"])].append(id_)
    duplicates = [group for groups in (by_media, by_name) for group in groups.values() if len(group) > 1]
    duplicate_ids = {id_ for group in duplicates for id_ in group}
    report = {}
    files = []
    digests = []
    for row in rows:
        id_ = row["id"]
        result = state.get(id_, {"flags": ["unprocessed"]})
        flags = result["flags"] + (["duplicate_candidate"] if id_ in duplicate_ids else [])
        paths = [ASSETS / id_ / f"{phase}.webp" for phase in ("start", "end")]
        if "error" not in result and "outputs" in result:
            try:
                for path, digest in zip(paths, result["outputs"], strict=True):
                    valid(path)
                    if sha256(path.read_bytes()).hexdigest() != digest:
                        raise ValueError(f"Changed output: {path}")
                files.extend(paths)
                digests.extend(result["outputs"])
            except (OSError, ValueError):
                flags.append("missing_or_corrupt_output")
        report[id_] = {**result, "name": row["name"], "flags": flags, "anatomicalValidation": "pending"}
    archive_stills(files, digests)
    summary = {"sourceCommit": subprocess.check_output(["git", "-C", str(args.source), "rev-parse", "HEAD"], text=True).strip(),
               "exercises": len(rows), "gifs": len(list((args.source / "videos").glob("*.gif"))),
               "thumbnails": len(list((args.source / "images").glob("*.*"))),
               "start": len(files) // 2, "end": len(files) // 2,
               "bytes": sum(path.stat().st_size for path in files),
               "needsReview": sum(bool(result["flags"]) for result in report.values()),
               "flags": Counter(flag for result in report.values() for flag in result["flags"]),
               "static": sum(result.get("static", False) for result in report.values()),
               "isometric": sum(result.get("isometric", False) for result in report.values()),
               "cyclic": sum(result.get("cyclic", False) for result in report.values())}
    write(OUTPUT / "report.json", json_bytes({"summary": summary, "duplicates": duplicates, "exercises": report}))
    print(json.dumps(summary), flush=True)


if __name__ == "__main__":
    main()

"""Verify local catalog assets and prepare a browser queue for visual review."""
import argparse
from collections import Counter
from hashlib import sha256
from html import escape
from pathlib import Path
import json
import os
from time import perf_counter

from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
MEDIA = ROOT / "assets" / "repdb"


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--output", type=Path, default=ROOT / ".expo" / "exercise-media-review")
    args = parser.parse_args()
    output = args.output.resolve()
    output.mkdir(parents=True, exist_ok=True)
    manifest = json.loads((MEDIA / "manifest.json").read_text(encoding="utf-8"))
    reviews = json.loads((ROOT / "src/fit/exercise-media-review.json").read_text(encoding="utf-8"))
    generated = (ROOT / "src/fit/exercise-catalog.generated.ts").read_text(encoding="utf-8")
    catalogue = {row["id"]: row for row in json.loads(generated.split(" = ", 1)[1].strip().rstrip(";"))}
    cards = []
    started = perf_counter()
    counts = Counter()
    invalid = []
    checks = {}
    for entry in manifest["exercises"]:
        exercise = "repdb:" + entry["id"]
        row = catalogue.get(exercise)
        review = reviews.get(exercise, {})
        if row is None:
            continue
        counts["catalogue"] += 1
        counts["eligibleSource"] += int(row["eligible"])
        counts[review.get("status", "technical-only")] += 1
        counts["blocked"] += int(row["eligible"] and (review.get("status") == "incorrect" or review.get("blockGeneration", False)))
        counts["observed"] += len(review.get("observed", []))
        counts["hidden"] += int(review.get("hidePeak", False))
        counts["pairs"] += int({"start", "peak"}.issubset(entry["media"]) and not review.get("hidePeak"))
        counts["eligiblePairs"] += int(row["eligible"] and {"start", "peak"}.issubset(entry["media"]) and not review.get("hidePeak"))
        counts["spanishSource"] += int(bool(row["nameEs"] and row["instructionsEs"]))
        pictures = []
        for phase, item in entry["media"].items():
            path = MEDIA / item.get("file", "__missing__")
            if path not in checks:
                try:
                    with Image.open(path) as image:
                        image.load()
                        checks[path] = (image.format, max(image.size), getattr(image, "is_animated", False), sha256(path.read_bytes()).hexdigest())
                except OSError:
                    checks[path] = None
            result = checks[path]
            if result is None or result[0] != "WEBP" or result[1] > 512 or result[2] or result[3] != item.get("sha256"):
                invalid.append((exercise, phase))
                continue
            label = phase + (" (hidden in app)" if phase == "peak" and review.get("hidePeak") else "")
            src = Path(os.path.relpath(path, output)).as_posix()
            pictures.append(f'<figure><img loading="lazy" width="240" height="240" src="{escape(src)}"><figcaption>{escape(label)}</figcaption></figure>')
        state = review.get("status", "technical-only")
        steps = "".join(f"<li>{escape(step)}</li>" for step in row["instructions"])
        cards.append(f'<article data-state="{state}"><h2>{escape(row["name"])}</h2><p>{exercise} · {escape(str(row["equipment"]))} · {state}</p>'
                     f'<section>{"".join(pictures)}</section><ol>{steps}</ol><p>{escape(review.get("notes", ""))}</p></article>')
    report = dict(counts)
    report.update(filesChecked=len(checks), duplicateGroups=len(manifest["duplicates"]), invalid=invalid,
                  desktopAuditSeconds=round(perf_counter() - started, 2))
    (output / "report.json").write_text(json.dumps(report, indent=2), encoding="utf-8")
    header = (
        '<!doctype html><html lang="en"><meta charset="utf-8"><title>Exercise media review</title><style>'
        'body{font:16px system-ui;margin:24px}article{border-top:1px solid #bbb;padding:16px}section{display:flex;flex-wrap:wrap}'
        'figure{margin:4px}img{object-fit:contain}</style><h1>Exercise media review</h1>'
        '<p>Review limb count and joint positions, exercise and equipment matches, supports and grip, and consistency across phases. '
        'Record exact issues in exercise-media-review.json. File integrity alone does not establish correct form.</p>'
    )
    batches = [cards[index:index + 40] for index in range(0, len(cards), 40)]
    for index, batch in enumerate(batches, 1):
        (output / f'batch-{index:02}.html').write_text(
            header + '<p><a href="index.html">All review batches</a></p>' + "".join(batch), encoding="utf-8")
    (output / "index.html").write_text(header + '<ol>' + "".join(
        f'<li><a href="batch-{index:02}.html">Batch {index} ({len(batch)} exercises)</a></li>'
        for index, batch in enumerate(batches, 1)
    ) + '</ol>', encoding="utf-8")
    print(json.dumps(report))
    raise SystemExit(bool(invalid))


if __name__ == "__main__":
    main()

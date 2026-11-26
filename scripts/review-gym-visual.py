"""Produce offline contact sheets for the 204 unresolved Gym visual comparisons."""
import argparse
import json
import os
from pathlib import Path
import shutil
import textwrap

from PIL import Image, ImageDraw, ImageFont, ImageSequence, ImageChops, ImageStat

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / ".expo" / "gym-visual-review"


def frames(path):
    with Image.open(path) as gif:
        values = [frame.convert("RGB") for frame in ImageSequence.Iterator(gif)]
    first = values[0].resize((48, 48))
    peak = max(range(1, len(values)), key=lambda index: sum(
        ImageStat.Stat(ImageChops.difference(first, values[index].resize((48, 48)))).mean))
    indices = sorted({0, peak, max(1, peak // 2)})
    return [values[index] for index in indices]


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("source", type=Path)
    args = parser.parse_args()
    source = args.source.resolve()
    OUT.mkdir(parents=True, exist_ok=True)
    snapshot = OUT / "baseline.json"
    if not snapshot.exists():
        shutil.copyfile(ROOT / ".expo/gym-visual-matches.json", snapshot)
    cases = [item for item in json.loads(snapshot.read_text(encoding="utf8"))["decisions"] if item["status"] == "uncertain"]
    assert len(cases) == 204
    catalogue = json.loads((ROOT / "src/fit/exercise-catalog.generated.ts").read_text(encoding="utf8").split(" = ", 1)[1].strip().rstrip(";"))
    records = {item["id"]: item for item in catalogue}
    gym = {item["id"]: item for item in json.loads((source / "data/exercises.json").read_text(encoding="utf8"))}
    font_path = Path(os.environ.get("WINDIR", "C:/Windows")) / "Fonts" / "arial.ttf"
    font = ImageFont.truetype(str(font_path), 13) if font_path.exists() else ImageFont.load_default()
    links = []
    for offset in range(0, len(cases), 8):
        batch = cases[offset:offset + 8]
        sheet = Image.new("RGB", (1270, 154 * len(batch)), "white")
        draw = ImageDraw.Draw(sheet)
        for index, case in enumerate(batch):
            y = index * 154
            row = records[case["id"]]
            slug = case["id"].split(":")[-1]
            draw.line((0, y, 1269, y), fill="#758098")
            draw.text((4, y + 3), f"{offset + index + 1}: {row['name']}", fill="black", font=font)
            draw.text((4, y + 19), str(row["equipment"] or "bodyweight"), fill="black", font=font)
            for phase_index, phase in enumerate(["main", "start", "peak"]):
                path = ROOT / "assets/repdb" / f"{slug}-{phase}.webp"
                if path.exists():
                    with Image.open(path) as picture:
                        sheet.paste(picture.convert("RGB").resize((81, 81)), (2 + (0 if phase_index < 2 else 83), y + 37))
            for candidate_index, candidate in enumerate(case["candidates"][:4]):
                item = gym[candidate[0]]
                x = 173 + candidate_index * 273
                caption = textwrap.wrap(f"{item['id']} {item['name']}", width=36)[:2]
                draw.multiline_text((x, y + 3), "\n".join(caption), fill="black", font=font, spacing=0)
                for frame_index, frame in enumerate(frames(source / item["gif_url"])):
                    sheet.paste(frame.resize((85, 85)), (x + frame_index * 87, y + 37))
            draw.text((3, y + 122), textwrap.shorten(" ".join(row["instructions"]), width=168), fill="#253450", font=font)
        name = f"batch-{offset // 8 + 1:02}.jpg"
        sheet.save(OUT / name, quality=90)
        links.append(f'<li><a href="{name}">Cas {offset + 1} à {offset + len(batch)}</a></li>')
    (OUT / "index.html").write_text(
        '<!doctype html><html lang="fr"><meta charset="utf-8"><title>Revue Gym visual</title>'
        '<h1>Planches de contrôle Gym visual</h1><ol>' + "".join(links) + "</ol>",
        encoding="utf8",
    )
    print(f"{len(cases)} comparisons in {(len(cases) + 7) // 8} sheets: {OUT}")


if __name__ == "__main__":
    main()

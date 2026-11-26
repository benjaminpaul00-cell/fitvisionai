"""Match licensed Gym visual media to the existing FitVision exercise IDs."""
import argparse
from collections import Counter, defaultdict
from concurrent.futures import ThreadPoolExecutor
from difflib import SequenceMatcher
from hashlib import sha256
import json
from pathlib import Path
import re
import shutil
import subprocess

from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
FIT = ROOT / "src" / "fit"
OUT = ROOT / "assets" / "gym-visual"
INDEX = ROOT / ".expo" / "gym-visual-matches.json"
ATTRIBUTION = "© Gym visual — https://gymvisual.com/"

EQUIPMENT = {
    "dumbbell": {"dumbbell"}, "barbell": {"barbell"}, "ez_bar": {"ez barbell"},
    "kettlebell": {"kettlebell"}, "cable": {"cable"}, "smith_machine": {"smith machine"},
    "resistance_band": {"band", "resistance band"}, "loop_band": {"band", "resistance band"},
    "stability_ball": {"stability ball"}, "bosu_ball": {"bosu ball"}, "medicine_ball": {"medicine ball"},
    "ab_wheel": {"wheel roller", "roller"}, "trap_bar": {"trap bar"}, "stationary_bike": {"stationary bike"},
    "elliptical": {"elliptical machine"}, "sled": {"sled machine"}, "stair_climber": {"stepmill machine"},
    "flat_bench": {"body weight", "dumbbell", "barbell"}, "pull_up_bar": {"body weight"},
    "dip_station": {"body weight"}, "rings": {"body weight"}, "plyo_box": {"body weight"},
    "jump_rope": {"rope"}, "plates": {"weighted"},
}

MUSCLES = {
    "core": "abs obliques rectus_abdominis transverse_abdominis abdominals",
    "chest": "pectorals chest pectoralis_major pectoralis_minor",
    "shoulders": "delts deltoids shoulders anterior_deltoid posterior_deltoid lateral_deltoid infraspinatus_teres_minor",
    "lats": "lats latissimus_dorsi teres_major",
    "upper-back": "upper_back traps trapezius rhomboids levator_scapulae",
    "lower-back": "lower_back spine erector_spinae quadratus_lumborum",
    "arms-front": "biceps biceps_brachii brachialis brachioradialis",
    "arms-back": "triceps triceps_brachii",
    "forearms": "forearms forearm_flexors forearm_extensors wrist_flexors wrist_extensors",
    "glutes": "glutes gluteus_maximus gluteus_medius gluteus_minimus",
    "quads": "quads quadriceps", "hamstrings": "hamstrings", "calves": "calves gastrocnemius soleus",
    "adductors": "adductors", "abductors": "abductors", "hip-flexors": "hip_flexors",
}

MUSCLE_LOOKUP = {word: key for key, words in MUSCLES.items() for word in words.split()}
ALIASES = {
    "barbells": "barbell", "dumbbells": "dumbbell", "kettlebells": "kettlebell",
    "presses": "press", "curls": "curl", "squats": "squat", "raises": "raise", "rows": "row",
    "pushups": "pushup", "pullups": "pullup", "chinups": "chinup", "deadlifts": "deadlift",
    "crunches": "crunch", "dips": "dip", "lunges": "lunge", "pulldowns": "pulldown",
    "situps": "situp", "extensions": "extension", "flyes": "fly", "flies": "fly",
    "abdominals": "abdominal", "alternating": "alternate",
    "bicep": "biceps", "tricep": "triceps", "db": "dumbbell", "kb": "kettlebell",
    "stiff": "straight",
}


def tokens(value):
    value = value.lower().replace("body weight", "bodyweight")
    value = re.sub(r"\b(?:one|single)[ -](arm|leg)\b", r"single \1", value)
    value = re.sub(r"\s*\((?:male|female)\)\s*$", "", value)
    value = re.sub(r"\bsmith machine\b", "smith", value)
    value = re.sub(r"\bez barbell\b", "ez bar", value)
    value = re.sub(r"\b(push|pull|chin|sit)[ -]ups?\b", lambda m: m.group().replace("-", "").replace(" ", ""), value)
    return tuple(sorted(ALIASES.get(word, word) for word in re.findall(r"[a-z0-9]+", value)))


def equipment(row):
    value = row["equipment"]
    if value == "pull_up_bar" and "weighted" in tokens(row["name"]):
        return {"weighted"}
    if not value:
        return {"body weight"} if row["bodyweight"] else set()
    if value in EQUIPMENT:
        return EQUIPMENT[value]
    if value.endswith("_machine") or value in {"pec_deck", "leg_press", "leg_extension", "leg_curl", "hack_squat"}:
        return {"leverage machine", "sled machine", "assisted"}
    return set()


def keys(row):
    exact = tokens(row["name"])
    implied = {name.replace("_", " ") for name in [row["equipment"] or "bodyweight"]}
    if row["bodyweight"]:
        implied.add("bodyweight")
    variants = {exact, *(tokens(row["name"] + " " + name) for name in implied if not set(tokens(name)).issubset(exact))}
    if row["bodyweight"]:
        variants.add(tuple(word for word in exact if word != "bodyweight"))
    return variants


def muscle(value):
    return MUSCLE_LOOKUP.get(value.replace(" ", "_"), value.replace(" ", "_"))


def decision(row, candidate):
    expected = set(map(muscle, row["primary"]))
    secondary = set(map(muscle, row["secondary"]))
    target = muscle(candidate["target"])
    if row["equipment"] == "hip_abduction_machine" and "gluteus_medius" in row["primary"]:
        expected.add("abductors")
    return candidate["equipment"] in equipment(row) and (target in expected or target in secondary)


def asset(source, relative, folder, suffix):
    path = Path(relative)
    if len(path.parts) != 2 or path.parts[0] != folder or path.suffix.lower() != suffix or not re.fullmatch(r"[A-Za-z0-9-]+", path.stem):
        raise ValueError(f"Unexpected media path {relative}")
    result = source / path
    if result.resolve().parent != (source / folder).resolve():
        raise ValueError(f"Media path leaves source {relative}")
    return result


def import_match(source, row, candidate):
    gif = asset(source, candidate["gif_url"], "videos", ".gif")
    still = asset(source, candidate["image"], "images", ".jpg")
    if candidate["attribution"] != ATTRIBUTION:
        raise ValueError(f"Attribution mismatch for {candidate['id']}")
    with Image.open(gif) as picture:
        if picture.format != "GIF" or picture.n_frames < 2 or max(picture.size) > 180:
            raise ValueError(f"Invalid source GIF {gif.name}")
        frames, size, loop = picture.n_frames, picture.size, picture.info.get("loop")
        for index in range(frames):
            picture.seek(index)
            picture.load()
    with Image.open(still) as picture:
        if picture.format != "JPEG" or max(picture.size) > 180:
            raise ValueError(f"Invalid source still {still.name}")
        picture.load()
    name = row["id"].split(":")[-1]
    gif_out, still_out = OUT / (name + ".gif"), OUT / (name + ".jpg")
    source_bytes = gif.read_bytes()
    data = source_bytes
    if loop is None:
        packed = data[10]
        first_block = 13 + (3 * (2 ** ((packed & 7) + 1)) if packed & 128 else 0)
        data = data[:first_block] + b"\x21\xff\x0bNETSCAPE2.0\x03\x01\x00\x00\x00" + data[first_block:]
    elif loop != 0:
        raise ValueError(f"Source GIF uses a finite loop: {gif.name}")
    gif_out.write_bytes(data)
    with Image.open(gif_out) as output:
        if output.info.get("loop") != 0 or output.n_frames != frames:
            raise ValueError(f"Output GIF lost looping or frames: {gif.name}")
    shutil.copyfile(still, still_out)
    return dict(id=row["id"], sourceId=candidate["id"], sourceName=candidate["name"], gif=gif_out.name,
                still=still_out.name, frames=frames, size=size, loop=0,
                bytes=len(data) + still.stat().st_size, sourceSha256=sha256(source_bytes).hexdigest(),
                sha256=sha256(data).hexdigest())


def main():
    args = argparse.ArgumentParser(description=__doc__)
    args.add_argument("source", type=Path)
    args.add_argument("--inventory-only", action="store_true")
    options = args.parse_args()
    source = options.source.resolve()
    revision = subprocess.check_output(["git", "-C", str(source), "rev-parse", "HEAD"], text=True).strip()
    dataset = json.loads((source / "data" / "exercises.json").read_text(encoding="utf8"))
    catalogue = json.loads((FIT / "exercise-catalog.generated.ts").read_text(encoding="utf8").split(" = ", 1)[1].strip().rstrip(";"))
    source_ids = {item["id"]: item for item in dataset}
    reviewed = json.loads((FIT / "gym-visual-approved.json").read_text(encoding="utf8"))
    visual = json.loads((FIT / "gym-visual-visual-review.json").read_text(encoding="utf8"))
    if visual["revision"] != revision:
        raise ValueError("The visual review applies to a different source revision")
    visual_cases = visual["cases"]
    second_pass = json.loads((FIT / "gym-visual-second-pass.json").read_text(encoding="utf8"))
    if second_pass["revision"] != revision or visual_cases.keys() & second_pass["cases"].keys():
        raise ValueError("The second visual review overlaps the first or applies to a different revision")
    visual_cases.update(second_pass["cases"])
    index = defaultdict(list)
    for item in dataset:
        signature = tokens(item["name"])
        index[signature].append(item)
        if item["equipment"] == "body weight" and "bodyweight" in signature:
            index[tuple(word for word in signature if word != "bodyweight")].append(item)
    matched, report = [], []
    for row in catalogue:
        if not row["eligible"]:
            continue
        candidates = {item["id"]: item for key in keys(row) for item in index.get(key, [])}
        compatible = [item for item in candidates.values() if decision(row, item)]
        explicit = reviewed.get(row["id"])
        visual_case = visual_cases.get(row["id"])
        if visual_case:
            if explicit or len(compatible) == 1:
                raise ValueError(f"Visual review overlaps an existing match: {row['id']}")
            if visual_case["status"] == "confirmed":
                selected = visual_case["source"]
                if selected not in visual_case["candidates"]:
                    raise ValueError(f"Reviewed source was not among the original candidates: {row['id']}")
                item = source_ids[selected]
                matched.append((row, item))
                report.append(dict(id=row["id"], name=row["name"], status="exact", source=selected,
                                   sourceName=item["name"], verification="visual-gif", reviewNote=visual_case["note"]))
            else:
                suggestions = [source_ids[key] for key in visual_case["candidates"]]
                report.append(dict(id=row["id"], name=row["name"], status=visual_case["status"], reviewNote=visual_case["note"],
                                   candidates=[[item["id"], item["name"], item["equipment"], item["target"]] for item in suggestions]))
            continue
        if explicit:
            item = source_ids[explicit]
            if not decision(row, item):
                raise ValueError(f"Incompatible reviewed match {row['id']}: {explicit}")
            compatible = [item]
        if len(compatible) == 1:
            item = compatible[0]
            matched.append((row, item))
            report.append(dict(id=row["id"], name=row["name"], status="exact", source=item["id"], sourceName=item["name"],
                               verification="reviewed" if explicit else "name-equipment-muscles"))
        else:
            nearby = sorted(
                ((SequenceMatcher(None, " ".join(tokens(row["name"])), " ".join(tokens(item["name"]))).ratio(), item)
                 for item in dataset if decision(row, item)), key=lambda pair: pair[0], reverse=True)[:4]
            suggestions = list(candidates.values()) or [item for score, item in nearby if score >= 0.64]
            report.append(dict(id=row["id"], name=row["name"], status="uncertain" if suggestions else "missing",
                               candidates=[[item["id"], item["name"], item["equipment"], item["target"]] for item in suggestions]))
    counts = Counter(item["status"] for item in report)
    if len({item["id"] for _, item in matched}) != len(matched):
        raise ValueError("The same Gym visual clip was selected for multiple exercises")
    INDEX.parent.mkdir(exist_ok=True)
    manifest = dict(revision=revision, catalogue=len(report), sourceEntries=len(dataset), attribution=ATTRIBUTION,
                    counts=dict(counts), decisions=report)
    if not options.inventory_only:
        OUT.mkdir(exist_ok=True)
        with ThreadPoolExecutor(max_workers=6) as pool:
            files = list(pool.map(lambda pair: import_match(source, *pair), matched))
        manifest["files"] = files
        manifest["bytes"] = sum(item["bytes"] for item in files)
        (OUT / "manifest.json").write_text(json.dumps(manifest, indent=2, ensure_ascii=False), encoding="utf8")
        entries = [
            f"""  '{item["id"]}': {{ animation: require('../../assets/gym-visual/{item["gif"]}'), still: require('../../assets/gym-visual/{item["still"]}') }},"""
            for item in files
        ]
        generated = "export const gymVisualMedia: Partial<Record<string, { animation: number; still: number }>> = {\n"
        (FIT / "gym-visual-media.generated.ts").write_text(generated + "\n".join(entries) + "\n};\n", encoding="utf8")
    INDEX.write_text(json.dumps(manifest, indent=2, ensure_ascii=False), encoding="utf8")
    print(json.dumps({key: manifest[key] for key in ("revision", "catalogue", "sourceEntries", "counts", "bytes") if key in manifest}))


if __name__ == "__main__":
    main()

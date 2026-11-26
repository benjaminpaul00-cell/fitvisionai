"""Integrate the audited Gym visual catalogue and build Metro's offline still registry."""
import argparse
from collections import Counter
import json
from pathlib import Path
import re

ROOT = Path(__file__).resolve().parents[1]
FIT = ROOT / "src/fit"
GYM = ROOT / "assets/gym-visual"
WORK = ROOT / ".expo/gym-visual-stills"
MUSCLES = {
    "abs": "rectus_abdominis", "obliques": "obliques", "quads": "quadriceps",
    "quadriceps": "quadriceps", "lats": "latissimus_dorsi", "calves": "calves",
    "pectorals": "pectoralis_major", "glutes": "glutes", "hamstrings": "hamstrings",
    "adductors": "adductors", "triceps": "triceps_brachii", "spine": "erector_spinae",
    "lower back": "erector_spinae", "upper back": "trapezius", "biceps": "biceps_brachii",
    "delts": "deltoids", "shoulders": "deltoids", "forearms": "forearms", "traps": "trapezius",
    "abductors": "abductors", "hip flexors": "hip_flexors",
    "serratus anterior": "serratus_anterior", "cardiovascular system": "cardio",
}
EQUIPMENT = {
    "body weight": None, "band": "resistance_band", "ez barbell": "ez_bar",
    "olympic barbell": "barbell", "wheel roller": "ab_wheel",
    "elliptical machine": "elliptical", "stepmill machine": "stair_climber",
    "skierg machine": "ski_erg",
}
# New generator entries use explicit, supported equipment and simple movements.
SIMPLE = re.compile(r"\b(curl|crunch|lateral raise|front raise|reverse fly|triceps extension|calf raise)\b")
REVIEW = re.compile(r"\b(jump|plyo|explosive|swing|snatch|clean|jerk|windmill|behind|decline|preacher|assisted|suspension|incline|wall|step|roller|wheel|jackknife)\b")
SUPPORTED = {None, "barbell", "ez_bar", "dumbbell", "cable", "resistance_band", "smith_machine", "kettlebell"}
VISUAL_VARIANT = re.compile(r"\s*\((?:male|female|front pov|side pov|back pov)\)\s*", re.I)
UNMAPPED_SUPPORT = re.compile(r"\b(arm blaster|chair|door|box|platform|towel|preacher pad|slant board|raised surface)\b", re.I)


def slug(text):
    return re.sub(r"[^a-z0-9]+", "_", text.casefold()).strip("_")


def json_read(path):
    return json.loads(path.read_text(encoding="utf-8"))


def write(path, content):
    temp = path.with_suffix(".tmp")
    temp.write_text(content, encoding="utf-8", newline="\n")
    temp.replace(path)


def encode(value):
    return json.dumps(value, ensure_ascii=False, separators=(",", ":"))


def requires(name, instructions, equipment):
    requirements = [equipment] if equipment else []
    text = (name + " " + " ".join(instructions)).lower()
    if re.search(r"\b(incline|decline|adjustable) bench\b", text):
        requirements.append("adjustable_bench")
    elif "bench" in text:
        requirements.append("flat_bench")
    if re.search(r"\b(squat rack|power rack|rack hooks|barbell bench press)\b", text):
        requirements.append("rack")
    if re.search(r"\b(pull[- ]up|chin[- ]up) bar\b", text):
        requirements.append("pull_up_bar")
    if re.search(r"\b(dip bars|parallel bars|dip station)\b", text):
        requirements.append("dip_station")
    return list(dict.fromkeys(requirements))


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("source", type=Path)
    args = parser.parse_args()
    rows = json_read(args.source / "data/exercises.json")
    report = json_read(WORK / "report.json")
    names = json_read(WORK / "names.json")
    source_manifest = json_read(GYM / "manifest.json")
    if source_manifest["revision"] != report["summary"]["sourceCommit"]:
        raise ValueError("Exercise ID mappings apply to a different source commit")
    legacy = {item["sourceId"]: item["id"] for item in source_manifest["files"]}
    legacy_rows = json.loads((FIT / "exercise-catalog.generated.ts").read_text(encoding="utf-8").split(" = ", 1)[1].strip().rstrip(";"))
    legacy_by_id = {row["id"]: row for row in legacy_rows}
    # Suppress identical files only. Same-name variants may differ in execution.
    by_hash = {}
    by_variant = {}
    duplicates = {}
    for row in sorted(rows, key=lambda row: (row["id"] not in legacy, row["id"])):
        source = row["id"]
        digest = report["exercises"][source].get("renderedGif")
        if not digest:
            continue
        key = (VISUAL_VARIANT.sub(" ", row["name"]).strip().lower(), row["equipment"], row["target"])
        variant = by_variant.get(key)
        if source not in legacy and (digest in by_hash or (
            variant and (VISUAL_VARIANT.search(row["name"]) or VISUAL_VARIANT.search(variant["name"])))):
            duplicates[source] = by_hash.get(digest) or variant["id"]
        else:
            by_hash[digest] = source
            by_variant[key] = row

    catalogue = []
    media = []
    for row in rows:
        source = row["id"]
        if source in duplicates:
            continue
        id_ = legacy.get(source, f"gymvisual:{source}")
        phases = report["exercises"][source]
        available = "outputs" in phases and not any(flag in phases["flags"] for flag in (
            "processing_error", "missing_or_corrupt_output", "unprocessed"))
        pending = bool(phases["flags"])
        name = row["name"]
        steps = row["instruction_steps"]
        equipment = EQUIPMENT.get(row["equipment"], slug(row["equipment"]))
        required = requires(name, steps.get("en", []), equipment)
        primary = MUSCLES.get(row["target"], slug(row["target"]))
        secondary = list(dict.fromkeys(MUSCLES.get(item, slug(item)) for item in row["secondary_muscles"]
                                       if item != row["target"]))
        static = phases.get("static", False)
        isometric = phases.get("isometric", False)
        old = legacy_by_id.get(id_)
        category = old["category"] if old else ("cardio" if row["category"] == "cardio" else
                   "stretching" if re.search(r"\bstretch\b", name) else "strength")
        flags = phases["flags"]
        exercise_text = name + " " + " ".join(steps.get("en", []))
        eligible = (available and not pending and equipment in SUPPORTED and category == "strength"
                    and bool(SIMPLE.search(name)) and not REVIEW.search(exercise_text)
                    and not UNMAPPED_SUPPORT.search(exercise_text))
        level = old["level"] if old else ("intermediate" if eligible else "unrated")
        entry = {
            "id": id_, "sourceId": source, "name": name,
            "nameFr": " ".join(names["fr"][name].replace("▁", " ").split()), "nameEs": names["es"][name],
            "instructions": steps.get("en", []), "instructionsFr": steps.get("fr", []),
            "instructionsEs": steps.get("es", []), "tips": [], "tipsEs": [],
            "level": level, "category": category, "equipment": equipment,
            "bodyweight": equipment is None, "primary": [primary], "secondary": secondary,
            "force": old["force"] if old else ("static" if static or isometric else None),
            "variation": old["variation"] if old else None,
            "eligible": bool(old["eligible"] if old else eligible),
            "requiredEquipment": required, "qualityFlags": flags,
        }
        catalogue.append(entry)
        if available:
            fields = [f"start: require('../../assets/gym-visual/stills/{source}/start.webp')"]
            if not static:
                fields.append(f"end: require('../../assets/gym-visual/stills/{source}/end.webp')")
            fields.append(f"pending: {str(pending).lower()}")
            media.append(f"  '{id_}': {{ {', '.join(fields)} }},")
    write(FIT / "gym-visual-catalogue.json", "[\n" + ",\n".join(map(encode, catalogue)) + "\n]\n")
    write(FIT / "gym-visual-stills.generated.ts",
          "export const gymVisualStills: Partial<Record<string, { start: number; end?: number; pending: boolean }>> = {\n"
          + "\n".join(media) + "\n};\n")
    summary = dict(report["summary"], distinctGymVisual=len(catalogue), linkedExistingIds=len(legacy),
                   suppressedVisualVariants=duplicates,
                   newGeneratorCandidates=sum(row["eligible"] and row["id"].startswith("gymvisual:") for row in catalogue),
                   sourceLanguages=dict(Counter(lang for row in rows for lang, steps in row["instruction_steps"].items() if steps)),
                   translatedUniqueNames={lang: len(data) for lang, data in names.items()})
    write(WORK / "integration.json", json.dumps(summary, indent=2, ensure_ascii=False) + "\n")
    print(json.dumps(summary, ensure_ascii=False))


if __name__ == "__main__":
    main()

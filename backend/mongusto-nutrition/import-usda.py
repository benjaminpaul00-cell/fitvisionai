import argparse
import csv
import io
import re
import sqlite3
import zipfile
from collections import defaultdict
from pathlib import Path

here = Path(__file__).resolve().parent
root = here.parents[1]
ids = {1008: "calories", 1003: "protein", 1005: "carbs", 1004: "fat", 1079: "fiber", 2000: "sugar", 1093: "sodium"}
fields = tuple(ids.values())


def import_catalog(archive_path, output):
    with zipfile.ZipFile(archive_path) as archive:
        def rows(name):
            path = next(p for p in archive.namelist() if p.endswith("/" + name + ".csv"))
            with archive.open(path) as handle:
                yield from csv.DictReader(io.TextIOWrapper(handle, encoding="utf-8-sig"))

        names = {int(row["fdc_id"]): row["description"] for row in rows("food")}
        nutrients = defaultdict(dict)
        for row in rows("food_nutrient"):
            kind = ids.get(int(row["nutrient_id"]))
            if kind and row["amount"]:
                nutrients[int(row["fdc_id"])][kind] = float(row["amount"])
        units = {row["id"]: row["name"] for row in rows("measure_unit")}
        portions = []
        for row in rows("food_portion"):
            if not row["gram_weight"] or float(row["gram_weight"]) <= 0:
                continue
            label = row["portion_description"] or " ".join(filter(None, (row["amount"], units.get(row["measure_unit_id"]), row["modifier"])))
            if label.strip():
                portions.append((int(row["fdc_id"]), label.strip(), float(row["gram_weight"])))

    eligible = {key for key, values in nutrients.items() if key in names and all(field in values for field in fields[:4])}
    if len(eligible) < 5000:
        raise ValueError(f"Only {len(eligible)} foods with complete primary nutrients")
    # Reuse curated translations and stable V2.3 ingredient references without importing its estimates.
    existing = (root / "src/fit/generic-foods.ts").read_text(encoding="utf-8")
    aliases = []
    for food_id, raw_names in re.findall(r"id: (\d+), names: (\[[^\n]+?\])", existing):
        import json
        aliases.extend((int(food_id), locale, title) for locale, title in zip(("en", "fr", "es-419"), json.loads(raw_names)))
    legacy = (here.parent / "mongusto/worker.js").read_text(encoding="utf-8")
    links = [(key, int(food_id)) for key, food_id in re.findall(r"^\s*(\w+):\s*\{[^\n]*fdc:\s*(\d+)", legacy, re.M)]
    db = sqlite3.connect(":memory:")
    db.executescript((here / "schema.sql").read_text(encoding="utf-8"))
    db.executemany("INSERT INTO foods VALUES (?,?,?,?,?,?,?,?,?)",
        ((key, names[key], *(nutrients[key].get(field) for field in fields)) for key in sorted(eligible)))
    db.executemany("INSERT INTO food_search(rowid,name) VALUES (?,?)", ((key, names[key]) for key in sorted(eligible)))
    db.executemany("INSERT OR IGNORE INTO aliases VALUES (?,?,?)", (row for row in aliases if row[0] in eligible))
    db.executemany("INSERT OR IGNORE INTO portions VALUES (?,?,?)", (row for row in portions if row[0] in eligible))
    db.executemany("INSERT INTO ingredient_links VALUES (?,?)", (row for row in links if row[1] in eligible))
    # D1 loads the schema separately. Export SQL rows only (including FTS rows, excluding its internal tables).
    tables = {"foods": None, "food_search": "rowid,name", "aliases": None, "portions": None, "ingredient_links": None}
    def literal(value):
        if value is None:
            return "NULL"
        if isinstance(value, str):
            return "'" + value.replace("'", "''") + "'"
        return str(value)
    with output.open("w", encoding="utf-8", newline="\n") as stream:
        for table in reversed(tables):
            stream.write(f"DELETE FROM {table};\n")
        for table, cols in tables.items():
            cursor = db.execute(f"SELECT {cols or '*'} FROM {table}")
            while batch := cursor.fetchmany(50):
                values = ",".join("(" + ",".join(map(literal, row)) + ")" for row in batch)
                stream.write(f"INSERT INTO {table}{'('+cols+')' if cols else ''} VALUES {values};\n")
    print(f"{len(eligible)} foods, {len(aliases)} localized aliases, {db.execute('SELECT count(*) FROM portions').fetchone()[0]} portions")


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("archive", type=Path)
    parser.add_argument("output", type=Path)
    args = parser.parse_args()
    import_catalog(args.archive, args.output)

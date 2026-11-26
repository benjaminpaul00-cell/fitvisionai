"""Translate Gym visual names locally using English-to-French and English-to-Spanish Argos models."""
import argparse
from io import BytesIO
import json
from pathlib import Path
from urllib.request import urlopen
from zipfile import ZipFile

from ctranslate2 import Translator
from sentencepiece import SentencePieceProcessor


def translate(path, names):
    if path.startswith("https://"):
        with urlopen(path, timeout=90) as response:
            path = BytesIO(response.read())
    with ZipFile(path) as archive:
        tokenizer_file = next(name for name in archive.namelist() if name.endswith("/sentencepiece.model"))
        prefix = tokenizer_file.rsplit("/", 1)[0] + "/model/"
        tokenizer = SentencePieceProcessor(model_proto=archive.read(tokenizer_file))
        files = {name.removeprefix(prefix): archive.read(name) for name in archive.namelist()
                 if name.startswith(prefix) and not name.endswith("/")}
    engine = Translator("argos", files=files, device="cpu", compute_type="int8", intra_threads=3)
    translated = {}
    for offset in range(0, len(names), 64):
        batch = names[offset:offset + 64]
        result = engine.translate_batch(tokenizer.encode(batch, out_type=str), beam_size=2, max_decoding_length=70)
        for source, item in zip(batch, result, strict=True):
            text = " ".join(tokenizer.decode(item.hypotheses[0]).replace("▁", " ").split())
            translated[source] = text if text and "<unk>" not in text else source
    return translated


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("source", type=Path)
    parser.add_argument("output", type=Path)
    parser.add_argument("--fr", required=True)
    parser.add_argument("--es", required=True)
    args = parser.parse_args()
    rows = json.loads((args.source / "data/exercises.json").read_text(encoding="utf-8"))
    names = sorted({row["name"] for row in rows})
    output = json.loads(args.output.read_text(encoding="utf-8")) if args.output.exists() else {}
    for lang in ("fr", "es"):
        if set(output.get(lang, {})) != set(names):
            output[lang] = translate(getattr(args, lang), names)
            temporary = args.output.with_suffix(".tmp")
            temporary.write_text(json.dumps(output, ensure_ascii=False), encoding="utf-8")
            temporary.replace(args.output)
        print(f"{lang}: {len(output[lang])}", flush=True)


if __name__ == "__main__":
    main()

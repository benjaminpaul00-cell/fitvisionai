"""Build the French catalogue offline from the pinned RepDB exercise text."""
import argparse
import json
from pathlib import Path
import re
from zipfile import ZipFile

from ctranslate2 import Translator
from sentencepiece import SentencePieceProcessor

ROOT = Path(__file__).resolve().parents[1]
FIT = ROOT / 'src' / 'fit'


def read_rows():
    source = (FIT / 'exercise-catalog.generated.ts').read_text(encoding='utf-8')
    return json.loads(source.split(' = ', 1)[1].strip().rstrip(';'))


def normalize_french(text):
    text = re.sub(r'\s+', ' ', text.replace('▁', ' ')).strip()
    for pattern, replacement in [
        (r'\breprésentants?\b', 'répétitions'),
        (r'\b[vV]otre tibia traverse votre corps\b', 'votre tibia soit orienté devant vous'),
        (r'\bles hanches ne saignent ni ne piquent\b', 'les hanches ne s’affaissent pas et ne montent pas'),
        (r'\bpoitrine moyenne\b', 'milieu de la poitrine'),
        (r'^Je répète\.$', 'Répétez.'),
    ]:
        text = re.sub(pattern, replacement, text)
    return text


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('model', type=Path)
    parser.add_argument('--normalize-existing', action='store_true')
    args = parser.parse_args()
    destination = FIT / 'exercise-french.generated.ts'
    if args.normalize_existing:
        data = json.loads(destination.read_text(encoding='utf-8').split(' = ', 1)[1].strip().rstrip(';'))
        for entry in data.values():
            entry['name'] = normalize_french(entry['name'])
            for key in ('instructions', 'tips'):
                entry[key] = [normalize_french(text) for text in entry[key]]
        save(destination, data)
        return
    rows = read_rows()
    terms = sorted({r['name'] for r in rows} | {s for r in rows for s in r['instructions'] + r.get('tips', [])})
    scratch = ROOT / '.expo' / 'translation' / 'model'
    scratch.mkdir(parents=True, exist_ok=True)
    with ZipFile(args.model) as archive:
        prefix = next(name.rsplit('/', 1)[0] for name in archive.namelist() if name.endswith('/sentencepiece.model'))
        for entry in archive.namelist():
            relative = entry.removeprefix(prefix + '/')
            if relative == 'sentencepiece.model' or re.fullmatch(r'model/[a-zA-Z0-9_.-]+', relative):
                path = scratch / relative
                path.parent.mkdir(exist_ok=True)
                path.write_bytes(archive.read(entry))
    tokenizer = SentencePieceProcessor(model_file=str(scratch / 'sentencepiece.model'))
    translator = Translator(str(scratch / 'model'), device='cpu', intra_threads=4, inter_threads=2)
    translated = {}
    for offset in range(0, len(terms), 64):
        originals = terms[offset:offset + 64]
        tokens = tokenizer.encode(originals, out_type=str)
        results = translator.translate_batch(tokens, beam_size=2, max_batch_size=1024, batch_type='tokens', max_decoding_length=160)
        for source, result in zip(originals, results, strict=True):
            text = normalize_french(tokenizer.decode(result.hypotheses[0]))
            translated[source] = text
    catalogue = {}
    for row in rows:
        source = [row['name'], *row['instructions'], *row.get('tips', [])]
        values = [translated[text] for text in source]
        flags = [index for index, (original, result) in enumerate(zip(source, values, strict=True)) if
                 not result or re.findall(r'\b\d+\b', original) != re.findall(r'\b\d+\b', result) or
                 (index > 0 and original.casefold() == result.casefold()) or '<unk>' in result]
        translated_body = [result or original for original, result in zip(source[1:], values[1:])]
        end = len(row['instructions'])
        catalogue[row['id']] = {'name': values[0] or source[0], 'instructions': translated_body[:end], 'tips': translated_body[end:], 'flagged': flags}
    save(destination, catalogue)
    print(f'{len(catalogue)} French entries, {len(terms)} unique strings, {sum(bool(row["flagged"]) for row in catalogue.values())} entries with automatic flags')


def save(destination, catalogue):
    temporary = destination.with_suffix('.tmp')
    temporary.write_text('export const machineFrench = ' + json.dumps(catalogue, ensure_ascii=False, separators=(',', ':')) + ';\n', encoding='utf-8')
    temporary.replace(destination)


if __name__ == '__main__':
    main()

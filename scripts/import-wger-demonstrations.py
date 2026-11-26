"""Inventory wger video rights and stage explicitly approved matches for media review."""
import argparse
from concurrent.futures import ThreadPoolExecutor
import hashlib
import json
from pathlib import Path
import re
from urllib.parse import urlsplit
from urllib.request import Request, urlopen

ROOT = Path(__file__).resolve().parents[1]
API = 'https://wger.de/api/v2/'
LIMIT = 48 * 1024 * 1024
LICENSE_PATHS = {'/licenses/by/4.0/', '/licenses/by-sa/3.0/', '/licenses/by-sa/4.0/', '/publicdomain/zero/1.0/'}


def read(url):
    if urlsplit(url).netloc != 'wger.de' or urlsplit(url).scheme != 'https':
        raise ValueError(f'Unexpected wger URL: {url}')
    with urlopen(Request(url, headers={'User-Agent': 'FitVisionAI exercise-media review'}), timeout=30) as response:
        if urlsplit(response.geturl()).netloc != 'wger.de':
            raise ValueError('Unexpected redirect')
        data = response.read(LIMIT + 1)
    if len(data) > LIMIT:
        raise ValueError('Download exceeds review limit')
    return data


def listing(path):
    url = API + path + '/?limit=100'
    while url:
        page = json.loads(read(url))
        yield from page['results']
        url = page['next']


def normalize(value):
    return re.sub(r'[^a-z0-9]+', ' ', value.lower()).strip()


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--approved', type=Path, help='JSON mapping FitVisionAI exercise IDs to reviewed wger video IDs')
    args = parser.parse_args()
    output = ROOT / '.expo' / 'wger-demonstrations'
    output.mkdir(parents=True, exist_ok=True)
    source = (ROOT / 'src/fit/exercise-catalog.generated.ts').read_text(encoding='utf-8')
    rows = json.loads(source.split(' = ', 1)[1].strip().rstrip(';'))
    licences = {value['id']: value['url'] for value in listing('license')}
    videos = list(listing('video'))
    ids = sorted({video['exercise'] for video in videos})
    with ThreadPoolExecutor(max_workers=6) as pool:
        exercises = dict(zip(ids, pool.map(lambda key: json.loads(read(API + f'exerciseinfo/{key}/')), ids), strict=True))
    inventory = []
    for video in videos:
        exercise = exercises[video['exercise']]
        names = [row['name'] for row in exercise['translations'] if row['language'] == 2]
        license_url = licences.get(video['license'], '')
        license_path = urlsplit(license_url).path.removesuffix('deed.en')
        permitted = urlsplit(license_url).hostname == 'creativecommons.org' and license_path in LICENSE_PATHS
        source_url = video['license_object_url'] or video['video']
        inventory.append({
            'id': video['id'], 'names': names, 'source': source_url, 'url': video['video'], 'exercise': video['exercise'],
            'author': video['license_author'], 'license': license_url, 'size': video['size'],
            'eligible': permitted and bool(video['license_author']) and (video['size'] or LIMIT + 1) <= LIMIT,
            'nameMatches': [r['id'] for r in rows if normalize(r['name']) in {normalize(name) for name in names}],
        })
    approved = json.loads(args.approved.read_text(encoding='utf-8')) if args.approved else {}
    known = {row['id'] for row in rows}
    records = {video['id']: video for video in inventory}
    for exercise, video_id in approved.items():
        video = records.get(video_id)
        if exercise not in known or not video or not video['eligible']:
            raise ValueError(f'{exercise}: unknown catalogue ID or video without approved licensing metadata')
        url_path = urlsplit(video['url']).path
        suffix = Path(url_path).suffix.lower()
        if suffix not in {'.mov', '.mp4', '.webm'} or not url_path.startswith('/media/exercise-video/'):
            raise ValueError(f'{exercise}: unsupported video asset')
        data = read(video['url'])
        path = output / f'{exercise.split(":")[-1]}{suffix}'
        path.write_bytes(data)
        video.update(stagedFor=exercise, sha256=hashlib.sha256(data).hexdigest(), localFile=path.name)
    (output / 'inventory.json').write_text(json.dumps(inventory, indent=2, ensure_ascii=False), encoding='utf-8')
    print(f'{len(videos)} videos, {len(ids)} source exercises, {sum(row["eligible"] for row in inventory)} with accepted rights/size, {sum(bool(r["nameMatches"]) for r in inventory)} exact-name candidates, {len(approved)} staged')


if __name__ == '__main__':
    main()

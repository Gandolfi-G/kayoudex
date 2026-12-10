import argparse
import hashlib
import json
from collections import Counter
from pathlib import Path

from PIL import Image, ImageStat


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--partial', action='store_true')
    parser.add_argument('--remove-captures', action='store_true')
    args = parser.parse_args()
    root = Path(__file__).resolve().parent
    index = json.loads((root / 'capture-index.json').read_text(encoding='utf-8'))
    items = index['cards']
    assert len({card['reference'] for card in items}) == len(items)
    if not args.partial:
        assert len(items) == index['expectedCount'], 'Capture is not complete'
        assert Counter(card['rarity'] for card in items) == index['expectedGroups']
    output = root / 'images'
    output.mkdir(exist_ok=True)
    result = []
    for item in items:
        reference = item['reference']
        source = root / 'captures' / (reference + '.jpg')
        target = output / (reference + '.webp')
        with Image.open(source) as image:
            sx = image.width / item['viewport'][0]
            sy = image.height / item['viewport'][1]
            box = tuple(round(value * scale) for value, scale in
                        zip(item['crop'], (sx, sy, sx, sy)))
            card = image.crop(box).convert('RGB')
            assert max(ImageStat.Stat(card).stddev) > 10, reference
            card.save(target, 'WEBP', quality=80, method=6)
        with Image.open(target) as check:
            check.load()
            width, height = check.size
        content = target.read_bytes()
        result.append(dict(
            reference=reference, rarity=item['rarity'], name=item['name'],
            variant=item.get('variant', ''), series=index['series'],
            source=index['source'], file='images/' + target.name,
            width=width, height=height, bytes=len(content),
            sha256=hashlib.sha256(content).hexdigest(),
            **({'printRun': item['printRun']} if item.get('printRun') else {})
        ))
    total = sum(card['bytes'] for card in result)
    manifest = dict(collection=index['collection'], series=index['series'],
                    sourceCatalog=index['sourceCatalog'], count=len(result),
                    sourceChecklistCount=index['sourceChecklistCount'],
                    expectedCount=index['expectedCount'], totalBytes=total,
                    captureType='screen-capture', cards=result)
    (root / 'images-manifest.json').write_text(
        json.dumps(manifest, indent=2, ensure_ascii=False) + '\n', encoding='utf-8')
    if args.remove_captures:
        assert not args.partial
        for item in items:
            (root / 'captures' / (item['reference'] + '.jpg')).unlink()
    print(f'{len(result)} cards, {total} bytes total, '
          f'{total / len(result):.0f} bytes average')


if __name__ == '__main__':
    main()

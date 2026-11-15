import argparse
import hashlib
import json
from pathlib import Path

from PIL import Image, ImageDraw, ImageStat


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--remove-captures', action='store_true')
    parser.add_argument('--contact-sheet', type=Path)
    args = parser.parse_args()
    root = Path(__file__).resolve().parent
    output = root / 'images'
    output.mkdir(exist_ok=True)
    index = json.loads((root / 'capture-index.json').read_text(encoding='utf-8'))
    references = index['references']
    assert len(references) == len(set(references)) == index['expectedCount']
    assert {p.stem for p in (root / 'captures').glob('*.png')} == set(references)
    count = 0
    total = 0
    manifest = []
    hashes = set()
    sheet = Image.new('RGB', (9 * 124, ((len(references) + 8) // 9) * 182), 'white')
    draw = ImageDraw.Draw(sheet)
    for number, reference in enumerate(references):
        source = root / 'captures' / (reference + '.png')
        target = output / (source.stem + '.webp')
        with Image.open(source) as image:
            sx, sy = image.width / 311, image.height / 781
            box = index['crops'].get(reference, [47, 88, 266, 393])
            card = image.crop(tuple(round(value * scale) for value, scale in
                                    zip(box, (sx, sy, sx, sy))))
            assert max(ImageStat.Stat(card.convert('RGB')).stddev) > 10, reference
            card.convert('RGB').save(target, 'WEBP', quality=82, method=6)
        with Image.open(target) as check:
            check.load()
            width, height = check.size
            preview = check.convert('RGB')
            preview.thumbnail((114, 156))
            x, y = (number % 9) * 124, (number // 9) * 182
            sheet.paste(preview, (x + (124 - preview.width) // 2, y))
            label = reference.replace('NRZ09-', '').replace('PARALLEL', 'P')
            draw.text((x + 4, y + 158), label, fill='black')
        digest = hashlib.sha256(target.read_bytes()).hexdigest()
        assert digest not in hashes, f'Duplicate image: {reference}'
        hashes.add(digest)
        count += 1
        size = target.stat().st_size
        total += size
        manifest.append(dict(reference=reference, file='images/' + target.name,
                             width=width, height=height, bytes=size, sha256=digest))
    assert len(list(output.glob('*.webp'))) == index['expectedCount']
    (root / 'images-manifest.json').write_text(
        json.dumps(dict(series=index['series'], source=index['source'],
                        captureType=index['captureType'], count=count,
                        totalBytes=total, cards=manifest), indent=2) + '\n',
        encoding='utf-8')
    if args.contact_sheet:
        sheet.save(args.contact_sheet, quality=88)
    if args.remove_captures:
        for reference in references:
            (root / 'captures' / (reference + '.png')).unlink()
    print(f'{count} cards, {total} bytes total, {total / count:.0f} bytes average, '
          f'{max(card["bytes"] for card in manifest)} bytes maximum')


if __name__ == '__main__':
    main()

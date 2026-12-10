import json
from pathlib import Path

from PIL import Image, ImageDraw, ImageOps


root = Path(__file__).resolve().parent
manifest = json.loads((root / 'images-manifest.json').read_text(encoding='utf-8'))
output = root / 'contact-sheets'
output.mkdir(exist_ok=True)
for start in range(0, len(manifest['cards']), 56):
    sheet = Image.new('RGB', (1120, 1512), '#e6e9e7')
    draw = ImageDraw.Draw(sheet)
    for offset, card in enumerate(manifest['cards'][start:start + 56]):
        x, y = (offset % 8) * 140, (offset // 8) * 216
        with Image.open(root / card['file']) as image:
            thumbnail = ImageOps.contain(image.convert('RGB'), (130, 184))
            sheet.paste(thumbnail, (x + (140 - thumbnail.width) // 2, y + 4))
        draw.text((x + 4, y + 190), card['reference'].replace('SSL-', ''), fill='black')
    sheet.save(output / f'{start // 56 + 1:02}.jpg', quality=88)
print(f'Contact sheets: {output}')

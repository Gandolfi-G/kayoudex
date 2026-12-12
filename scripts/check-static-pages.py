from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import unquote, urlsplit


ROOT = Path(__file__).resolve().parent.parent
assert (ROOT / 'CNAME').read_text(encoding='ascii').splitlines() == ['kayoudex.com']


class PageChecker(HTMLParser):
    def __init__(self, page):
        super().__init__()
        self.page = page
        self.ids = set()
        self.reset_button = False
        self.collections_link = False

    def handle_starttag(self, tag, attributes):
        attrs = dict(attributes)
        if attrs.get('id'):
            assert attrs['id'] not in self.ids, (self.page, attrs['id'])
            self.ids.add(attrs['id'])
        for attribute in ('href', 'src'):
            url = urlsplit(attrs.get(attribute, ''))
            if not url.path or url.scheme or url.netloc:
                continue
            target = (self.page.parent / unquote(url.path)).resolve()
            assert target.is_relative_to(ROOT), (self.page, target)
            assert target.is_file(), f'{self.page}: missing {target}'
            if tag == 'a' and target == ROOT / 'index.html':
                self.collections_link = True
        if tag == 'img':
            assert 'alt' in attrs, f'{self.page}: image without alt'
            assert attrs.get('width') and attrs.get('height'), self.page
        if tag == 'button' and attrs.get('id') == 'clearFilters':
            assert attrs.get('aria-label') and attrs.get('title'), self.page
            self.reset_button = True


pages = [ROOT / 'index.html']
for collection in ('naruto-kayou', 'bob-eponge', 'saint-seiya'):
    site = ROOT / 'outputs' / collection
    pages.append(site / 'index.html')
    pages.extend(sorted((site / 'rarites').glob('*.html')))

for page in pages:
    parser = PageChecker(page)
    parser.feed(page.read_text(encoding='utf-8-sig'))
    if page.parent.name == 'rarites':
        assert parser.reset_button and parser.collections_link, page
        assert {'cardsTable', 'filters', 'searchInput', 'seriesFilter',
                'displayFilter', 'ownershipFilter', 'ownedCards',
                'collectionFile'} <= parser.ids, page

for filename in ('styles.css', 'rarity-page.js', 'index-app.js'):
    for collection in ('bob-eponge', 'saint-seiya'):
        assert (ROOT / 'outputs/naruto-kayou' / filename).read_bytes() == (
            ROOT / 'outputs' / collection / filename).read_bytes(), filename

print(f'OK: {len(pages)} pages, local links, icons, accessible controls, shared styles.')

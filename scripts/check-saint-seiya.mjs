import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFile, readdir } from "node:fs/promises";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import vm from "node:vm";

const root = fileURLToPath(new URL("../", import.meta.url));
const site = `${root}/outputs/saint-seiya`;
const index = JSON.parse(await readFile(`${root}/work/saint-seiya/capture-index.json`, "utf8"));
const manifest = JSON.parse(await readFile(`${root}/work/saint-seiya/images-manifest.json`, "utf8"));
const load = async path => {
  const context = { window: {} };
  vm.runInNewContext(await readFile(path, "utf8"), context);
  return structuredClone(context.window);
};
const { KAYOUDEX_CARDS: cards } = await load(`${site}/data/cards.js`);
const { KAYOUDEX_CARD_KEYS: keys } = await load(`${site}/data/card-keys.js`);
const { KAYOUDEX_RARITIES: summary } = await load(`${site}/data/rarities-summary.js`);
assert.equal(cards.length, 335);
assert.equal(new Set(keys).size, 335);
assert.deepEqual([...keys], cards.map(c => c.reference));
assert.equal(summary.length, 16);
assert.equal(summary.reduce((sum, item) => sum + item.count, 0), 335);
assert.equal(index.sourceChecklistCount, 194);
assert.equal(manifest.count, 335);
assert.equal(manifest.expectedCount, 335);
assert.deepEqual(new Set(cards.map(c => c.reference)), new Set(index.cards.map(c => c.reference)));

const ranges = {
  SE: 4, EM: 12, 'PARALLEL-SGR': 17, REDEMPTIONCARD: 17, EL: 12,
  MA: 20, SGR: 17, BMR: 12, BTR: 18, HE: 3, MR: 9, QR: 19,
  SSR: 22, UR: 45, SR: 23, 'R-CS': 17, 'R-CSG': 12, 'R-CA': 13,
  'R-CP': 15, 'R-CH': 16,
};
const expected = new Set([
  'SSL-SECR-CS0', 'SSL-SECR-CSG0', 'SSL-SECR-CA0', 'SSL-SECR-CP0',
  'SSL-SECR-CH0', 'SSL-SECSSR-0', 'SSL-SECMR-0', 'SSL-SECHE-01',
  'SSL-SECHE-02', 'SSL-SECHE-03', 'SSL-SECSR-0', 'SSL-SECQR-0',
]);
for (const [prefix, count] of Object.entries(ranges)) {
  for (let i = 1; i <= count; i++) {
    expected.add(`SSL-${prefix}${prefix.startsWith('R-') ? '' : '-'}${String(i).padStart(2, '0')}`);
  }
}
assert.deepEqual(new Set(keys), expected);

let bytes = 0;
for (const item of summary) {
  const { KAYOUDEX_RARITY_CARDS: group } = await load(`${site}/data/rarities/${item.slug}.js`);
  assert.equal(group.length, item.count);
  assert.equal(group.length, index.expectedGroups[item.rarity]);
  assert.equal((await readdir(`${site}/assets/cards/${item.slug}`)).length, group.length);
  const html = await readFile(`${site}/rarites/${item.slug}.html`, "utf8");
  assert.ok(html.includes('data-collection-key="saint-seiya"'));
  for (const card of group) {
    const source = manifest.cards.find(c => c.reference === card.reference);
    const image = await readFile(resolve(site, "rarites", card.image));
    assert.equal(createHash('sha256').update(image).digest('hex'), source.sha256, card.reference);
    assert.equal(image.toString('ascii', 0, 4), 'RIFF');
    assert.equal(image.toString('ascii', 8, 12), 'WEBP');
    assert.equal(card.imageOrientation, source.width > source.height ? 'landscape' : 'portrait');
    assert.ok(card.imageAlt.includes(card.name));
    assert.ok(image.length < 65000, `${card.reference}: oversized`);
    bytes += image.length;
  }
}
assert.equal(bytes, manifest.totalBytes);
assert.equal(cards.filter(c => c.variant === 'Parall\u00e8le').length, 17);
assert.equal(cards.filter(c => c.rarity === 'SEC').length, 12);
console.log(`OK: 335 unique references, 16 rarities, assets and hashes, ${(bytes / 1e6).toFixed(2)} MB.`);

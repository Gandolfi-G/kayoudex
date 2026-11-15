import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { execFileSync } from "node:child_process";
import { runInNewContext } from "node:vm";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const site = path.join(root, "outputs/naruto-kayou");
function evaluate(source) {
  const window = {};
  runInNewContext(source, { window });
  return JSON.parse(JSON.stringify(window));
}
async function load(file) {
  return evaluate(await readFile(path.join(site, file), "utf8"));
}
function previous(file) {
  return evaluate(execFileSync("git", ["show", `HEAD:outputs/naruto-kayou/${file}`],
    { cwd: root, encoding: "utf8", windowsHide: true }));
}
const { NARUTO_KAYOU_CARDS: cards } = await load("data/cards.js");
const { NARUTO_KAYOU_CARD_KEYS: keys } = await load("data/card-keys.js");
const { NARUTO_KAYOU_RARITIES: summary } = await load("data/rarities-summary.js");
const baseline = previous("data/card-keys.js").NARUTO_KAYOU_CARD_KEYS;
assert.deepEqual(keys.slice(0, baseline.length), baseline, "Legacy backup key indexes changed");
assert.equal(keys.length, cards.length);
assert.equal(new Set(keys).size, keys.length);
assert.equal(summary.reduce((sum, rarity) => sum + rarity.count, 0), cards.length);
const manifest = JSON.parse(await readFile(path.join(root, "work/naruto-wave-9/images-manifest.json"), "utf8"));
const wave = cards.filter((card) => card.reference.startsWith("NRZ09-"));
assert.equal(wave.length, 153);
assert.equal(wave.filter((card) => card.variant === "Parallele").length, 20);
let verified = 0;
for (const rarity of summary) {
  const file = `data/rarities/${rarity.slug}.js`;
  const page = await load(file);
  const items = page.NARUTO_KAYOU_RARITY_CARDS;
  assert.equal(items.length, rarity.count);
  assert.equal(page.NARUTO_KAYOU_RARITY.count, rarity.count);
  assert.equal(new Set(items.map((card) => card.series)).size, rarity.seriesCount);
  const oldCards = previous(file).NARUTO_KAYOU_RARITY_CARDS;
  for (const card of oldCards) {
    if (card.reference.startsWith("NRZ09-")) continue;
    assert.deepEqual(items.find((item) => item.reference === card.reference), card,
      `Existing card changed: ${card.reference}`);
  }
  for (const card of items.filter((item) => item.reference.startsWith("NRZ09-"))) {
    const filename = card.image.split("/").at(-1);
    const expected = manifest.cards.find((item) => item.file.endsWith(`/${filename}`));
    assert.ok(expected, filename);
    const bytes = await readFile(path.resolve(site, "rarites", card.image));
    assert.equal(bytes.length, expected.bytes);
    assert.equal(createHash("sha256").update(bytes).digest("hex"), expected.sha256);
    assert.equal(card.imageOrientation, card.imageWidth > card.imageHeight ? "landscape" : "portrait");
    assert.equal(card.series, "Serie 9");
    assert.equal(card.display, card.variant ? "10 Yuan - Alternative" : "10 Yuan");
    verified += 1;
  }
  const html = await readFile(path.join(site, "rarites", `${rarity.slug}.html`), "utf8");
  assert.ok(html.includes(`id="totalCards">${rarity.count}</strong>`));
  assert.ok(html.includes('href="../../../index.html">Toutes les licences'));
}
assert.equal(verified, 153);
console.log(`OK: ${verified} new cards, ${cards.length} total, images verified, old cards and backup indexes preserved.`);

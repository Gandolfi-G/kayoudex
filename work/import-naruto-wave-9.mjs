import assert from "node:assert/strict";
import { copyFile, mkdir, readFile, writeFile } from "node:fs/promises";
import { createHash } from "node:crypto";
import { fileURLToPath } from "node:url";
import path from "node:path";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const site = path.join(root, "outputs/naruto-kayou");
const wave = path.join(root, "work/naruto-wave-9");
const manifest = JSON.parse(await readFile(path.join(wave, "images-manifest.json"), "utf8"));
const source = path.join(site, "data/cards.js");
const cards = JSON.parse((await readFile(source, "utf8"))
  .replace(/^window\.NARUTO_KAYOU_CARDS\s*=\s*/, "").replace(/;\s*$/, ""));
assert.equal(manifest.cards.length, 153);
assert.equal(new Set(manifest.cards.map((card) => card.reference)).size, 153);

const additions = [];
for (const item of manifest.cards) {
  const match = /^NRZ09-(SE|SP|AR|BP|MR|PU|UR|HR|SSR|SR|R)-(PARALLEL-)?(\d{3})$/.exec(item.reference);
  assert.ok(match, `Unexpected reference: ${item.reference}`);
  const [, rarity, parallel, number] = match;
  const reference = `NRZ09-${parallel ? "\u25c7" : ""}${rarity}-${number}`;
  const input = path.join(wave, item.file);
  const bytes = await readFile(input);
  assert.equal(createHash("sha256").update(bytes).digest("hex"), item.sha256, reference);
  const directory = path.join(site, "assets/cards/wave-9", rarity.toLowerCase());
  await mkdir(directory, { recursive: true });
  const filename = `${item.reference}.webp`;
  await copyFile(input, path.join(directory, filename));
  const image = `../assets/cards/wave-9/${rarity.toLowerCase()}/${filename}`;
  additions.push({
    id: reference,
    reference,
    rarity,
    series: "Serie 9",
    display: parallel ? "10 Yuan - Alternative" : "10 Yuan",
    name: "",
    type: "Carte",
    source: "Kayou - catalogue officiel WeChat",
    image,
    fullImage: image,
    imageAlt: `Carte Naruto Kayou ${reference}, wave 9, ${rarity}${parallel ? " parallele" : ""}`,
    imageWidth: item.width,
    imageHeight: item.height,
    imageOrientation: item.width > item.height ? "landscape" : "portrait",
    ...(parallel ? { variant: "Parallele" } : {}),
  });
}

// Keep existing positions intact: legacy collection backups use key indexes.
const positions = new Map(cards.map((card, index) => [card.reference || card.id, index]));
let added = 0;
for (const card of additions) {
  const index = positions.get(card.reference);
  if (index === undefined) {
    cards.push(card);
    added += 1;
  } else {
    cards[index] = { ...cards[index], ...card };
  }
}
await writeFile(source, `window.NARUTO_KAYOU_CARDS = ${JSON.stringify(cards, null, 2)};\n`, "utf8");
console.log(`${added} new cards, ${additions.length} wave 9 images, ${cards.length} cards total.`);

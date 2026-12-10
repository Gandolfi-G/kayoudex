import assert from "node:assert/strict";
import { copyFile, mkdir, readFile, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";

const repo = fileURLToPath(new URL("../", import.meta.url));
const source = `${repo}/work/saint-seiya`;
const root = `${repo}/outputs/saint-seiya`;
const order = ["R", "SR", "UR", "SSR", "QR", "MR", "HE", "BTR", "BMR", "SGR", "MA", "SEC", "EL", "EM", "SE", "Echange"];
const manifest = JSON.parse(await readFile(`${source}/images-manifest.json`, "utf8"));
assert.equal(manifest.count, manifest.expectedCount);
assert.equal(manifest.cards.length, manifest.count);
assert.equal(new Set(manifest.cards.map(c => c.reference)).size, manifest.count);

const slugify = value => value.toLowerCase();
const escapeHtml = value => String(value).replaceAll("&", "&amp;").replaceAll("<", "&lt;")
  .replaceAll(">", "&gt;").replaceAll('"', "&quot;").replaceAll("'", "&#039;");
const cards = manifest.cards.map(item => {
  const image = `../assets/cards/${slugify(item.rarity)}/${item.reference}.webp`;
  const variant = item.variant === "Parallele" ? "Parall\u00e8le" : item.variant;
  const display = variant || (item.rarity === "Echange" ? "\u00c9change" : item.printRun ? "Limit\u00e9e" : "Standard");
  return {
    id: item.reference, reference: item.reference, rarity: item.rarity,
    series: "Pack sp\u00e9cial", display, variant, name: item.name, type: "Carte",
    source: item.source, sourceCatalog: manifest.sourceCatalog,
    image, fullImage: image,
    imageAlt: `Carte Saint Seiya ${item.reference} - ${item.name}${variant ? ` - ${variant}` : ""}`,
    imageWidth: item.width, imageHeight: item.height,
    imageOrientation: item.width > item.height ? "landscape" : "portrait",
    ...(item.printRun ? { printRun: item.printRun } : {}),
  };
});
const groups = order.map(rarity => ({
  rarity, slug: slugify(rarity),
  cards: cards.filter(c => c.rarity === rarity).sort((a, b) =>
    Number(Boolean(a.variant)) - Number(Boolean(b.variant)) ||
    a.reference.localeCompare(b.reference, "fr", { numeric: true })),
})).filter(group => group.cards.length);
assert.equal(groups.reduce((sum, group) => sum + group.cards.length, 0), cards.length);
const summary = groups.map(group => ({
  rarity: group.rarity, slug: group.slug, count: group.cards.length,
  seriesCount: 1, href: `./rarites/${group.slug}.html`,
}));

function pageHtml(group) {
  const rarity = escapeHtml(group.rarity);
  const count = group.cards.length;
  return `<!doctype html>
<html lang="fr">
  <head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <title>Saint Seiya - ${rarity}</title>
    <meta name="description" content="Cartes Saint Seiya Kayou ${rarity} du pack sp&#233;cial, avec suivi de collection.">
    <link rel="stylesheet" href="../styles.css?v=20261117">
  </head>
  <body data-page="rarity" data-collection-key="saint-seiya" data-card-label="Carte Saint Seiya" data-display-filter-label="Toutes les &#233;ditions">
    <header class="topbar">
      <div><p class="eyebrow">Saint Seiya &middot; Pack sp&#233;cial</p><h1>${rarity}</h1></div>
      <div class="stats" aria-label="Statistiques de la liste">
        <span><strong id="totalCards">${count}</strong> cartes</span>
        <span><strong id="visibleCards">${count}</strong> affich&#233;es</span>
      </div>
    </header>
    <main>
      <section class="list-panel" aria-labelledby="cardsTitle">
        <div class="section-head">
          <div>
            <a class="ghost-button" href="../index.html"><img class="icon" src="../../../assets/icons/arrow-left.svg" width="14" height="14" alt="">Toutes les raret&#233;s</a>
            <a class="ghost-button" href="../../../index.html">Toutes les licences</a>
            <h2 id="cardsTitle" class="sr-only">Cartes ${rarity}</h2>
          </div>
          <p id="cardsNote" class="section-note">Pack sp&#233;cial</p>
        </div>
        <section id="filters" class="controls" aria-label="Filtres de recherche">
          <label class="search"><span>Recherche</span><input id="searchInput" type="search" placeholder="R&#233;f&#233;rence, personnage..." autocomplete="off" inputmode="search"></label>
          <label><span>S&#233;rie</span><select id="seriesFilter"></select></label>
          <label><span>&#201;dition</span><select id="displayFilter"></select></label>
          <label><span>Collection</span><select id="ownershipFilter">
            <option value="">Toutes les cartes</option><option value="owned">Poss&#233;d&#233;es</option><option value="missing">Manquantes</option>
          </select></label>
          <button id="clearFilters" class="filter-reset" type="button" title="R&#233;initialiser les filtres" aria-label="R&#233;initialiser les filtres" disabled><img class="icon" src="../../../assets/icons/rotate-ccw.svg" width="18" height="18" alt=""></button>
        </section>
        <section class="collection-panel" aria-label="Gestion de la collection">
          <div class="collection-count">
            <strong id="ownedCards">0</strong><span>/</span><span id="collectionTotal">${count}</span><span>cartes poss&#233;d&#233;es</span>
            <span class="count-extra"><strong id="ownedCopies">0</strong> exemplaires</span>
            <span class="count-extra"><strong id="gradedCards">0</strong> grad&#233;es</span>
          </div>
          <details class="backup-panel">
            <summary>Fichier de collection</summary>
            <div class="backup-grid">
              <div class="backup-actions">
                <button id="downloadCollection" class="secondary-button" type="button"><img class="icon" src="../../../assets/icons/download.svg" width="15" height="15" alt="">T&#233;l&#233;charger</button>
                <button id="importCollection" class="secondary-button" type="button"><img class="icon" src="../../../assets/icons/upload.svg" width="15" height="15" alt="">Importer</button>
                <input id="collectionFile" type="file" accept="application/json,.json,.txt" hidden>
              </div>
              <p id="backupStatus" class="backup-status" aria-live="polite"></p>
            </div>
          </details>
        </section>
        <section class="cards-grid-wrap" aria-label="Liste des visuels ${rarity}">
          <div id="cardsTable" class="visual-grid"></div>
          <p id="emptyState" class="empty" hidden>Aucune carte ne correspond aux filtres.</p>
        </section>
      </section>
    </main>
    <a class="filter-jump" href="#filters" aria-label="Revenir aux filtres"><img class="icon" src="../../../assets/icons/sliders-horizontal.svg" width="18" height="18" alt="">Filtres</a>
    <footer><p>Kayoudex &middot; Saint Seiya &middot; Catalogue Kayou</p></footer>
    <script src="../data/card-keys.js"></script>
    <script src="../data/rarities/${group.slug}.js"></script>
    <script src="../rarity-page.js?v=20261210"></script>
  </body>
</html>
`;
}

function indexHtml() {
  return `<!doctype html>
<html lang="fr">
  <head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <title>Saint Seiya - Raret&#233;s</title>
    <meta name="description" content="Les Chevaliers du Zodiaque : cartes Saint Seiya Kayou du pack sp&#233;cial, variantes et &#233;ditions limit&#233;es.">
    <link rel="stylesheet" href="./styles.css?v=20261117">
  </head>
  <body>
    <header class="topbar">
      <div><p class="eyebrow">Les Chevaliers du Zodiaque &middot; Pack sp&#233;cial</p><h1>Saint Seiya</h1></div>
      <div class="stats" aria-label="Statistiques de la liste">
        <span><strong id="totalCards">${cards.length}</strong> cartes</span>
        <span><strong id="visibleCards">${summary.length}</strong> raret&#233;s</span>
      </div>
    </header>
    <main>
      <section class="rarity-overview" aria-labelledby="rarityTitle">
        <div class="section-head">
          <div>
            <a class="ghost-button" href="../../index.html"><img class="icon" src="../../assets/icons/arrow-left.svg" width="14" height="14" alt="">Toutes les licences</a>
            <p class="eyebrow">Choix de la liste</p><h2 id="rarityTitle">Raret&#233;s Saint Seiya</h2>
          </div>
          <p id="rarityCount" class="section-note"></p>
        </div>
        <div class="home-toolbar" aria-label="Recherche de raret&#233;">
          <label class="search"><span>Recherche</span><input id="raritySearch" type="search" placeholder="R, SSR, SGR..." autocomplete="off" inputmode="search"></label>
        </div>
        <div id="rarityGrid" class="rarity-grid"></div>
        <p id="emptyState" class="empty" hidden>Aucune raret&#233; ne correspond &#224; cette recherche.</p>
      </section>
    </main>
    <footer><p>Kayoudex &middot; Saint Seiya &middot; Catalogue Kayou</p></footer>
    <script src="./data/rarities-summary.js"></script><script src="./index-app.js?v=20261210"></script>
  </body>
</html>
`;
}

await mkdir(`${root}/data/rarities`, { recursive: true });
await mkdir(`${root}/rarites`, { recursive: true });
for (const group of groups) {
  await mkdir(`${root}/assets/cards/${group.slug}`, { recursive: true });
  for (const card of group.cards) {
    const item = manifest.cards.find(item => item.reference === card.reference);
    await copyFile(`${source}/${item.file}`, `${root}/assets/cards/${group.slug}/${card.reference}.webp`);
  }
  const meta = summary.find(item => item.slug === group.slug);
  await writeFile(`${root}/data/rarities/${group.slug}.js`,
    `window.KAYOUDEX_RARITY = ${JSON.stringify(meta)};\nwindow.KAYOUDEX_RARITY_CARDS = ${JSON.stringify(group.cards, null, 2)};\n`);
  await writeFile(`${root}/rarites/${group.slug}.html`, pageHtml(group));
}
await writeFile(`${root}/data/cards.js`, `window.KAYOUDEX_CARDS = ${JSON.stringify(cards, null, 2)};\n`);
await writeFile(`${root}/data/card-keys.js`, `window.KAYOUDEX_CARD_KEYS = ${JSON.stringify(cards.map(c => c.reference))};\n`);
await writeFile(`${root}/data/rarities-summary.js`, `window.KAYOUDEX_RARITIES = ${JSON.stringify(summary, null, 2)};\n`);
await writeFile(`${root}/index.html`, indexHtml());
for (const file of ["styles.css", "index-app.js", "rarity-page.js"]) {
  await copyFile(`${repo}/outputs/naruto-kayou/${file}`, `${root}/${file}`);
}
console.log(`Saint Seiya: ${cards.length} cards, ${summary.length} rarities`);

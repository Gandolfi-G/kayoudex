import { mkdir, readFile, readdir, writeFile } from "node:fs/promises";
import { runInNewContext } from "node:vm";

const root = "outputs/naruto-kayou";
const cardsSource = `${root}/data/cards.js`;
const rarityOrder = ["R", "SR", "SSR", "TR/TGR", "HR", "PTR", "UR", "ZR", "AR", "OR", "SLR", "CP", "PU", "SP", "MR", "GP", "CR", "NR", "BP", "SE", "ASP", "SV", "SCR", "LR", "PR", "BR"];

function extractCards(js) {
  const json = js.replace(/^window\.NARUTO_KAYOU_CARDS\s*=\s*/, "").replace(/;\s*$/, "");
  return JSON.parse(json);
}

function slugify(rarity) {
  return rarity.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}

function seriesNumber(card) {
  return Number(String(card.series || "").match(/\d+/)?.[0] || 999);
}

function displayRank(display) {
  if (!display) return 0;
  if (/2\s*Yuan/i.test(display)) return 1;
  if (/10\s*Yuan/i.test(display)) return 2;
  return 9;
}

function cardNumber(card) {
  return Number(String(card.reference || card.id || "").match(/(\d+)/)?.[1] || 9999);
}

function cardPrefixRank(card) {
  const prefix = String(card.reference || card.id || "").match(/^[A-Z]+/)?.[0] || "";
  if (prefix === "TR") return 0;
  if (prefix === "TGR") return 1;
  return 0;
}

function sortCards(a, b) {
  return seriesNumber(a) - seriesNumber(b)
    || displayRank(a.display) - displayRank(b.display)
    || cardNumber(a) - cardNumber(b)
    || cardPrefixRank(a) - cardPrefixRank(b)
    || String(a.reference || a.id).localeCompare(String(b.reference || b.id), "fr", { numeric: true });
}

function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

function pageHtml(rarity, slug, count) {
  return `<!doctype html>
<html lang="fr">
  <head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <title>Naruto Kayou - ${escapeHtml(rarity)}</title>
    <meta name="description" content="Liste compacte des cartes Naruto Kayou de rareté ${escapeHtml(rarity)}, avec visuels, références, séries et displays.">
    <link rel="stylesheet" href="../styles.css?v=20261117">
  </head>
  <body data-page="rarity" data-collection-key="naruto-kayou" data-card-label="Carte Naruto Kayou">
    <header class="topbar">
      <div>
        <p class="eyebrow">Rareté Naruto Kayou</p>
        <h1>${escapeHtml(rarity)}</h1>
      </div>
      <div class="stats" aria-label="Statistiques de la liste">
        <span><strong id="totalCards">${count}</strong> cartes</span>
        <span><strong id="visibleCards">${count}</strong> affichées</span>
      </div>
    </header>

    <main>
      <section class="list-panel" aria-labelledby="cardsTitle">
        <div class="section-head">
          <div>
            <a class="ghost-button" href="../index.html"><img class="icon" src="../../../assets/icons/arrow-left.svg" width="14" height="14" alt="">Toutes les raretés</a>
            <a class="ghost-button" href="../../../index.html">Toutes les licences</a>
            <h2 id="cardsTitle" class="sr-only">Cartes ${escapeHtml(rarity)}</h2>
          </div>
          <p id="cardsNote" class="section-note">Triées par série puis numéro</p>
        </div>

        <section id="filters" class="controls" aria-label="Filtres de recherche">
          <label class="search">
            <span>Recherche</span>
            <input id="searchInput" type="search" placeholder="Référence, série, display..." autocomplete="off" inputmode="search">
          </label>

          <label>
            <span>Série</span>
            <select id="seriesFilter"></select>
          </label>

          <label>
            <span>Display</span>
            <select id="displayFilter"></select>
          </label>

          <label>
            <span>Collection</span>
            <select id="ownershipFilter">
              <option value="">Toutes les cartes</option>
              <option value="owned">Possédées</option>
              <option value="missing">Manquantes</option>
            </select>
          </label>

          <button id="clearFilters" class="filter-reset" type="button" title="Réinitialiser les filtres" aria-label="Réinitialiser les filtres" disabled><img class="icon" src="../../../assets/icons/rotate-ccw.svg" width="18" height="18" alt=""></button>
        </section>

        <section class="collection-panel" aria-label="Gestion de la collection">
          <div class="collection-count">
            <strong id="ownedCards">0</strong>
            <span>/</span>
            <span id="collectionTotal">${count}</span>
            <span>cartes possédées</span>
            <span class="count-extra"><strong id="ownedCopies">0</strong> exemplaires</span>
            <span class="count-extra"><strong id="gradedCards">0</strong> gradées</span>
          </div>

          <details class="backup-panel">
            <summary>Fichier de collection</summary>
            <div class="backup-grid">
              <div class="backup-actions">
                <button id="downloadCollection" class="secondary-button" type="button"><img class="icon" src="../../../assets/icons/download.svg" width="15" height="15" alt="">Télécharger</button>
                <button id="importCollection" class="secondary-button" type="button"><img class="icon" src="../../../assets/icons/upload.svg" width="15" height="15" alt="">Importer</button>
                <input id="collectionFile" type="file" accept="application/json,.json,.txt" hidden>
              </div>
              <p id="backupStatus" class="backup-status" aria-live="polite"></p>
            </div>
          </details>
        </section>

        <section class="cards-grid-wrap" aria-label="Liste des visuels ${escapeHtml(rarity)}">
          <div id="cardsTable" class="visual-grid"></div>
          <p id="emptyState" class="empty" hidden>Aucune carte ne correspond aux filtres.</p>
        </section>
      </section>
    </main>

    <a class="filter-jump" href="#filters" aria-label="Revenir aux filtres"><img class="icon" src="../../../assets/icons/sliders-horizontal.svg" width="18" height="18" alt="">Filtres</a>

    <footer>
      <p>Sources : checklist initiale Narutopia et catalogue officiel Kayou sur WeChat.</p>
    </footer>

    <script src="../data/card-keys.js"></script>
    <script src="../data/rarities/${slug}.js"></script>
    <script src="../rarity-page.js?v=20261117"></script>
  </body>
</html>
`;
}

const cards = extractCards(await readFile(cardsSource, "utf8"));
// Generated rarity files also contain locally optimized image metadata.
const localizedImages = new Map();
const imageFields = ["image", "fullImage", "imageWidth", "imageHeight", "imageOrientation"];
for (const file of await readdir(`${root}/data/rarities`)) {
  if (!file.endsWith(".js")) continue;
  const window = {};
  runInNewContext(await readFile(`${root}/data/rarities/${file}`, "utf8"), { window });
  for (const card of window.NARUTO_KAYOU_RARITY_CARDS || []) {
    if (!card.image?.startsWith("../assets/")) continue;
    localizedImages.set(card.reference || card.id, Object.fromEntries(
      imageFields.filter((field) => card[field] !== undefined).map((field) => [field, card[field]])
    ));
  }
}
for (const card of cards) {
  Object.assign(card, localizedImages.get(card.reference || card.id));
}
const groups = new Map();
for (const card of cards) {
  if (!groups.has(card.rarity)) groups.set(card.rarity, []);
  groups.get(card.rarity).push(card);
}

await mkdir(`${root}/data/rarities`, { recursive: true });
await mkdir(`${root}/rarites`, { recursive: true });

const summary = [...groups.entries()]
  .map(([rarity, items]) => {
    const sorted = [...items].sort(sortCards);
    const slug = slugify(rarity);
    return {
      rarity,
      slug,
      count: sorted.length,
      seriesCount: new Set(sorted.map((card) => card.series).filter(Boolean)).size,
      href: `./rarites/${slug}.html`,
    };
  })
  .sort((a, b) => rarityOrder.indexOf(a.rarity) - rarityOrder.indexOf(b.rarity));

for (const item of summary) {
  const cardsForRarity = [...groups.get(item.rarity)].sort(sortCards);
  await writeFile(
    `${root}/data/rarities/${item.slug}.js`,
    `window.NARUTO_KAYOU_RARITY = ${JSON.stringify(item)};\nwindow.NARUTO_KAYOU_RARITY_CARDS = ${JSON.stringify(cardsForRarity, null, 2)};\n`,
    "utf8"
  );
  await writeFile(`${root}/rarites/${item.slug}.html`, pageHtml(item.rarity, item.slug, item.count), "utf8");
}

await writeFile(`${root}/data/rarities-summary.js`, `window.NARUTO_KAYOU_RARITIES = ${JSON.stringify(summary, null, 2)};\n`, "utf8");

const cardKeys = cards.map((card) => String(card.reference || card.id || "").trim()).filter(Boolean);
await writeFile(`${root}/data/card-keys.js`, `window.NARUTO_KAYOU_CARD_KEYS = ${JSON.stringify(cardKeys)};\n`, "utf8");

console.table(summary.map(({ rarity, count, href }) => ({ rarity, count, href })));

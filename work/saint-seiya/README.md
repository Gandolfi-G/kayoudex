# Saint Seiya - Pack special Kayou

Capture du catalogue officiel dans le mini-programme Kayou de WeChat, le
10 decembre 2026. Le produit `特典包` portait le badge NEW dans la licence
Saint Seiya. La date de sortie exacte et un numero de wave ne sont pas
indiques : aucun numero de wave n'a ete invente.

Le compteur principal indique 194 cartes. L'onglet des cartes limitees
contient 141 references supplementaires, dont 17 paralleles SGR et
17 cartes d'echange. L'import contient donc 335 references, en 16 groupes.
Les autres produits Saint Seiya du catalogue ne sont pas inclus ici.

## Fichiers

- `capture-index.json` : references, recadrages et metadonnees observes.
- `images-manifest.json` : dimensions, poids et SHA-256 des WebP.
- `captures/` : captures de la fenetre Kayou, conservees localement et ignorees par Git.
- `images/` : WebP recadres, ignores par Git pour ne pas doubler les images du site.
- `../../outputs/saint-seiya/assets/cards/` : images utilisees par le site.

Les captures ont une resolution de 279 x 392 pixels en portrait et environ
280 x 201 pixels en paysage. Ce sont des captures d'ecran, pas les fichiers
haute definition originaux. Compression WebP qualite 80, sans agrandissement.

## Regeneration

Depuis la racine du depot :

```text
python work/saint-seiya/compress-captures.py
node work/generate-saint-seiya-pages.mjs
node scripts/check-saint-seiya.mjs
python scripts/check-static-pages.py
```

Pour le controle visuel local :

```text
python work/saint-seiya/make-contact-sheets.py
```

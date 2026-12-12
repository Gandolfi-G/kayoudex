# Kayoudex

Site statique pour consulter les cartes Naruto Kayou, Bob l'eponge et Saint Seiya par rarete, avec filtres, suivi de collection et images locales optimisees.

## Site

Les collections se trouvent dans :

```text
outputs/naruto-kayou/
outputs/bob-eponge/
outputs/saint-seiya/
```

La page d'accueil est :

```text
index.html
```

## Deploiement GitHub Pages

Le site est publie avec GitHub Pages depuis la branche `main`.
La racine du depot contient le choix des licences dans `index.html`.

Depot GitHub prevu :

```text
https://github.com/Gandolfi-G/kayoudex.git
```

Dans GitHub :

1. Aller dans `Settings > Pages`.
2. Dans `Build and deployment`, choisir `Deploy from a branch`.
3. Choisir la branche `main` et le dossier `/ (root)`.

## Domaine kayoudex.com

Le site reste heberge par GitHub Pages, mais son adresse devient
`https://kayoudex.com/`. Le nom de domaine reste affiche dans le navigateur.
Le fichier `CNAME`, a la racine du depot publie, declare `kayoudex.com`.
Les chemins relatifs du site ne necessitent pas de modification.

Dans OVH, utiliser la zone DNS, pas une redirection web ou masquee :

| Type | Sous-domaine | Cible |
| --- | --- | --- |
| A | @ | 185.199.108.153 |
| A | @ | 185.199.109.153 |
| A | @ | 185.199.110.153 |
| A | @ | 185.199.111.153 |
| CNAME | www | gandolfi-g.github.io. |

`@` designe le domaine nu ; certaines interfaces OVH utilisent un champ vide.
Garder le TTL par defaut. Ne pas mettre `https://` ni `/kayoudex/` dans les DNS.
Ne pas conserver d'ancien pointage A/AAAA en conflit pour ces noms.
Preserver les enregistrements MX et TXT de messagerie et de verification.

Dans GitHub, ouvrir `Settings > Pages` : le domaine personnalise doit etre
`kayoudex.com`. Apres propagation DNS, GitHub peut generer son certificat TLS.
Activer ensuite `Enforce HTTPS` des que cette option est disponible.
La propagation DNS et la disponibilite du certificat peuvent prendre jusqu'a
24 heures. Ne jamais ignorer une alerte de certificat dans le navigateur.
Le nom GitHub Pages historique redirigera vers le domaine personnalise.

La zone DNS OVH et l'option HTTPS restent a verifier dans les comptes du
proprietaire ; la presence du fichier `CNAME` ne prouve pas que le DNS ou le
certificat sont deja operationnels.

Documentation : [domaine GitHub Pages](https://docs.github.com/en/pages/configuring-a-custom-domain-for-your-github-pages-site/managing-a-custom-domain-for-your-github-pages-site),
[HTTPS GitHub Pages](https://docs.github.com/en/pages/getting-started-with-github-pages/securing-your-github-pages-site-with-https).

## Scripts utiles

```text
node .\work\scrape-narutopia.mjs
node .\work\generate-rarity-pages.mjs
node .\work\localize-card-images.mjs
node .\work\add-image-metadata.mjs
```

Apres une regeneration des pages, relancer la localisation des images puis les metadonnees.

## Premier push

Quand Git est installe sur la machine, lancer depuis la racine du projet :

```powershell
.\scripts\publish-to-github.ps1
```

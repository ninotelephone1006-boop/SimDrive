# SimDrive

Atelier de conduite et de personnalisation 3D dans le navigateur, sans compilation. Lancez `npm start` puis ouvrez `index.html` ou `main.html` (les deux pages sont identiques). Three.js est distribué dans `vendor/`, avec sa licence : aucun CDN n'est nécessaire.

## Parkour chronométré

Un parcours aérien étroit avec virages serrés, quatre checkpoints lumineux, chrono et retour automatique sur la piste. Passez la ligne de départ pour lancer un run ; **F** (appui simple) ramène au dernier checkpoint, **F deux fois rapidement** recommence au départ. Le meilleur temps et sa trace fantôme sont conservés dans le navigateur.

## Atelier de stickers

- La scène conserve une grande baseplate et une voiture personnalisable ; le trafic et le réseau routier ont été retirés.
- Choisissez un motif intégré (éclair, étoile, flamme, cœur ou lettrage), une livery générée, ou importez votre propre image PNG transparente (8 Mo maximum, 4096 × 4096 pixels maximum).
- Cliquez sur **Placer sur la voiture**, puis sur une surface visible de la carrosserie pour projeter le sticker sur cette surface. La taille et la rotation se règlent avant le placement.
- Une fois posé, le sticker est parenté au panneau réellement cliqué : il reste collé à la tôle et suit la suspension, le braquage et la rotation des roues quand la voiture roule.
- **Tout effacer** retire tous les stickers ajoutés.

## Commandes

| Touche | Action |
| --- | --- |
| `A` | Ouverture / fermeture de l'atelier (ou bouton dans l'en-tête du panneau) |
| `Z` / `W` | Accélérer |
| `S` | Freiner |
| `Q` / `D` | Tourner à gauche / à droite |
| `Espace` | Frein à main |
| `F` | Dernier checkpoint (deux appuis rapides : recommencer) |
| Flèches / glisser souris | Orbiter autour de la voiture |

## Textures de la voiture

Les matériaux ne sont plus plats : quatre textures sont générées de façon déterministe par `tools/generate-car-textures.cjs` (PNG 8 bits, zlib uniquement, aucune dépendance) et versionnées dans `assets/` :

- `paint-flake-normal.png` — micro-facettes métallisées de la peinture ;
- `paint-roughness.png` — irrégularités du vernis (peau d'orange) ;
- `tire-tread-normal.png` — sculpture de la bande de roulement ;
- `tire-sidewall.png` — grain de gomme, bourrelet et marquages moulés du flanc.

Pour les régénérer : `npm run textures`.

L'interface de l'atelier a été redessinée (cuir sombre grainé, liseré cousu, cartons de motifs imprimés, curseurs laiton) et se replie avec `A` ou le chevron du panneau.

## Vérifications

`npm ci && npm test` vérifie la parité des pages, la syntaxe JavaScript, la présence de l'atelier et de la baseplate sans route ni trafic, l'existence des textures générées et leur branchement dans les matériaux, ainsi que l'ouverture du menu et l'accroche des stickers aux panneaux.

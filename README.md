# SimDrive

Atelier de conduite et de personnalisation 3D dans le navigateur, sans compilation. Lancez `npm start` puis ouvrez `index.html` ou `main.html` (les deux pages sont identiques). Three.js est distribué dans `vendor/`, avec sa licence : aucun CDN n'est nécessaire.

## Atelier de stickers

- La scène conserve une grande baseplate et une voiture personnalisable ; le trafic et le réseau routier ont été retirés.
- Choisissez un motif intégré (éclair, étoile, flamme, cœur ou lettrage), ou importez votre propre image PNG transparente (8 Mo maximum, 4096 × 4096 pixels maximum).
- Cliquez sur **Placer sur la voiture**, puis sur une surface visible de la carrosserie pour projeter le sticker sur cette surface. La taille et la rotation se règlent avant le placement.
- **Tout effacer** retire tous les stickers ajoutés. Les commandes Z/W, S, Q/A/D restent disponibles pour déplacer la voiture ; les flèches et le glisser souris contrôlent la caméra.

## Vérifications

`npm ci && npm test` vérifie la parité des pages, la syntaxe JavaScript et la présence de l'atelier et de la baseplate sans route ni trafic chargé.

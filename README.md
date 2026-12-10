# SimDrive

Jeu de conduite 3D en navigateur, sans compilation. Servir le dossier avec
`python3 -m http.server 8000 --bind 0.0.0.0`, puis ouvrir `index.html` ou
`main.html` (les deux entrées sont identiques). Three.js est distribué dans
`vendor/`, avec sa licence : aucun CDN n'est nécessaire.

## Conduite et trafic

- Z / W : accélérateur ; S : frein ; Q / A / D : direction.
- Espace : frein à main ; flèches ou glisser la souris : caméra.
- Route à quatre voies, carrefours à feux régulièrement espacés et voies
  secondaires connectées à des ronds-points. Les éléments de route sont
  recyclés au fil de la progression.
- 40 véhicules réactifs reprennent la carrosserie du joueur. Chaque conducteur
  observe les distances et la vitesse devant lui, freine de façon progressive,
  choisit une voie voisine uniquement si les espaces avant et arrière sont sûrs,
  puis effectue le changement par une accélération latérale et un braquage
  visibles. Les véhicules s'arrêtent au feu rouge ; les feux passent au vert
  selon un cycle commun au trafic.
- Les voitures hors champ sont replacées autour du joueur sans apparaître sur
  un autre véhicule. Le nombre de véhicules et d'objets de route reste constant.

La circulation est une simulation légère de jeu, pas une conduite autonome
certifiée ni une simulation complète de collisions entre véhicules.

## Vérifications

`npm ci && npm test` lance les tests Node pour les déplacements dans les deux
sens, les changements de voie, les feux, le recyclage et la parité des deux
pages HTML.

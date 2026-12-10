# SimDrive

Jeu de conduite 3D en navigateur, sans compilation. Servir le dossier avec
`python3 -m http.server 8000 --bind 0.0.0.0`, puis ouvrir `index.html` ou
`main.html` (les deux entrées sont identiques). Three.js est distribué dans
`vendor/`, avec sa licence : aucun CDN n'est nécessaire.

## Conduite

- Z / W : accélérateur ; S : frein ; Q / A / D : direction.
- Espace : frein à main ; flèches ou glisser la souris : caméra.
- Route droite infinie, quatre voies, deux par sens. Le joueur commence à droite.
- 40 véhicules reprennent la carrosserie du joueur, avec des couleurs variées,
  des roues animées et des feux stop.
- Le trafic surveille les distances, freine, dépasse uniquement dans son sens
  et attend si la voie voisine est occupée. Après un blocage prolongé, une IA
  tente une courte marche arrière si l'arrière est dégagé, puis réessaie.
- La route est construite par tronçons réutilisés. Les voitures hors du champ
  visible sont replacées autour du joueur sans apparaître sur un autre véhicule.
  Le nombre d'objets reste constant, quelle que soit la distance parcourue.

## Vérifications

`npm ci && npm test` : tests Node de la circulation, des obstacles, des
manœuvres de déblocage, du recyclage et de la parité des deux pages.
La physique du trafic est volontairement simplifiée ; les contacts avec le
joueur ne constituent pas une simulation de collision réaliste.

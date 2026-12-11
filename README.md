# SimDrive

Atelier de conduite et de personnalisation 3D dans le navigateur, sans compilation. Lancez `npm start` puis ouvrez `index.html` ou `main.html` (les deux pages sont identiques). Three.js est distribué dans `vendor/`, avec sa licence : aucun CDN n'est nécessaire.

## Circuit chronométré

Un circuit large façon « poly track » : ruban de 19 m, longues lignes droites, virages rapides et deux épingles assez larges pour dériver, vibreurs rouge/blanc, rebords, piliers et montagnes low-poly. Six checkpoints lumineux, portique de départ et ligne d'arrivée à damier. Le chrono démarre quand vous franchissez la ligne de départ ; sortir de la dalle ramène au dernier checkpoint.

- **F** (appui simple) : retour au dernier checkpoint. **F deux fois rapidement** : retour avant la ligne de départ.
- **Fantôme** : le meilleur temps est conservé dans le navigateur avec un enregistrement complet de la voiture (position, cap, braquage, roues, suspension, feux de frein). Il est rejoué à l'identique avec votre peinture et vos stickers, à 70 % d'opacité quand vous êtes près de lui (un peu plus marqué de loin ; constantes `GHOST_NEAR` / `GHOST_FAR`).
<<<<<<< HEAD
- **Conduite** : modèle arcade façon Poly Track (fonction `step()`, réglages dans l'objet `DRIFT`). Adhérence forte et direction vive en virage normal ; la glisse s'engage avec le frein à main (`Espace`), gaz + frein (`S`), ou gaz + braquage franc à grande vitesse. En glisse, un contre-braquage assisté tient l'angle (≈ 30–40°) sans toupie, la vitesse est conservée, et la voiture se redresse dès qu'on relâche. Traces de pneus et fumée suivent le relief de la dalle.
=======
- **Drift** : gaz + frein (`S` ou `Espace`) engage le drift ; un contre-braquage assisté tient le dérapage (≈ 29° maximum) au lieu de partir en toupie. Gauche/droite règlent le sens et l'angle, relâcher la direction redresse. Réglages dans l'objet `DRIFT`. Avec `S`, le freinage se reporte sur l'essieu arrière pour que les roues avant gardent le guidage ; traces de pneus et fumée suivent le relief de la dalle et marquent la route y compris sur les sections en altitude.
>>>>>>> eb93d27c3c38bab1a0e72be5f273d1f3827d97b1
- Vitesse de pointe ≈ 245 km/h.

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
| `Espace` | Frein à main (avec les gaz : drift) |
| `F` | Dernier checkpoint (deux appuis rapides : avant la ligne de départ) |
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

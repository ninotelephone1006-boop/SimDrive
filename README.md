# SimDrive

Atelier de conduite et de personnalisation 3D dans le navigateur, sans compilation. Lancez `npm start` puis ouvrez `index.html` ou `main.html` (les deux pages sont identiques). Three.js est distribué dans `vendor/`, avec sa licence : aucun CDN n'est nécessaire.

## Circuit chronométré

Un circuit large façon « poly track » : ruban de 19 m, longues lignes droites, virages rapides et deux épingles assez larges pour dériver, vibreurs rouge/blanc, rebords, piliers et montagnes low-poly. Six checkpoints lumineux, portique de départ et ligne d'arrivée à damier. Le chrono démarre quand vous franchissez la ligne de départ ; sortir de la dalle ramène au dernier checkpoint.

- **F** (appui simple) : retour au dernier checkpoint. **F deux fois rapidement** : retour avant la ligne de départ.
- **Fantôme** : le meilleur temps est conservé dans le navigateur avec un enregistrement complet de la voiture (position, cap, braquage, roues, suspension, feux de frein). Il est rejoué à l'identique avec votre peinture et vos stickers, quasi invisible quand vous le croisez, de plus en plus visible de loin (constantes `GHOST_NEAR` / `GHOST_FAR`).
- **Conduite** : modèle arcade façon Poly Track (fonction `step()`, réglages dans l'objet `DRIFT`). Adhérence forte et direction vive en virage normal ; la glisse s'engage uniquement avec le frein à main (`Espace`), à vitesse soutenue. En glisse, un contre-braquage assisté tient l'angle (≈ 55–65°) sans toupie, la voiture conserve une partie de son élan et se redresse dès qu'on relâche. Traces de pneus et fumée suivent le relief de la dalle.
- Vitesse de pointe ≈ 245 km/h.

## Circuit « Summer 1 » (import PolyTrack)

Le fichier `summer1.track` (code de partage PolyTrack, circuit « Summer 1 » de Kodub) a été décodé (base62 → zlib → deux couches) et converti en circuit SimDrive, disponible dans le menu **Jouer** à côté des autres circuits (`MAPS.summer1`, avec son propre record et son propre fantôme).

Il s'agit d'une **reconstitution du tracé**, pas d'un import pièce par pièce : départ en altitude, longue descente, rampe vers un plateau en épingle, retour, virage serré, montée en pont qui enjambe la première ligne droite, virage large puis arrivée. Les pièces décoratives de PolyTrack ne sont pas reprises ; le décor est celui de SimDrive. Échelle : 1 unité PolyTrack = 6 m, 1 unité de hauteur = 1,5 m (constantes `S1_KEYS` et `layout` dans `MAPS.summer1`).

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
| `Espace` | Frein à main (engage la glisse) |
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

## Déploiement sans 404

GitHub Pages sert le site depuis `main`. Deux fichiers garantissent une console propre :

- **`manifest.json`** — identité de l'application (nom, couleurs, icônes). Les icônes `assets/icon-192.png` et `assets/icon-512.png` sont générées de façon déterministe par `npm run icons` (volant laiton sur fond encre, comme la brique de l'atelier) et servent aussi de favicon.
- **`sw.js`** — service worker de réparation à usage unique : il efface les anciens caches, se désinscrit lui-même et recharge la page une seule fois (marqueur `simdrive-heal-v1`, sans interception de requêtes). Il ne sert qu'à débloquer les navigateurs encore en cache sur l'ancienne version du site, celle qui chargeait `main.bundle.js`, `vehicle_models.js`, `static_adapter.js`, `error_screen.bundle.js`, `images/logo.svg` et `forced_square.woff2`, enregistrait un `sw.js` depuis supprimé et déclenchait des 404 en cascade. Les pages actuelles n'enregistrent aucun service worker : sans client à réparer, `sw.js` ne s'exécute jamais.

## Vérifications

`npm ci && npm test` vérifie la parité des pages, la syntaxe JavaScript, la présence de l'atelier et de la baseplate sans route ni trafic, l'existence des textures générées et leur branchement dans les matériaux, l'ouverture du menu et l'accroche des stickers aux panneaux, ainsi que l'absence de toute référence à l'ancien bâtiment (avec le manifeste, les icônes et le service worker de réparation attendus à leur place).
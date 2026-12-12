/*
 * Service worker de réparation, à usage unique (auto-destruction).
 *
 * L'ancienne version du site (bâtiment PolyTrack) enregistrait un `sw.js` et
 * gardait en cache une page qui référence des fichiers désormais supprimés
 * (`main.bundle.js`, `vehicle_models.js`, `static_adapter.js`,
 * `error_screen.bundle.js`, `images/logo.svg`, `forced_square.woff2`, …).
 * Résultat : le navigateur restait bloqué sur ce HTML périmé et affichait des
 * 404 en cascade, plus l'erreur « Failed to register a ServiceWorker » puisque
 * `sw.js` avait été supprimé avec le reste.
 *
 * Ce script ne met rien en cache et n'intercepte aucune requête : il efface les
 * anciens caches de l'origine, se désinscrit lui-même, puis recharge la page
 * (une seule fois, grâce au marqueur `simdrive-heal-v1`) pour revenir sur le
 * site à jour. Les pages actuelles n'enregistrent aucun service worker — le
 * test de non-régression l'impose — donc ce fichier ne s'exécute que pour
 * réparer un navigateur encore bloqué.
 */
const HEAL_CACHE = 'simdrive-heal-v1';

self.addEventListener('install', () => {
  // Prise de contrôle immédiate, sans attendre la fermeture des onglets.
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    // Marqueur lenu AVANT nettoyage : on ne recharge qu'une seule fois, pour
    // éviter une boucle si le navigateur resert encore son propre cache HTTP.
    const firstHeal = !(await caches.has(HEAL_CACHE));

    // Tous les caches de l'origine sauf le marqueur (l'ancien bâtiment
    // utilisait lui aussi des noms de cache inconnus).
    const keys = await caches.keys();
    await Promise.all(keys.filter((k) => k !== HEAL_CACHE).map((k) => caches.delete(k)));
    await caches.open(HEAL_CACHE);

    try { await self.registration.unregister(); } catch (e) { /* rien à faire */ }
    try { await self.clients.claim(); } catch (e) { /* rien à faire */ }

    if (!firstHeal) return;
    try {
      const scope = self.registration.scope;
      const pages = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
      await Promise.all(
        pages
          .filter((page) => page.url.startsWith(scope))
          .map((page) => page.navigate(page.url)),
      );
    } catch (e) { /* rechargement best-effort : un rafraîchissement manuel suffit */ }
  })());
});

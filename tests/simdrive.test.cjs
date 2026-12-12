const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const THREE=require('../vendor/three.min.js');

test('both entry pages are identical and inline JavaScript parses',()=>{
 const html=fs.readFileSync('index.html','utf8');
 assert.equal(html,fs.readFileSync('main.html','utf8'));
 for(const [,script] of html.matchAll(/<script>([\s\S]*?)<\/script>/g))assert.doesNotThrow(()=>new Function(script));
 assert.ok(fs.existsSync('vendor/three.min.js'));
});
test('the scene keeps the baseplate and player car without roads or traffic',()=>{
 const html=fs.readFileSync('index.html','utf8');
 assert.match(html,/const ground\s*=\s*new THREE\.Mesh\(new THREE\.PlaneGeometry\(3000,\s*3000\)/);
 assert.match(html,/const car\s*=\s*new THREE\.Group\(\)/);
 assert.doesNotMatch(html,/traffic\.js|createTrafficWorld|new THREE\.BoxGeometry\(64,\s*\.12,\s*19\)/);
});
test('the customization studio supports built-in stickers and PNG import',()=>{
 const html=fs.readFileSync('index.html','utf8');
 assert.match(html,/id="studio"/);
 assert.match(html,/accept="image\/png,\.png"/);
 assert.match(html,/function projectSticker\(hit\)/);
 assert.match(html,/stickerSize/);
 assert.match(html,/stickerRotation/);
 assert.match(html,/clearStickers/);
});
test('sticker clipping keeps car panels inside the decal box',()=>{
 const html=fs.readFileSync('index.html','utf8');
 const start=html.indexOf('function clipPolygon(');
 const end=start+html.slice(start).search(/\n\s*function projectSticker/);
 assert.ok(start>=0&&end>start,'clipPolygon helper should be present');
 const clipPolygon=new Function('THREE',`${html.slice(start,end)} return clipPolygon;`)(THREE);
 const clipToStickerBox=poly=>{
  for(const [axis,bound,keepGreater] of [[0,-.35,true],[0,.35,false],[1,-.35,true],[1,.35,false],[2,-.28,true],[2,.28,false]])poly=clipPolygon(poly,axis,bound,keepGreater);
  return poly;
 };
 const panelTriangle=[new THREE.Vector3(-2,.28,0),new THREE.Vector3(-2,-.16,0),new THREE.Vector3(2,-.16,0)];
 const clipped=clipToStickerBox(panelTriangle);
 assert.equal(clipped.length,4,'a normal side-panel hit should produce a decal polygon');
 for(const vertex of clipped){assert.ok(Math.abs(vertex.x)<=.35+1e-8);assert.ok(Math.abs(vertex.y)<=.35+1e-8);assert.ok(Math.abs(vertex.z)<=.28+1e-8);}
 assert.deepEqual(clipToStickerBox([new THREE.Vector3(0,0,1),new THREE.Vector3(.1,0,1),new THREE.Vector3(0,.1,1)]),[]);
});
test('generated car textures are present and wired into the materials',()=>{
 const html=fs.readFileSync('index.html','utf8');
 for(const file of ['paint-flake-normal.png','paint-roughness.png','tire-tread-normal.png','tire-sidewall.png'])assert.ok(fs.existsSync('assets/'+file),file+' should exist');
 assert.ok(fs.existsSync('tools/generate-car-textures.cjs'),'the texture generator should be versioned');
 assert.match(html,/normalMap:\s*paintFlake/);
 assert.match(html,/roughnessMap:\s*paintRough/);
 assert.match(html,/normalMap:\s*tireTread/);
 assert.match(html,/map:\s*tireWall/);
 assert.doesNotMatch(html,/body-paint-bump|tire-tread-bump/);
});
test('R opens and closes the studio, and decals stay glued to their panel',()=>{
 const html=fs.readFileSync('index.html','utf8');
 assert.match(html,/id="menuToggle"/);
 assert.match(html,/id="menuReopen"/);
 assert.match(html,/function setMenu\(open\)/);
 assert.match(html,/e\.key\s*===\s*'r'\s*\|\|\s*e\.key\s*===\s*'R'/);
 assert.match(html,/setMenu\(!menuOpen\)/);
 // Le sticker est attaché au panneau cliqué : il suit suspension, braquage et rotation.
 assert.match(html,/\(hit\.object\s*\|\|\s*car\)\.attach\(decal\)/);
 assert.match(html,/function disposeDecal\(decal\)/);
 assert.doesNotMatch(html,/keys\.q\s*\|\|\s*keys\.a/);
});
test('Space stays a handbrake and cannot reopen the studio via focused-button activation',()=>{
 const html=fs.readFileSync('index.html','utf8');
 assert.match(html,/if\s*\(\s*e\.key\s*===\s*' '\s*\)\s*\{\s*e\.preventDefault\(\);\s*keys\[' '\]\s*=\s*true;\s*return;\s*\}/);
 assert.match(html,/else\s*\{\s*renderer\.domElement\.focus\(\{\s*preventScroll:\s*true\s*\}\);\s*\}/);
 assert.match(html,/renderer\.domElement\.tabIndex\s*=\s*0/);
 assert.match(html,/handbrake\s*=\s*!!keys\[' '\]/);
});
test('the circuit is a wide poly-track ribbon built from arcs and straights',()=>{
 const html=fs.readFileSync('index.html','utf8');
 const hw=Number(html.match(/const HW\s*=\s*([\d.]+)/)[1]);
 assert.ok(hw*2>=16,'the road should be at least 16 m wide for fast driving and drifting');
 // Circuit construit en arcs et lignes droites (segments S/T) : chaque carte
 // du menu Jouer porte son propre layout.
 assert.match(html,/layout:\s*\[\s*\['S'/);
 assert.match(html,/const MAP\s*=\s*MAPS\[mapId\],\s*layout\s*=\s*MAP\.layout/);
 assert.match(html,/vibreurs rouge\/blanc/);
 assert.match(html,/ConeGeometry/,'low-poly mountains scenery');
 assert.doesNotMatch(html,/CatmullRomCurve3\(coursePoints/);
});
test('arcade driving: grippy corners, a stable handbrake-only drift, no spin-outs',()=>{
 const {makeSim,run}=require('../tools/sim-physics.cjs');
 const sim=makeSim();
 const deg=rad=>Math.abs(rad)*180/Math.PI;
 const kmh=l=>Math.hypot(l.u,l.v)*3.6;
 // Ligne droite : reste droite, vitesse de pointe ~245 km/h.
 const straight=run(sim,{seconds:25,keys:()=>({z:true})});
 const last=straight[straight.length-1];
 assert.ok(deg(Math.atan2(last.v,last.u))<1,'straight line stays straight');
 assert.ok(kmh(last)>225&&kmh(last)<255,`top speed ~245 km/h, got ${kmh(last).toFixed(0)}`);
 // Virage normal : adhérent, quasi sans dérapage, sans perdre de vitesse.
 const grip=run(sim,{seconds:4,start:{u:28},keys:()=>({q:true})});
 assert.ok(grip.every(l=>isFinite(l.u)&&isFinite(l.v)),'no NaN');
 assert.ok(Math.max(...grip.map(l=>deg(l.beta)))<8,'a normal corner grips');
 // Frein à main + direction : la glisse est engagée par la barre d'espace
 // seule et se tient stable autour de ~60° en conservant une partie de son élan.
 const hb=run(sim,{seconds:5,start:{u:28},keys:t=>({z:true,' ':t>.5,q:t>.5})});
 const hbs=hb.filter(l=>l.t>=2&&l.t<=4.5);
 const angles=hbs.map(l=>deg(l.beta));
 assert.ok(Math.min(...angles)>55&&Math.max(...angles)<70,`handbrake drift holds ~60°, got ${Math.min(...angles).toFixed(0)}–${Math.max(...angles).toFixed(0)}°`);
 assert.ok(Math.max(...angles)-Math.min(...angles)<8,'drift angle stays stable');
 assert.ok(kmh(hbs[hbs.length-1])>50,'the drift keeps part of its speed');
 assert.ok(hbs.some(l=>l.steer*l.beta>0.05),'front wheels counter-steer during the slide');
 // Gaz + frein S sans frein à main : aucun dérapage — la glisse est réservée
 // au frein à main ; la voiture reste collée et continue d'avancer.
 const sb=run(sim,{seconds:4,start:{u:30},keys:t=>({z:true,s:t>.3,d:true})});
 assert.ok(sb.every(l=>isFinite(l.u)&&isFinite(l.v)),'no NaN');
 assert.ok(Math.max(...sb.map(l=>deg(Math.abs(l.beta))))<5,'gas+S alone does not break traction');
 assert.ok(sb[sb.length-1].u>5,'gas+S keeps rolling forward');
 // Relâcher les freins/direction : la voiture se redresse.
 const rel=run(sim,{seconds:6,start:{u:28},keys:t=>({z:true,' ':t>.5&&t<3,q:t>.5&&t<3})});
 assert.ok(deg(rel[rel.length-1].beta)<2,'the car straightens out after the drift');
 // Freinage : arrêt net, pas de marche arrière.
 const stop=run(sim,{seconds:5,start:{u:30},keys:()=>({s:true})});
 assert.ok(stop[stop.length-1].u>=0&&kmh(stop[stop.length-1])<1,'braking stops the car without reversing');
});
test('drift tuning stays wired in the page',()=>{
 const html=fs.readFileSync('index.html','utf8');
 assert.match(html,/const DRIFT\s*=\s*\{\s*grip:/);
 assert.match(html,/Poly Track/);
 assert.match(html,/handbrake\s*=\s*!!keys\[' '\]/);
 assert.doesNotMatch(html,/st\.bd/,'the old 80° servo is gone');
});
test('drift traces and smoke are laid on the road surface, not buried under the slab',()=>{
 const html=fs.readFileSync('index.html','utf8');
 // La piste est en relief (elevAt) : les effets doivent suivre la hauteur réelle de l'asphalte.
 assert.match(html,/function addSkid\(x,\s*z,\s*ang,\s*y\)/);
 assert.match(html,/function puff\(x,\s*z,\s*y,\s*vx,\s*vz\)/);
 const rcLine=html.match(/const rc\s*=\s*cs\[route\.idx\],\s*roadY\s*=\s*rc\.y\s*\+\s*rc\.slope\s*\*\s*clamp\(route\.s\s*-\s*rc\.s\s*-\s*1\.3,\s*-STEP,\s*STEP\)/);
 assert.ok(rcLine,'the road height used by the effects must come from the route');
 assert.match(html,/addSkid\(wx,\s*wz,\s*Math\.atan2\(vx,\s*vz\)\s*\|\|\s*0,\s*roadY\)/);
 assert.match(html,/puff\(wx,\s*wz,\s*roadY,\s*vx,\s*vz\)/);
 // Plus de hauteur fixe à y≈0 : sous la dalle, le drift ne marquait plus la route.
 assert.doesNotMatch(html,/dm\.position\.set\(x,\.015,z\)/);
 assert.doesNotMatch(html,/s\.position\.set\(x,\.25,z\)/);
 // La hauteur doit être calculée avant l'appel à effects dans la boucle de rendu.
 const frameStart=html.search(/function frame\(t\)\s*\{/);
 assert.ok(frameStart>=0,'frame() should exist');
 const frame=html.slice(frameStart);
 const rp=frame.indexOf('routeProgress()'),fx=frame.indexOf('effects(dt)');
 assert.ok(rp>=0&&fx>rp,'routeProgress() must run before effects(dt) in frame()');
});
test('no stale PolyTrack references: repair worker and manifest keep the console clean',()=>{
 const html=fs.readFileSync('index.html','utf8');
 // L'ancien bâtiment (bundles, polices, images, service worker) ne doit plus
 // être référencé : c'était la source des 404 en cascade dans la console.
 for(const stale of ['main.bundle.js','error_screen.bundle.js','vehicle_models.js','static_adapter.js','forced_square.woff2','images/logo.svg','images/discord.svg'])
  assert.ok(!html.includes(stale),'the current page must not reference '+stale);
 assert.doesNotMatch(html,/serviceWorker/,'the current pages install no service worker');
 // Les pages déclarent le manifeste et l'icône (plus de manifest.json ni de
 // /favicon.ico en 404).
 assert.match(html,/<link rel="manifest" href="manifest\.json">/);
 assert.match(html,/<link rel="icon" type="image\/png" sizes="192x192" href="assets\/icon-192\.png">/);
 const manifest=JSON.parse(fs.readFileSync('manifest.json','utf8'));
 assert.equal(manifest.start_url,'./');
 assert.equal(manifest.theme_color,'#12100d');
 assert.ok(manifest.icons.length>=2,'the manifest declares both icon sizes');
 for(const icon of manifest.icons)assert.ok(fs.existsSync(icon.src),icon.src+' should exist');
 // sw.js ne fait que réparer : aucun cache posé, aucune requête interceptée,
 // et un seul rechargement automatique (pas de boucle).
 const sw=fs.readFileSync('sw.js','utf8');
 assert.match(sw,/caches\.delete/);
 assert.match(sw,/unregister\(\)/);
 assert.match(sw,/firstHeal/);
 assert.doesNotMatch(sw,/respondWith/,'the repair worker must not intercept requests');
 assert.doesNotMatch(sw,/addEventListener\('fetch'/,'the repair worker installs no fetch handler');
});
test('the ghost replays the full car state with the player paint, invisible up close and visible from afar',()=>{
 const html=fs.readFileSync('index.html','utf8');
 // Opacité : le fantôme est quasi invisible quand on le croise, de plus en
 // plus visible de loin (commentaire d'usage dans frame()).
 assert.match(html,/GHOST_NEAR\s*=\s*\.14\s*,\s*GHOST_FAR\s*=\s*1\b/);
 assert.match(html,/presque transparent/);
 assert.match(html,/g\.color\.copy\(src\.color\)/,'ghost follows the real car paint');
 assert.match(html,/car\.clone\(true\)/);
 // enregistrement : position, cap, braquage, roues, suspension et feux de frein
 assert.match(html,/r3\(st\.steer\),\s*r2\(fAng\),\s*r2\(rAng\),\s*r3\(chassis\.position\.y\),\s*r3\(chassis\.rotation\.z\),\s*r3\(chassis\.rotation\.x\),\s*inp\.brk\s*\?\s*1\s*:\s*0/);
 assert.match(html,/function ghostSample\(ms\)/);
});

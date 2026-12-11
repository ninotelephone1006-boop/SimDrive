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
 assert.match(html,/const ground=new THREE\.Mesh\(new THREE\.PlaneGeometry\(3000,3000\)/);
 assert.match(html,/const car=new THREE\.Group\(\)/);
 assert.doesNotMatch(html,/traffic\.js|createTrafficWorld|new THREE\.BoxGeometry\(64,\.12,19\)/);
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
 const start=html.indexOf('function clipPolygon('),end=html.indexOf('\nfunction projectSticker',start);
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
 assert.match(html,/normalMap:paintFlake/);
 assert.match(html,/roughnessMap:paintRough/);
 assert.match(html,/normalMap:tireTread/);
 assert.match(html,/map:tireWall/);
 assert.doesNotMatch(html,/body-paint-bump|tire-tread-bump/);
});
test('R opens and closes the studio, and decals stay glued to their panel',()=>{
 const html=fs.readFileSync('index.html','utf8');
 assert.match(html,/id="menuToggle"/);
 assert.match(html,/id="menuReopen"/);
 assert.match(html,/function setMenu\(open\)/);
 assert.match(html,/e\.key==='r'\|\|e\.key==='R'/);
 assert.match(html,/setMenu\(!menuOpen\)/);
 // Le sticker est attaché au panneau cliqué : il suit suspension, braquage et rotation.
 assert.match(html,/\(hit\.object\|\|car\)\.attach\(decal\)/);
 assert.match(html,/function disposeDecal\(decal\)/);
 assert.doesNotMatch(html,/keys\.q\|\|keys\.a/);
});
test('Space stays a handbrake and cannot reopen the studio via focused-button activation',()=>{
 const html=fs.readFileSync('index.html','utf8');
 assert.match(html,/if\(e\.key===' '\)\{e\.preventDefault\(\);keys\[' '\]=true;return;\}/);
 assert.match(html,/else\{renderer\.domElement\.focus\(\{preventScroll:true\}\);\}/);
 assert.match(html,/renderer\.domElement\.tabIndex=0/);
 assert.match(html,/handbrake=!!keys\[' '\]/);
});
test('the circuit is a wide poly-track ribbon built from arcs and straights',()=>{
 const html=fs.readFileSync('index.html','utf8');
 const hw=Number(html.match(/const HW=([\d.]+)/)[1]);
 assert.ok(hw*2>=16,'the road should be at least 16 m wide for fast driving and drifting');
 assert.match(html,/const layout=\[/);
 assert.match(html,/vibreurs rouge\/blanc/);
 assert.match(html,/ConeGeometry/,'low-poly mountains scenery');
 assert.doesNotMatch(html,/CatmullRomCurve3\(coursePoints/);
});
test('drift is assisted instead of spinning out, and top speed is higher',()=>{
 const html=fs.readFileSync('index.html','utf8');
 assert.match(html,/const DRIFT=\{/);
 assert.match(html,/Aide au drift/);
 assert.match(html,/driveTorque=acc\?clamp\(2600\*\(1-speed\/85\),0,2600\)/);
 // Gaz + S : le freinage bascule sur l'essieu arrière, les roues avant gardent leur
 // adhérence pour le contre-braquage (sinon la voiture part en toupie).
 assert.match(html,/serviceBrake\?\(drift\?/);
 assert.match(html,/rearBrakeTorque=handbrake\?5200:\(drift\?/);
 // Freinage normal inchangé quand on ne drift pas.
 assert.match(html,/serviceBrake\?1750:0|serviceBrake\?\(drift\?\d+:1750\):0/);
});
test('drift traces and smoke are laid on the road surface, not buried under the slab',()=>{
 const html=fs.readFileSync('index.html','utf8');
 // La piste est en relief (elevAt) : les effets doivent suivre la hauteur réelle de l'asphalte.
 assert.match(html,/function addSkid\(x,z,ang,y\)/);
 assert.match(html,/function puff\(x,z,y,vx,vz\)/);
 assert.match(html,/const rc=cs\[route\.idx\],roadY=rc\.y\+rc\.slope\*clamp\(route\.s-rc\.s-1\.3,-STEP,STEP\)/);
 assert.match(html,/addSkid\(wx,wz,Math\.atan2\(vx,vz\)\|\|0,roadY\)/);
 assert.match(html,/puff\(wx,wz,roadY,vx,vz\)/);
 // Plus de hauteur fixe à y≈0 : sous la dalle, le drift ne marquait plus la route.
 assert.doesNotMatch(html,/dm\.position\.set\(x,\.015,z\)/);
 assert.doesNotMatch(html,/s\.position\.set\(x,\.25,z\)/);
 // La hauteur doit être calculée avant l'appel à effects dans la boucle de rendu.
 const frame=html.slice(html.indexOf('function frame(t){'));
 const rp=frame.indexOf('routeProgress()'),fx=frame.indexOf('effects(dt)');
 assert.ok(rp>=0&&fx>rp,'routeProgress() must run before effects(dt) in frame()');
});
test('the ghost replays the full car state with the player paint at 70 % opacity when close',()=>{
 const html=fs.readFileSync('index.html','utf8');
 assert.match(html,/GHOST_NEAR=\.7/);
 assert.match(html,/g\.color\.copy\(src\.color\)/,'ghost follows the real car paint');
 assert.match(html,/car\.clone\(true\)/);
 // enregistrement : position, cap, braquage, roues, suspension et feux de frein
 assert.match(html,/r3\(st\.steer\),r2\(fAng\),r2\(rAng\),r3\(chassis\.position\.y\),r3\(chassis\.rotation\.z\),r3\(chassis\.rotation\.x\),inp\.brk\?1:0/);
 assert.match(html,/function ghostSample\(ms\)/);
});

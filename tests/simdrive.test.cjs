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
<<<<<<< HEAD
test('arcade driving: grippy corners, controllable drifts, no spin-outs',()=>{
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
 // Frein à main + direction : glisse franche (25–50°), stable, qui garde sa vitesse.
 const hb=run(sim,{seconds:5,start:{u:28},keys:t=>({z:true,' ':t>.5,q:t>.5})});
 const hbs=hb.filter(l=>l.t>=2&&l.t<=4.5);
 const angles=hbs.map(l=>deg(l.beta));
 assert.ok(Math.min(...angles)>22&&Math.max(...angles)<55,`handbrake drift angle 25–50°, got ${Math.min(...angles).toFixed(0)}–${Math.max(...angles).toFixed(0)}°`);
 assert.ok(Math.max(...angles)-Math.min(...angles)<8,'drift angle stays stable');
 assert.ok(kmh(hbs[hbs.length-1])>70,'the drift keeps its speed');
 assert.ok(hbs.some(l=>l.steer*l.beta>0.05),'front wheels counter-steer during the slide');
 // Gaz + frein S : même glisse, dans l'autre sens avec D.
 const sb=run(sim,{seconds:4,start:{u:30},keys:t=>({z:true,s:t>.3,d:true})});
 assert.ok(sb[sb.length-1].beta>.3,'throttle+brake drifts to the right with D');
 // Relâcher les freins/direction : la voiture se redresse.
 const rel=run(sim,{seconds:6,start:{u:28},keys:t=>({z:true,' ':t>.5&&t<3,q:t>.5&&t<3})});
 assert.ok(deg(rel[rel.length-1].beta)<2,'the car straightens out after the drift');
 // Freinage : arrêt net, pas de marche arrière.
 const stop=run(sim,{seconds:5,start:{u:30},keys:()=>({s:true})});
 assert.ok(stop[stop.length-1].u>=0&&kmh(stop[stop.length-1])<1,'braking stops the car without reversing');
});
test('drift tuning stays wired in the page',()=>{
 const html=fs.readFileSync('index.html','utf8');
 assert.match(html,/const DRIFT=\{grip:/);
 assert.match(html,/Poly Track/);
 assert.match(html,/handbrake=!!keys\[' '\]/);
 assert.doesNotMatch(html,/st\.bd/,'the old 80° servo is gone');
=======
test('the arcade drift servo holds 80 degrees and keeps its speed',()=>{
 const {makeSim,run}=require('../tools/sim-physics.cjs');
 const sim=makeSim();
 const deg=rad=>Math.abs(rad)*180/Math.PI;
 // Lancé à 80 km/h, braquage à fond + gaz : la voiture se cale à ~80° de dérapage.
 const log=run(sim,{seconds:6,start:{u:22},keys:t=>({z:true,q:true})});
 const settled=log.filter(l=>l.t>=1.5&&l.t<=5.5);
 assert.ok(settled.every(l=>isFinite(l.u)&&isFinite(l.v)),'no NaN');
 const angles=settled.map(l=>deg(Math.atan2(l.v,l.u)));
 const mean=angles.reduce((a,b)=>a+b,0)/angles.length;
 const spread=Math.max(...angles)-Math.min(...angles);
 assert.ok(mean>=78&&mean<=82,`drift angle should hover around 80°, got ${mean.toFixed(1)}°`);
 assert.ok(spread<6,`the drift angle should stay stable, spread ${spread.toFixed(1)}°`);
 const vEnd=Math.hypot(settled[settled.length-1].u,settled[settled.length-1].v)*3.6;
 assert.ok(vEnd>70,`the drift must keep its speed, ended at ${vEnd.toFixed(0)} km/h`);
 // Frein à main : même glisse à 80°.
 const hb=run(sim,{seconds:5,start:{u:28},keys:t=>({z:true,' ':t>1,q:t>1})});
 const hbAngles=hb.filter(l=>l.t>=1.5&&l.t<=4.5).map(l=>deg(Math.atan2(l.v,l.u)));
 const hbMean=hbAngles.reduce((a,b)=>a+b,0)/hbAngles.length;
 assert.ok(hbMean>=75,`handbrake drift should also reach ~80°, got ${hbMean.toFixed(1)}°`);
 // Sans braquage ni frein, la voiture reste droite et ne glisse pas.
 const straight=run(sim,{seconds:4,start:{u:30},keys:t=>({z:true})});
 const last=straight[straight.length-1];
 assert.ok(deg(Math.atan2(last.v,last.u))<2,'straight line stays straight');
 // Changer de sens (droite) inverse le sens de la glisse.
 const right=run(sim,{seconds:4,start:{u:22},keys:t=>({z:true,d:true})});
 assert.ok(right[right.length-1].beta>0,'right turn drifts to the other side');
});
test('drift tuning stays wired in the page',()=>{
 const html=fs.readFileSync('index.html','utf8');
 assert.match(html,/const DRIFT=\{beta:1\.4,ramp:9,yaw:2\.1,thrust:11,top:34\}/);
 assert.match(html,/Drift arcade/);
 assert.match(html,/rearBrakeTorque=handbrake\?5200:serviceTorque/);
 assert.match(html,/\/\/ Frein à main|handbrake/);
>>>>>>> eb93d27c3c38bab1a0e72be5f273d1f3827d97b1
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

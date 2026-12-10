/* Autonomous traffic and procedural road network. Distances are metres, time is seconds. */
(function(root){
'use strict';
const LANES=[-6,-2,2,6], COUNT=40, RANGE=520, JUNCTION_SPACING=320;
const direction=lane=>lane<2?-1:1;
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const positiveMod=(n,m)=>((n%m)+m)%m;
class TrafficSimulation{
 constructor(random=Math.random){
  this.random=random;this.time=0;
  this.cars=Array.from({length:COUNT},(_,i)=>{
   const lane=i%4, dir=direction(lane);
   return {x:(Math.floor(i/4)-4)*43+dir*15,z:LANES[lane],lane,targetLane:lane,dir,
    speed:12+random()*6,cruise:17+random()*10,lateralSpeed:0,decision:random(),signal:0,
    braking:false,steer:0,acceleration:0};
  });
 }
 gap(car,lane,actors){
  let front=Infinity,back=Infinity,leader=null;
  for(const other of actors){
   if(other===car||Math.abs(other.z-LANES[lane])>2.8)continue;
   const d=(other.x-car.x)*car.dir;
   if(d>=0&&d<front){front=d;leader=other;}
   if(d<0)back=Math.min(back,-d);
  }
  return {front,back,leader};
 }
 signalState(x){
  const junction=Math.round(x/JUNCTION_SPACING);
  if(Math.abs(x-junction*JUNCTION_SPACING)>11)return 'green';
  // Coordinated opposing flows; the four-second amber/all-red transition is explicit.
  const phase=positiveMod(this.time+junction*3,28);
  if(phase<11)return 'green';
  if(phase<13)return 'amber';
  return 'red';
 }
 update(dt,player){
  dt=clamp(dt,0,.05);this.time+=dt;
  const actors=[...this.cars,player];
  for(const c of this.cars){
   if(Math.abs(c.x-player.x)>RANGE){
    const x=player.x+(c.x<player.x?1:-1)*(380+this.random()*100);
    if(!actors.some(o=>o!==c&&Math.hypot(o.x-x,o.z-LANES[c.lane])<18)){
     c.x=x;c.z=LANES[c.lane];c.targetLane=c.lane;c.speed=c.cruise;c.lateralSpeed=0;c.signal=0;
    }
   }
   let current=this.gap(c,c.lane,actors);
   // Treat cars straddling lane markings as obstacles in the lane we intend to enter.
   for(const o of actors){
    const d=(o.x-c.x)*c.dir;
    if(o!==c&&Math.abs(o.z-c.z)<2.8&&d>=0&&d<current.front)current={...current,front:d,leader:o};
   }
   c.decision-=dt;c.signal=0;
   const blocked=current.front<Math.max(27,c.speed*2.1);
   if(blocked&&c.decision<=0&&Math.abs(c.z-LANES[c.lane])<.65){
    c.decision=.55+this.random()*.45;
    const options=[c.lane%2===0?c.lane+1:c.lane-1];
    // Evaluate lanes with actual sensed gaps; never cross the median or enter oncoming flow.
    let best=null,bestScore=-Infinity;
    for(const lane of options){
     const g=this.gap(c,lane,actors);
     if(g.front<Math.max(18,c.speed*1.5)||g.back<Math.max(16,c.speed*1.1))continue;
     const score=Math.min(g.front,80)+Math.min(g.back,60)*.35;
     if(score>bestScore){best=lane;bestScore=score;}
    }
    if(best!==null&&bestScore>Math.min(current.front,80)+12)c.targetLane=best;
   }
   if(!blocked&&Math.abs(c.z-LANES[c.targetLane])<.45){
    c.lane=c.targetLane;
    // Prefer the outside lane only when it offers a safer, faster path.
    c.decision=Math.min(c.decision,.2);
   }
   // Once a safe merge is chosen, plan speed from the destination lane too; otherwise
   // braking behind the obstacle would make the car drift sideways at a standstill.
   const following=c.targetLane!==c.lane?this.gap(c,c.targetLane,actors):current;
   const leaderSpeed=following.leader?(following.leader.speed===undefined?Math.abs(following.leader.vx*c.dir):following.leader.speed):c.cruise;
   const safeSpeed=Math.sqrt(Math.max(0,2*7*Math.max(0,following.front-7)));
   let target=Math.min(c.cruise,leaderSpeed+Math.max(0,(following.front-10)*.45),safeSpeed);
   const stopline=Math.round((c.x+c.dir*8)/JUNCTION_SPACING)*JUNCTION_SPACING-c.dir*8;
   const distance=(stopline-c.x)*c.dir;
   const light=this.signalState(stopline);
   if(distance>0&&distance<38&&(light==='red'||(light==='amber'&&distance>c.speed*1.3)))
    target=Math.min(target,Math.sqrt(Math.max(0,2*6*Math.max(0,distance-2))));
   const oldSpeed=c.speed;
   const accel=clamp((target-c.speed)*1.5,-7,2.5);
   c.acceleration=accel;c.speed=Math.max(0,c.speed+accel*dt);
   // A lateral acceleration / steering response replaces the old lane-snap, sideways-slide motion.
   const lateralTarget=clamp((LANES[c.targetLane]-c.z)*1.25,-2.5,2.5);
   c.lateralSpeed+=clamp(lateralTarget-c.lateralSpeed,-3.4*dt,3.4*dt);
   let lateralStep=c.lateralSpeed*dt;
   const remaining=LANES[c.targetLane]-c.z;
   if(Math.abs(remaining)<=Math.abs(lateralStep)){lateralStep=remaining;c.lateralSpeed=0;}
   c.z+=lateralStep;
   c.x+=c.dir*c.speed*dt;
   c.steer=clamp(-c.lateralSpeed/Math.max(c.speed,2)*.8,-.42,.42);
   c.braking=c.speed<oldSpeed-.01||target<c.cruise*.45;
   if(Math.abs(c.z-LANES[c.lane])>1.35)c.signal=Math.sign(LANES[c.targetLane]-c.z);
  }
 }
}
if(typeof module!=='undefined')module.exports={TrafficSimulation,LANES,JUNCTION_SPACING};
root.TrafficSimulation=TrafficSimulation;
root.createTrafficWorld=function(THREE,scene,body,st){
 const simulation=new TrafficSimulation();
 const road=new THREE.Group();scene.add(road);
 const asphalt=new THREE.MeshStandardMaterial({color:0x30343b,roughness:.95});
 const sideAsphalt=new THREE.MeshStandardMaterial({color:0x383c42,roughness:.95});
 const grass=new THREE.MeshStandardMaterial({color:0x668753,roughness:1});
 const islandMaterial=new THREE.MeshStandardMaterial({color:0x789b5b,roughness:1});
 const white=new THREE.MeshBasicMaterial({color:0xe8e7d9});
 const yellow=new THREE.MeshBasicMaterial({color:0xeac45d});
 const segments=[];
 function strip(group,x,z,length,width,material){
  const mesh=new THREE.Mesh(new THREE.BoxGeometry(length,.025,width),material);mesh.position.set(x,.025,z);group.add(mesh);return mesh;
 }
 for(let i=0;i<17;i++){
  const segment=new THREE.Group();road.add(segment);segments.push(segment);
  const surface=new THREE.Mesh(new THREE.BoxGeometry(64,.12,19),asphalt);surface.position.y=-.065;surface.receiveShadow=true;segment.add(surface);
  for(const z of [-8.3,8.3])strip(segment,0,z,64,.14,white);
  for(const z of [-.16,.16])strip(segment,0,z,64,.12,yellow);
  for(const z of [-4,4])for(let x=-28;x<32;x+=8)strip(segment,x,z,4,.14,white);
  for(const z of [-10,10]){
   const post=new THREE.Mesh(new THREE.BoxGeometry(.2,1,.2),white);post.position.set(0,.5,z);segment.add(post);
  }
 }
 // Seven live cross streets follow the player; each has crosswalks, stop bars and signals.
 const junctions=[];
 const signalMats={red:new THREE.MeshBasicMaterial({color:0xff3333}),amber:new THREE.MeshBasicMaterial({color:0xffbd36}),green:new THREE.MeshBasicMaterial({color:0x49ef72}),off:new THREE.MeshBasicMaterial({color:0x432c2c})};
 function makeJunction(){
  const group=new THREE.Group();road.add(group);
  const cross=new THREE.Mesh(new THREE.BoxGeometry(19,.1,110),sideAsphalt);cross.position.y=-.07;group.add(cross);
  for(const x of [-8.35,8.35])strip(group,x,0,.13,106,white);
  for(const z of [-51,51]){
   for(let x=-7;x<=7;x+=2.4)strip(group,x,z,1.1,.55,white);
   strip(group,0,z+Math.sign(z)*3,19,.35,white);
  }
  // Compact signal heads face each approach.
  const heads=[];
  for(const [x,z,yaw] of [[-12,-12,0],[12,12,Math.PI],[12,-12,0],[-12,12,Math.PI]]){
   const pole=new THREE.Mesh(new THREE.BoxGeometry(.16,5,.16),white);pole.position.set(x,2.5,z);group.add(pole);
   const head=new THREE.Mesh(new THREE.BoxGeometry(.5,1.2,.42),new THREE.MeshStandardMaterial({color:0x202326,roughness:.65}));head.position.set(x,5,z);head.rotation.y=yaw;group.add(head);
   const lamp=new THREE.Mesh(new THREE.SphereGeometry(.17,10,8),signalMats.off);lamp.position.set(x+.08,5.03,z+.22);group.add(lamp);heads.push(lamp);
  }
  return {group,heads};
 }
 for(let i=0;i<7;i++)junctions.push(makeJunction());
 // A branch road leads to a proper compact roundabout: it is connected, not scenery in the driving lane.
 const roundabouts=[];
 function makeRoundabout(){
  const group=new THREE.Group();road.add(group);
  const approach=new THREE.Mesh(new THREE.BoxGeometry(75,.1,12),sideAsphalt);approach.position.set(-52.5,-.07,28);group.add(approach);
  const eastExit=new THREE.Mesh(new THREE.BoxGeometry(34,.1,12),sideAsphalt);eastExit.position.set(32,-.07,28);group.add(eastExit);
  for(const sign of [-1,1]){const arm=new THREE.Mesh(new THREE.BoxGeometry(12,.1,30),sideAsphalt);arm.position.set(0,-.07,28+sign*29);group.add(arm);}
  const ring=new THREE.Mesh(new THREE.RingGeometry(9,15,64),asphalt);ring.rotation.x=-Math.PI/2;ring.position.set(0,-.005,28);group.add(ring);
  const innerEdge=new THREE.Mesh(new THREE.RingGeometry(8.6,8.85,64),white);innerEdge.rotation.x=-Math.PI/2;innerEdge.position.set(0,.015,28);group.add(innerEdge);
  const outerEdge=new THREE.Mesh(new THREE.RingGeometry(15.1,15.35,64),white);outerEdge.rotation.x=-Math.PI/2;outerEdge.position.set(0,.015,28);group.add(outerEdge);
  const center=new THREE.Mesh(new THREE.CircleGeometry(8.4,48),islandMaterial);center.rotation.x=-Math.PI/2;center.position.set(0,.01,28);group.add(center);
  const treeMat=new THREE.MeshStandardMaterial({color:0x3b6b3e,roughness:1});
  const stem=new THREE.Mesh(new THREE.CylinderGeometry(.28,.38,2.2,8),sideAsphalt);stem.position.set(0,1.1,28);group.add(stem);
  const crown=new THREE.Mesh(new THREE.SphereGeometry(1.8,12,10),treeMat);crown.position.set(0,2.9,28);group.add(crown);
  for(const [x,z] of [[-34,-48],[-34,104],[36,-48],[36,104]]){
   const building=new THREE.Mesh(new THREE.BoxGeometry(10,5,11),new THREE.MeshStandardMaterial({color:0x9a806b,roughness:.9}));building.position.set(x,2.5,z);group.add(building);
  }
  return group;
 }
 for(let i=0;i<3;i++)roundabouts.push(makeRoundabout());
 const colors=[0x277abb,0xe9c454,0xe5e8ea,0x404750,0x39987b,0xaa4640];
 const meshes=simulation.cars.map((c,i)=>{
  const group=new THREE.Group(),shell=body.clone(true);shell.position.y=0;group.add(shell);
  const material=new THREE.MeshPhysicalMaterial({color:colors[i%colors.length],metalness:.5,roughness:.3,clearcoat:1});
  let brakeLight;
  shell.traverse(o=>{if(!o.isMesh)return;if(o.material===body.children[0].material)o.material=material;
   if(o.material.emissive&&o.material.emissive.getHex()===0xff0000){o.material=o.material.clone();brakeLight=o.material;}
  });
  const wheelGeometry=new THREE.CylinderGeometry(.34,.34,.26,12);wheelGeometry.rotateX(Math.PI/2);
  const rubber=new THREE.MeshStandardMaterial({color:0x141419});
  const wheels=[];
  for(const x of [-1.3,1.3])for(const z of [-.92,.92]){
   const w=new THREE.Mesh(wheelGeometry,rubber);w.position.set(x,.34,z);group.add(w);wheels.push(w);
  }
  scene.add(group);return {group,wheels,brakeLight,frontWheels:[]};
 });
 let lastRegion=NaN,lastJunctionRegion=NaN;
 function placeJunctions(x){
  const center=Math.round(x/JUNCTION_SPACING);
  junctions.forEach((j,i)=>{
   const n=center+i-3;j.group.position.x=n*JUNCTION_SPACING;
  });
  roundabouts.forEach((r,i)=>{
   const n=center+i*3-3;r.position.set(n*JUNCTION_SPACING+90,0,0);
  });
  lastJunctionRegion=center;
 }
 return {simulation,update(dt){
  const vx=st.u*Math.cos(st.th)-st.v*Math.sin(st.th);
  simulation.update(dt,{x:st.x,z:st.z,vx,speed:Math.hypot(st.u,st.v)});
  const halfX=2.1*Math.abs(Math.cos(st.th))+1.05*Math.abs(Math.sin(st.th));
  const halfZ=2.1*Math.abs(Math.sin(st.th))+1.05*Math.abs(Math.cos(st.th));
  simulation.cars.forEach((c,i)=>{
   const dx=st.x-c.x,dz=st.z-c.z,px=halfX+2.1-Math.abs(dx),pz=halfZ+1.05-Math.abs(dz);
   if(px>0&&pz>0){
    if(px<pz)st.x+=(Math.sign(dx)||-c.dir)*px;else st.z+=(Math.sign(dz)||1)*pz;
    st.u*=Math.exp(-12*dt);st.v*=Math.exp(-12*dt);c.speed*=Math.exp(-12*dt);
   }
   const m=meshes[i];m.group.position.set(c.x,0,c.z);
   // Nose orientation follows the velocity vector through a real, gradual lane change.
   const yaw=Math.atan2(-c.lateralSpeed,c.dir*Math.max(c.speed,.4));
   m.group.rotation.y=yaw;
   m.wheels.forEach((w,k)=>{w.rotation.z-=c.speed*dt/.34;if(k<2)w.rotation.y=c.steer;});
   if(m.brakeLight)m.brakeLight.emissiveIntensity=c.braking?3.5:.8;
  });
  const region=Math.round(st.x/64);
  if(region!==lastRegion){segments.forEach((s,i)=>s.position.x=(region+i-8)*64);lastRegion=region;}
  const junctionRegion=Math.round(st.x/JUNCTION_SPACING);
  if(junctionRegion!==lastJunctionRegion)placeJunctions(st.x);
  junctions.forEach(j=>j.heads.forEach((lamp,k)=>{
   const n=Math.round(j.group.position.x/JUNCTION_SPACING),phase=positiveMod(simulation.time+n*3+(k>=2?14:0),28);
   lamp.material=phase<11?signalMats.green:phase<13?signalMats.amber:signalMats.red;
  }));
 }};
};
})(typeof window!=='undefined'?window:globalThis);

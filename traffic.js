/* Traffic simulation uses metres and seconds; rendering is kept separate for tests. */
(function(root){
'use strict';
const LANES=[-6,-2,2,6], COUNT=40, RANGE=520;
const direction=lane=>lane<2?-1:1;
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
class TrafficSimulation{
 constructor(random=Math.random){
  this.random=random;
  this.cars=Array.from({length:COUNT},(_,i)=>{
   const lane=i%4;
   return {x:(Math.floor(i/4)-4)*43+direction(lane)*15,z:LANES[lane],lane,dir:direction(lane),speed:12+random()*6,cruise:16+random()*9,blocked:0,reverse:0,signal:0,braking:false};
  });
 }
 gap(car,lane,actors){
  let front=Infinity,back=Infinity,leader=null;
  for(const other of actors){
   if(other===car||Math.abs(other.z-LANES[lane])>2.5)continue;
   const d=(other.x-car.x)*car.dir;
   if(d>=0&&d<front){front=d;leader=other;}
   if(d<0)back=Math.min(back,-d);
  }
  return {front,back,leader};
 }
 update(dt,player){
  dt=clamp(dt,0,.05);
  const actors=[...this.cars,player];
  for(const c of this.cars){
   if(Math.abs(c.x-player.x)>RANGE){
    // Reuse cars only beyond the fog; never spawn on another actor.
    const x=player.x+(c.x<player.x?1:-1)*(380+this.random()*100);
    if(!actors.some(o=>o!==c&&Math.abs(o.x-x)<22&&Math.abs(o.z-LANES[c.lane])<3)){
     c.x=x;c.z=LANES[c.lane];c.speed=c.cruise;c.blocked=0;c.reverse=0;
    }
   }
   let gap=this.gap(c,c.lane,actors);
   // Also watch the lane we are crossing, including a player straddling a marking.
   for(const o of actors){
    const d=(o.x-c.x)*c.dir;
    if(o!==c&&Math.abs(o.z-c.z)<2.5&&d>=0&&d<gap.front)gap={...gap,front:d,leader:o};
   }
   const leaderSpeed=gap.leader?(gap.leader.speed===undefined?gap.leader.vx*c.dir:gap.leader.speed*gap.leader.dir*c.dir):c.cruise;
   let target=Math.min(c.cruise,Math.max(0,(gap.front-6)/1.3),Math.max(0,leaderSpeed)+(gap.front>15?c.cruise:0));
   c.blocked=c.speed<1&&target<1?c.blocked+dt:0;
   c.signal=0;
   const adjacent=c.lane%2===0?c.lane+1:c.lane-1;
   if(gap.front<Math.max(22,c.speed*1.7)&&Math.abs(c.z-LANES[c.lane])<.2){
    const alternative=this.gap(c,adjacent,actors);
    if(alternative.front>Math.max(18,c.speed*1.6)&&alternative.back>32&&alternative.front>gap.front+10){
     c.signal=Math.sign(LANES[adjacent]-c.z);c.lane=adjacent;c.blocked=0;
    }
   }
   // If boxed in, wait, then back up slowly only when there is room behind.
   if(c.blocked>5&&gap.back>12&&Math.abs(c.z-LANES[c.lane])<.2){c.reverse=1.3;c.blocked=0;}
   if(c.reverse>0){
    c.reverse-=dt;
    target=gap.back>8?-1.8:0;
   }
   const oldSpeed=c.speed;
   c.speed+=clamp(target-c.speed,-9*dt,2.8*dt);
   if(c.speed>0)c.speed=Math.min(c.speed,Math.max(0,(gap.front-5)/Math.max(dt,.001)));
   c.braking=c.speed<oldSpeed-.01||target<1;
   const nextZ=c.z+clamp(LANES[c.lane]-c.z,-2.2*dt,2.2*dt);
   // Abort lateral movement if another vehicle enters the merging space.
   if(!actors.some(o=>o!==c&&Math.abs(o.x-c.x)<6&&Math.abs(o.z-nextZ)<2.15))c.z=nextZ;
   c.x+=c.dir*c.speed*dt;
  }
 }
}
if(typeof module!=='undefined')module.exports={TrafficSimulation,LANES};
root.TrafficSimulation=TrafficSimulation;
root.createTrafficWorld=function(THREE,scene,body,st){
 const simulation=new TrafficSimulation();
 const road=new THREE.Group();scene.add(road);
 const asphalt=new THREE.MeshStandardMaterial({color:0x30343b,roughness:.95});
 const white=new THREE.MeshBasicMaterial({color:0xe8e7d9});
 const yellow=new THREE.MeshBasicMaterial({color:0xeac45d});
 const segments=[];
 function strip(group,x,z,length,width,material){
  const mesh=new THREE.Mesh(new THREE.BoxGeometry(length,.025,width),material);mesh.position.set(x,.025,z);group.add(mesh);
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
  scene.add(group);return {group,wheels,brakeLight};
 });
 let lastRegion=NaN;
 return {simulation,update(dt){
  const vx=st.u*Math.cos(st.th)-st.v*Math.sin(st.th);
  simulation.update(dt,{x:st.x,z:st.z,vx});
  // Solid contact with the player; resolve the shallowest penetration.
  const halfX=2.1*Math.abs(Math.cos(st.th))+1.05*Math.abs(Math.sin(st.th));
  const halfZ=2.1*Math.abs(Math.sin(st.th))+1.05*Math.abs(Math.cos(st.th));
  simulation.cars.forEach((c,i)=>{
   const dx=st.x-c.x,dz=st.z-c.z,px=halfX+2.1-Math.abs(dx),pz=halfZ+1.05-Math.abs(dz);
   if(px>0&&pz>0){
    if(px<pz)st.x+=(Math.sign(dx)||-c.dir)*px;else st.z+=(Math.sign(dz)||1)*pz;
    st.u*=Math.exp(-12*dt);st.v*=Math.exp(-12*dt);c.speed*=Math.exp(-12*dt);
   }
   const m=meshes[i];m.group.position.set(c.x,0,c.z);
   m.group.rotation.y=c.dir===1?0:Math.PI;
   m.wheels.forEach(w=>w.rotation.z-=c.speed*dt/.34);
   if(m.brakeLight)m.brakeLight.emissiveIntensity=c.braking?3.5:.8;
  });
  const region=Math.round(st.x/64);
  if(region!==lastRegion){segments.forEach((s,i)=>s.position.x=(region+i-8)*64);lastRegion=region;}
 }};
};
})(typeof window!=='undefined'?window:globalThis);

const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const {TrafficSimulation,LANES,JUNCTION_SPACING}=require('../traffic.js');
const farPlayer={x:10000,z:100,vx:0,speed:0};
function car(x,lane,speed=0){return {x,z:LANES[lane],lane,targetLane:lane,dir:lane<2?-1:1,speed,cruise:20,lateralSpeed:0,decision:0};}
function run(sim,seconds,p=farPlayer){for(let i=0;i<seconds*100;i++)sim.update(.01,p);}
test('traffic contains 40 autonomous cars moving in both directions',()=>{
 const sim=new TrafficSimulation(()=>.5);assert.equal(sim.cars.length,40);
 const before=sim.cars.map(c=>c.x);
 run(sim,1,{x:0,z:100,vx:0});
 sim.cars.forEach((c,i)=>assert.ok((c.x-before[i])*c.dir>0));
});
test('car senses a slow leader and smoothly merges into an available same-direction lane',()=>{
 const sim=new TrafficSimulation(()=>.5);sim.cars=[car(0,2,10)];
 let maxLateralStep=0;
 for(let i=0;i<400;i++){
  const before=sim.cars[0].z;sim.update(.01,{x:17,z:2,vx:0,speed:0});
  maxLateralStep=Math.max(maxLateralStep,Math.abs(sim.cars[0].z-before));
 }
 assert.equal(sim.cars[0].lane,3);assert.ok(sim.cars[0].z>5.7);
 assert.ok(maxLateralStep<.026,'lane change should be a controlled steering arc, not a lateral snap');
 assert.ok(sim.cars[0].speed>5,'AI should use the safe target lane rather than stop and slide sideways');
});
test('boxed traffic brakes instead of crossing the median or entering oncoming traffic',()=>{
 const sim=new TrafficSimulation(()=>.5);sim.cars=[car(0,2,8)];
 run(sim,4,{x:15,z:4,vx:0,speed:0});
 assert.equal(sim.cars[0].lane,2);assert.ok(sim.cars[0].x<10.1);
 assert.ok(sim.cars[0].speed<1);
});
test('autonomous drivers yield at red lights before the generated intersections',()=>{
 const red=new TrafficSimulation(()=>.5),green=new TrafficSimulation(()=>.5);
 red.cars=[car(-25,2,12)];green.cars=[car(-25,2,12)];red.time=14;green.time=1;
 run(red,2,{x:-500,z:100,vx:0,speed:0});run(green,2,{x:-500,z:100,vx:0,speed:0});
 assert.ok(red.cars[0].x<0,'red-light car must stop before the junction');
 assert.ok(green.cars[0].x>0,'green-light car should proceed through the crossing');
 assert.ok(red.cars[0].speed<green.cars[0].speed);
});
test('traffic stays forward-moving, finite and bounded during a long journey',()=>{
 const sim=new TrafficSimulation(()=>.5);
 for(let i=0;i<2000;i++)sim.update(.02,{x:i*8,z:100,vx:400,speed:400});
 assert.equal(sim.cars.length,40);
 for(const c of sim.cars){assert.ok(Number.isFinite(c.x));assert.ok(Number.isFinite(c.z));assert.ok(c.speed>=0);assert.ok(Math.abs(c.x-15992)<550);assert.ok(c.lane>=0&&c.lane<4);}
});
test('both entry pages stay identical and all JavaScript parses',()=>{
 const html=fs.readFileSync('index.html','utf8');assert.equal(html,fs.readFileSync('main.html','utf8'));
 for(const [,script] of html.matchAll(/<script>([\s\S]*?)<\/script>/g))assert.doesNotThrow(()=>new Function(script));
 assert.ok(fs.existsSync('vendor/three.min.js'));
});

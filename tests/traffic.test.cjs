const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const {TrafficSimulation,LANES}=require('../traffic.js');
const player={x:10000,z:100,vx:0};
function car(x,lane,speed=0){return {x,z:LANES[lane],lane,dir:lane<2?-1:1,speed,cruise:20,blocked:0,reverse:0};}
function run(sim,seconds,p=player){for(let i=0;i<seconds*100;i++)sim.update(.01,p);}
test('40 cars drive in both directions',()=>{
 const sim=new TrafficSimulation(()=>.5);assert.equal(sim.cars.length,40);
 const before=sim.cars.map(c=>c.x);
 run(sim,1,{x:0,z:100,vx:0});
 sim.cars.forEach((c,i)=>assert.ok((c.x-before[i])*c.dir>0));
});
test('blocked car changes to a safe same-direction lane',()=>{
 const sim=new TrafficSimulation(()=>.5);sim.cars=[car(0,2,10)];
 run(sim,4,{x:17,z:2,vx:0});
 assert.equal(sim.cars[0].lane,3);assert.ok(sim.cars[0].z>5.8);
});
test('boxed car stops rather than crossing into oncoming traffic',()=>{
 const sim=new TrafficSimulation(()=>.5);sim.cars=[car(0,2,8)];
 // Wide blockage covers both lanes; no unsafe pass is available.
 run(sim,4,{x:15,z:4,vx:0});
 assert.equal(sim.cars[0].lane,2);assert.ok(sim.cars[0].x<=10.01);
 assert.ok(sim.cars[0].speed<1);
});
test('blocked vehicle tries to reverse when rear space is free',()=>{
 const sim=new TrafficSimulation(()=>.5);sim.cars=[car(0,2)];
 run(sim,6,{x:5,z:4,vx:0});
 assert.ok(sim.cars[0].speed<0);assert.ok(sim.cars[0].x<0);
});
test('traffic stays finite and bounded on long journeys',()=>{
 const sim=new TrafficSimulation(()=>.5);
 for(let i=0;i<2000;i++)sim.update(.02,{x:i*8,z:100,vx:400});
 assert.equal(sim.cars.length,40);
 for(const c of sim.cars){assert.ok(Number.isFinite(c.x));assert.ok(Math.abs(c.x-15992)<550);assert.ok(c.lane>=0&&c.lane<4);}
});
test('both entry pages stay identical and all JavaScript parses',()=>{
 const html=fs.readFileSync('index.html','utf8');assert.equal(html,fs.readFileSync('main.html','utf8'));
 for(const [,script] of html.matchAll(/<script>([\s\S]*?)<\/script>/g))assert.doesNotThrow(()=>new Function(script));
 assert.ok(fs.existsSync('vendor/three.min.js'));
});

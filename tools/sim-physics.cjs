// Banc de test headless : extrait la physique réelle de index.html et la fait tourner
// sans navigateur. Sert à mesurer l'angle de dérive, la vitesse et les braquages.
const fs=require('node:fs');
const path=require('node:path');

const ROOT=path.resolve(__dirname,'..');

function sliceBetween(html,from,to){
  const start=html.indexOf(from);
  if(start<0)throw new Error('introuvable: '+from);
  const end=to?html.indexOf(to,start):-1;
  return html.slice(start,end>start?end:undefined);
}

// Construit un contexte isolé contenant exactement le code de simulation du jeu.
function makeSim(html,src){
  html=html||fs.readFileSync(path.join(ROOT,'index.html'),'utf8');
  src=src||html;
  const parts=[
    sliceBetween(html,'const R=0.34,W=0.26,TRK=0.92;','const renderer='),
    sliceBetween(src,'const M=1250,A=1.3,B=1.3','const st='),
    sliceBetween(src,'const st=','// ---------- Circuit large'),
    'const wheelOmega=[0,0,0,0];let axs=0,ays=0,drift=false,wsExtra=0,locked=false,inp={acc:0,brk:0};const keys={};',
    sliceBetween(src,'const clamp=(x,a,b)','function step(dt){'),
    sliceBetween(src,'function step(dt){','// suspension :'),
    'function resetState(){for(const k of Object.keys(st))st[k]=0;axs=0;ays=0;drift=false;wsExtra=0;locked=false;for(let i=0;i<4;i++)wheelOmega[i]=0;}\nreturn {st,step,keys,DRIFT,resetState,get axs(){return axs;}};'
  ];
  return new Function(parts.join('\n'))();
}

// Lance une session : setKeys à mi-parcours pour changer les entrées, mesures renvoyées.
function run(sim,{seconds=6,dt=1/60,keys=()=>({}),start={}}={}){
  const {st,step}=sim;sim.resetState();
<<<<<<< HEAD
  Object.assign(st,{x:0,z:0,th:0,u:0,v:0,r:0,steer:0,sin:0,slip:0},start);
=======
  Object.assign(st,{x:0,z:0,th:0,u:0,v:0,r:0,steer:0,bd:0},start);
>>>>>>> eb93d27c3c38bab1a0e72be5f273d1f3827d97b1
  for(const k of Object.keys(sim.keys))delete sim.keys[k];
  const log=[];
  const steps=Math.round(seconds/dt);
  for(let i=0;i<steps;i++){
    const t=i*dt;
    for(const k of Object.keys(sim.keys))delete sim.keys[k];
    Object.assign(sim.keys,keys(t,st));
    step(dt);
<<<<<<< HEAD
    log.push({t,u:st.u,v:st.v,r:st.r,steer:st.steer,bd:st.slip,beta:Math.atan2(st.v,Math.abs(st.u)>.2?st.u:1)});
=======
    log.push({t,u:st.u,v:st.v,r:st.r,steer:st.steer,bd:st.bd,beta:Math.atan2(st.v,Math.abs(st.u)>.2?st.u:1)});
>>>>>>> eb93d27c3c38bab1a0e72be5f273d1f3827d97b1
  }
  return log;
}

const kmh=u=>Math.abs(u)*3.6;
const deg=rad=>rad*180/Math.PI;

module.exports={makeSim,run,kmh,deg};

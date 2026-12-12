// Banc de test headless : extrait la physique réelle de index.html et la fait tourner
// sans navigateur. Sert à mesurer l'angle de dérive, la vitesse et les braquages.
const fs=require('node:fs');
const path=require('node:path');

const ROOT=path.resolve(__dirname,'..');

// Cherche un marqueur (chaîne exacte ou expression régulière) à partir d'un
// offset : les marqueurs passent ainsi au travers des réformations du fichier.
function findIndex(haystack, pattern, from) {
  if (pattern instanceof RegExp) {
    const re = new RegExp(pattern.source, pattern.flags.includes('g') ? pattern.flags : pattern.flags + 'g');
    re.lastIndex = from;
    const m = re.exec(haystack);
    return m ? m.index : -1;
  }
  return haystack.indexOf(pattern, from);
}

function sliceBetween(html,from,to){
  const start=findIndex(html,from,0);
  if(start<0)throw new Error('introuvable: '+from);
  const end=to?findIndex(html,to,start):-1;
  return html.slice(start,end>start?end:undefined);
}

// Construit un contexte isolé contenant exactement le code de simulation du jeu.
function makeSim(html,src){
  html=html||fs.readFileSync(path.join(ROOT,'index.html'),'utf8');
  src=src||html;
  const parts=[
    sliceBetween(html,/const R\s*=\s*0\.34,\s*W\s*=\s*0\.26,\s*TRK\s*=\s*0\.92;/,/const renderer\s*=/),
    sliceBetween(src,/const M\s*=\s*1250,/,/const st\s*=/),
    sliceBetween(src,/const st\s*=/,/\/\/ ---------- Circuit large/),
    'const wheelOmega=[0,0,0,0];let axs=0,ays=0,drift=false,wsExtra=0,locked=false,inp={acc:0,brk:0};const keys={};',
    sliceBetween(src,/const clamp\s*=\s*\(/,/function step\(dt\)\s*\{/),
    sliceBetween(src,/function step\(dt\)\s*\{/,/\/\/ suspension :/),
    'function resetState(){for(const k of Object.keys(st))st[k]=0;axs=0;ays=0;drift=false;wsExtra=0;locked=false;for(let i=0;i<4;i++)wheelOmega[i]=0;}\nreturn {st,step,keys,DRIFT,resetState,get axs(){return axs;}};'
  ];
  return new Function(parts.join('\n'))();
}

// Lance une session : setKeys à mi-parcours pour changer les entrées, mesures renvoyées.
function run(sim,{seconds=6,dt=1/60,keys=()=>({}),start={}}={}){
  const {st,step}=sim;sim.resetState();
  Object.assign(st,{x:0,z:0,th:0,u:0,v:0,r:0,steer:0,sin:0,slip:0},start);
  for(const k of Object.keys(sim.keys))delete sim.keys[k];
  const log=[];
  const steps=Math.round(seconds/dt);
  for(let i=0;i<steps;i++){
    const t=i*dt;
    for(const k of Object.keys(sim.keys))delete sim.keys[k];
    Object.assign(sim.keys,keys(t,st));
    step(dt);
    log.push({t,u:st.u,v:st.v,r:st.r,steer:st.steer,bd:st.slip,beta:Math.atan2(st.v,Math.abs(st.u)>.2?st.u:1)});
  }
  return log;
}

const kmh=u=>Math.abs(u)*3.6;
const deg=rad=>rad*180/Math.PI;

module.exports={makeSim,run,kmh,deg};

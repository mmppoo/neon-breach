'use strict';
const {Run,cap,zones,frames,riftChoices,riftMedals,rifts,medals,upgrades}=NEON, $=id=>document.getElementById(id);
const cv=$('field'),shell=$('shell'), dialog=$('dialog'), modal=dialog.firstElementChild;
let g=cv.getContext('2d',{alpha:false});
const tex=document.createElement('canvas');tex.width=192;tex.height=192;const tc=tex.getContext('2d'), pixels=tc.createImageData(192,192);
let rseed=1871;for(let i=0;i<pixels.data.length;i+=4){rseed=(rseed*1664525+1013904223)>>>0;const n=rseed&1?255:10;pixels.data[i]=n;pixels.data[i+1]=n;pixels.data[i+2]=n;pixels.data[i+3]=(rseed>>>25)&19;}tc.putImageData(pixels,0,0);const grain=g.createPattern(tex,'repeat');
const motionSystem=matchMedia('(prefers-reduced-motion: reduce)');
let reduce=motionSystem.matches;
const key='neon-breach-profile-v1';
let quotaOK=true, currentRoute, glow=0, awaiting=0;
const allMedals=[...medals,...(NEON.mirrorMedals||[])];
// Finishes are cosmetic; neither the Run constructor nor collision logic reads them.
const finishes=[
 {id:'pearl',name:'极地白瓷',cost:0,tone:'#b9fff0',
  hull:['#ffffff','#dcf3ff','#79a1bc','#354461'],
  wing:['#4a718e','#b7d6e3','#eef5f7','#65859d'],
  pane:['#73e2da','#086575','#082239','#0f2440']},
 {id:'tide',name:'夜潮钴蓝',cost:180,tone:'#68f1ff',
  hull:['#d8eeff','#7cb9ec','#244e9f','#102b52'],
  wing:['#152341','#3b69c4','#7cc7f6','#203869'],
  pane:['#abfcff','#168db1','#113974','#0b224a']},
 {id:'solstice',name:'鎏金霞光',cost:360,tone:'#ffe9aa',
  hull:['#fffddc','#ffdd99','#e7a166','#814462'],
  wing:['#652b61','#ed9771','#ffecab','#a35d66'],
  pane:['#fde0ff','#aa74cf','#672887','#281739']}
];
function currentFinish(){return finishes.find(f=>f.id===profile.paint)||finishes[0];}

const blankRift=()=>({runs:0,cleared:0,best:0,redBest:0,contracts:[],badges:{},sidegrade:'standard'});
const initial=()=>({records:[],credits:0,mods:{hull:0,amp:0,cell:0},sound:false,volume:60,daily:{},rift:blankRift()});
const dictionary=v=>!!v&&typeof v==='object'&&!Array.isArray(v);
const whole=(n,max=Number.MAX_SAFE_INTEGER)=>Number.isFinite(n)?cap(Math.floor(n),0,max):0;
// Repair each field independently. Loading never writes a save. A bad entry
// must not throw away earned credits, good records, or earlier upgrades.
function readProfile(){
 let p;
 try{p=JSON.parse(localStorage.getItem(key));}catch{}
 if(!dictionary(p))p={};
 const out={...initial(),...p};
 out.records=Array.isArray(p.records)?p.records.filter(r=>dictionary(r)&&Number.isFinite(r.score)&&r.score>=0)
  .map(r=>({...r,d:Number.isFinite(r.d)&&r.d>=0?r.d:0})).sort((a,b)=>b.score-a.score).slice(0,12):[];
 out.credits=whole(p.credits);out.sound=p.sound===true;
 out.mods={hull:whole(p.mods?.hull,3),amp:whole(p.mods?.amp,3),cell:whole(p.mods?.cell,3)};
 out.daily=dictionary(p.daily)?Object.fromEntries(Object.entries(p.daily)
  .filter(([k,v])=>/^\d{4}-\d{2}-\d{2}$/.test(k)&&dictionary(v)&&Number.isFinite(v.score)&&v.score>=0)):{};
 const r=out.rift={...blankRift(),...(dictionary(p.rift)?p.rift:{})};
 for(const field of ['runs','cleared','best','redBest'])r[field]=whole(r[field]);
 if(!upgrades.some(u=>u.id===r.sidegrade))r.sidegrade='standard';
 r.contracts=Array.isArray(r.contracts)?[...new Set(r.contracts.filter(id=>rifts.some(c=>c.id===id)))]:[];
 r.badges=dictionary(r.badges)?Object.fromEntries(Object.entries(r.badges)
  .filter(([k,v])=>allMedals.some(m=>m.id===k)&&(v===true||Number.isFinite(v)&&v>0))):{};
 const owned=Array.isArray(p.paints)?p.paints:[];
 out.paints=finishes.filter(f=>!f.cost||owned.includes(f.id)).map(f=>f.id);
 out.paint=out.paints.includes(p.paint)?p.paint:'pearl';
 const cleared=Array.isArray(p.mirrorLog)?p.mirrorLog:[];
 out.mirrorLog=['echo:calm','echo:bold','split:calm','split:bold'].filter(k=>cleared.includes(k));
 return out;
}
let profile=readProfile();
const persist=()=>{try{localStorage.setItem(key,JSON.stringify(profile));quotaOK=true;}catch{quotaOK=false;}};
profile.volume=Number.isFinite(profile.volume)?cap(Math.round(profile.volume),1,100):60;
function motionPref(){
 reduce=typeof profile.reducedMotion==='boolean'?profile.reducedMotion:motionSystem.matches;
 shell.dataset.reduce=String(reduce);
}
motionPref();
motionSystem.addEventListener?.('change',motionPref);
let run=null,state='menu', W=0,H=0,R=1,baseY=0,hor=0,half=0,mid=0, last=0,menuT=0,note=0,shock=0,shake=0,hitFlash=0,particles=[],arcFX=[], floaters=[],openedFrom=null,pointer=null,lastHud=0,launchMode='campaign';
let A=null, fireAt=0, launchFrame='wing', exposedTip=false, launchRift=null, pressure='standard', goldFX=[], gold=0, streakText=null, morph=0;
let pickup=null,relayFx=null;
let rings=[],debris=[],lastImpact=0,stamp=0;
const imgs=[0,1,2].map(i=>{const im=new Image();im.src='zone'+i+'.webp';return im;});
const sc=(lo,hi)=>lo+Math.random()*(hi-lo);
const fmt=n=>Math.floor(n).toLocaleString('zh-CN');
function resize(){
 const w=cv.clientWidth,h=cv.clientHeight;
 // Bound fill cost on HiDPI and ultra-wide displays; keep phone text sharp.
 const r=Math.min(devicePixelRatio||1,w<620?2:1.7,Math.sqrt(3200000/Math.max(1,w*h)));
 if(w===W&&h===H&&r===R)return;
 W=w;H=h;R=r;cv.width=Math.round(w*r);cv.height=Math.round(h*r);g.setTransform(r,0,0,r,0,0);
 mid=W*.5;hor=H*(W<520?.245:.215);baseY=H*.805;half=Math.min(W*.415,H*.505);
 particles.length=debris.length=floaters.length=rings.length=0;
 stamp=0;
}
resize();window.addEventListener('resize',resize);
function point(x,z,h=0){const p=32/(z+32), shift=Math.sin((run?.stage||0)*.9+1.1)*(1-p)*(W<580?13:32);return [mid+shift+x*half*p,hor+(baseY-hor)*p-h*p,p];}
function line(x,y,a,b,col,w=1){g.strokeStyle=col;g.lineWidth=w;g.beginPath();g.moveTo(x,y);g.lineTo(a,b);g.stroke();}
function poly(pts,c,stroke=null,lw=1){g.beginPath();for(let j=0;j<pts.length;j++){const p=pts[j];if(j)g.lineTo(p[0],p[1]);else g.moveTo(p[0],p[1]);}g.closePath();if(c){g.fillStyle=c;g.fill();}if(stroke){g.strokeStyle=stroke;g.lineWidth=lw;g.stroke();}}
function ell(x,y,a,b,c){g.beginPath();g.ellipse(x,y,Math.max(.01,a),Math.max(.01,b),0,0,6.29);g.fillStyle=c;g.fill();}
function bloom(x,y,r,c){if(r<1)return;let a=g.createRadialGradient(x,y,0,x,y,r);a.addColorStop(0,c);a.addColorStop(1,'transparent');g.fillStyle=a;g.fillRect(x-r,y-r,r*2,r*2);}
const stars=Array.from({length:148},(_,i)=>[(Math.sin(i*101.67)*.5+.5),(Math.cos(i*75.23)*.5+.5),.38+(i%7)*.11]);
function backdrop(index){
 const zone=zones[index], sky=g.createLinearGradient(0,0,0,H);
 sky.addColorStop(0,zone.sky);sky.addColorStop(.46,zone.fog);sky.addColorStop(.68,'#111c35');sky.addColorStop(1,'#050914');g.fillStyle=sky;g.fillRect(0,0,W,H);
 const im=imgs[index];
 if(im.complete&&im.naturalWidth){const zoom=Math.max(W/im.naturalWidth,H/im.naturalHeight)*1.015, a=im.naturalWidth*zoom,b=im.naturalHeight*zoom;g.drawImage(im,(W-a)/2,(H-b)*.46,a,b);
  const v=g.createLinearGradient(0,0,0,H);v.addColorStop(0,'#05071922');v.addColorStop(.55,'#040d1800');v.addColorStop(1,'#0308129c');g.fillStyle=v;g.fillRect(0,0,W,H);
 } else {
  const cx=W*.53,cy=H*.25,r=H*.134;bloom(cx,cy,r*1.9,zone.tone+'4b');g.strokeStyle=zone.tone;g.lineWidth=1.6;g.beginPath();g.arc(cx,cy,r,0,6.29);g.stroke();
  for(let l=0;l<3;l++) for(let i=0;i<54;i++){const w=W/(l===0?30:l===1?20:12), x=i*w*.73-W*.2, k=Math.sin((i+3)*15.18+l*6.04)*.5+.5, end=H*(.48+l*.095); if(Math.abs(x-mid)<W*.09&&l>0)continue;
   const h=(.057+k*k*.36)*H*(.5+l*.2);g.fillStyle=['#20314e','#13213d','#0a1529'][l];g.fillRect(x,end-h,w*.85,h);g.fillStyle=zone.tone+'42';g.fillRect(x+w*.64,end-h+4,1,h*.8);for(let j=8;j<h-6;j+=10){if((j+i)%7<4)g.fillRect(x+w*.22,end-h+j,w*.23,1);}
  }
 }
}
// Keep weather decorative and outside the high-contrast target lanes.
function weather(index,t){
 if(reduce)return;
 if(index===0){
  g.strokeStyle='#c5f4ff30';g.lineWidth=.68;g.beginPath();
  for(let i=0;i<stars.length;i+=2){
   const [sx,sy]=stars[i],x=(sx*W-t*(20+i%17)+W*1000)%W,y=(sy*H+t*(128+i%9*7))%H;
   if(Math.abs(x-mid)<half*.8&&y>H*.34)continue;
   g.moveTo(x,y);g.lineTo(x-3,y+9+i%9);
  }
  g.stroke();return;
 }
 const fire=index===1;
 for(let j=0;j<2;j++){
  g.fillStyle=fire?(j?'#ffad69b0':'#ffebc596'):(j?'#daa7feaa':'#92e7ffa8');
  g.beginPath();
  for(let i=j;i<stars.length;i+=2){
   const [sx,sy,r]=stars[i],x=sx*W+Math.sin(t*.6+i)*17,y=(sy*H+(fire?-1:1)*t*(15+i%17)+H*1000)%H;
   if(Math.abs(x-mid)<half*.73&&y>H*.33)continue;
   g.rect(x,y,r*1.65,r*(fire?3.3:1.85));
  }
  g.fill();
 }
}

// Each route has a different portal anchored to the deck at the haze line;
// player and enemy alignment remains in the same perspective in every zone.
function skyline(index,far){
 const [x,y,p]=point(0,far),r=half*p*1.13,c=zones[index].tone;
 g.save();g.translate(x,y);g.scale(r/64,r/64);
 const arch=metal(0,-76,0,8,[['#26536a','#934c39','#465699'][index],['#14253c','#392134','#262951'][index],'#121f34']);
 const shell=metal(0,-80,0,14,[['#8cb2be','#e7a168','#aea3ff'][index],'#1f2846','#4a5871','#172338']);
 const arc=(radius,start,end,col,width)=>{
  g.strokeStyle=col;g.lineWidth=width;g.beginPath();g.arc(0,0,radius,start,end);g.stroke();
 };
 if(index===0){
  // Harbor: segmented aperture and suspended cable anchors.
  g.fillStyle=arch;g.beginPath();g.arc(0,0,65,Math.PI,Math.PI*2);g.fill();
  arc(67,Math.PI*.97,Math.PI*2.03,'#142135',15);
  arc(67,Math.PI*.97,Math.PI*2.03,shell,12);
  arc(71,Math.PI,Math.PI*2,'#b1e8ff8e',.8);
  arc(59,Math.PI,Math.PI*2,'#1b3048',4);
  arc(57,Math.PI,Math.PI*2,'#90fffcb7',.8);
  for(let i=0;i<12;i++)arc(66,Math.PI*(1.01+i/12),Math.PI*(1.073+i/12),i%3?'#5ca2ae':'#8eeede',2.65);
  for(const s of [-1,1]){
   g.save();g.scale(s,1);
   poly([[62,9],[68,-42],[74,-56],[79,-45],[84,-17],[78,6]],shell,'#9ab9c9',.84);
   poly([[65,4],[70,-33],[72,-19],[70,3]],'#58cbbd');
   poly([[63,5],[76,-5],[90,-10],[85,6],[69,13]],'#203a53','#94b5c0',.84);
   line(72,-47,80,-24,'#bcefea',1.32);
   line(75,-54,42,-65,'#9cbcca',.92);
   line(75,-54,45,-49,'#769db4',.61);
   line(73,-54,73,-67,'#6c8099',1.1);
   ell(73,-67,1.3,1.3,'#ffbf92');
   for(let i=0;i<3;i++)line(72+i*3.6,5,74+i*3.6,-1,c,.86);
   g.restore();
  }
 }else if(index===1){
  // Furnace: hexagonal blast doors surrounded by forged plate and narrow vents.
  poly([[-67,0],[-51,-53],[-21,-66],[21,-66],[51,-53],[67,0]],arch,'#251830',6);
  for(const s of [-1,1]){
   g.save();g.scale(s,1);
   poly([[0,-55],[24,-55],[44,-44],[62,1],[78,8],[68,-48],[43,-67],[0,-69]],shell,'#cf9478',1.3);
   poly([[18,-57],[42,-45],[59,-3],[52,-40],[31,-57]],'#ff9a54');
   poly([[1,-57],[25,-57],[39,-66],[0,-66]],'#2a2938','#b68b7e',1.23);
   poly([[69,-24],[64,-43],[78,-47],[92,-19],[84,3],[76,10],[72,3]],'#512d35','#ed986c',1);
   poly([[66,-44],[77,-47],[82,-35],[71,-33]],'#b77250');
   for(let i=0;i<4;i++)line(73+i,-29+i*6,82+i,-31+i*6,'#ffaa63',2.2);
   line(53,-42,63,-15,'#f8c997',1.1);
   line(3,-61,23,-61,'#ff8641',2.4);
   bloom(25,-43,17,'#ff8d3b88');g.restore();
  }
 }else{
  // Aurora: a lattice of opposing refractive prisms.
  poly([[-70,0],[-36,-52],[0,-78],[36,-52],[70,0]],arch,'#c8eeff',1.5);
  for(const s of [-1,1]){
   g.save();g.scale(s,1);
   poly([[0,-78],[42,-59],[69,-23],[75,11],[57,-10],[32,-42]],shell,'#dbedff',1.04);
   poly([[9,-65],[39,-58],[63,-28],[48,-35]],'#a9a1ec');
   poly([[42,-58],[52,-76],[57,-41],[76,-27],[98,-41],[74,11]],'#596bafac','#d2ddff',1.03);
   poly([[71,6],[77,-22],[92,-35]],'#91e2ffb8');
   line(0,-63,32,-39,'#9cefff',2.3);
   line(32,-39,56,-7,'#9cefff',1.1);
   line(58,-37,69,-11,'#d9f3ff',1.6);
   poly([[0,-68],[8,-57],[0,-44]],'#d2d5ff');
   g.restore();
  }
 }
 // A tunnel with recessed ribs, an environmental light and a shadowed sill.
 for(let i=0;i<5;i++){
  const n=1-i*.16;
  g.save();g.scale(n,n);
  if(index===0)arc(49,Math.PI,Math.PI*2,'#79edf972',1.3);
  else if(index===1)poly([[-48,0],[-35,-31],[-20,-44],[20,-44],[35,-31],[48,0]],null,'#ffa8756e',1.4);
  else poly([[-47,0],[0,-46],[47,0]],null,'#b8c1ff91',1.55);
  g.restore();
 }
 bloom(0,-4,51,c+'77');
 line(-48,0,48,0,c+'b0',1.54);
 g.restore();
}

// Only one full-resolution cached surface. It contains the static skyline,
// atmospheric color, wet reflections and rail bodies for the current view.
// All objects with hitboxes still render at their precise live coordinates.
const scenery=document.createElement('canvas'), pool=new Map();
let sceneryKey='';
function renderTo(surface,paint,opaque=false){
 const screen=g;
 g=surface.getContext('2d',{alpha:!opaque});
 try{paint();}finally{g=screen;}
}
function plate(index){
 const home=state==='menu',im=imgs[index];
 const id=[W,H,R,index,home?'home':run.stage,!!im.naturalWidth].join(':');
 if(id!==sceneryKey){
  scenery.width=cv.width;scenery.height=cv.height;
  renderTo(scenery,()=>{
   g.setTransform(R,0,0,R,0,0);backdrop(index);
   if(!home)deck(index);
   else{
    const wash=g.createLinearGradient(0,0,W,H*.2);
    wash.addColorStop(0,'#030a18e8');wash.addColorStop(.61,'#05132645');wash.addColorStop(1,'#0d102026');
    g.fillStyle=wash;g.fillRect(0,0,W,H);
   }
  },true);
  sceneryKey=id;
 }
 g.save();g.setTransform(1,0,0,1,0,0);g.drawImage(scenery,0,0);g.restore();
}
const FAR=158;
function deck(index){
 const z=zones[index],far=FAR,near=-11;
 const strip=(a,b,start,end,c)=>poly([point(a,start),point(b,start),point(b,end),point(a,end)],c);
 skyline(index,far);
 const colors=[
  ['#2c5c70','#1b3446','#112536','#0a192b'],
  ['#95614e','#382632','#291f2d','#140f1d'],
  ['#6275a5','#282b52','#171f42','#0b142e']
 ][index];
 const grad=metal(0,point(0,far)[1],0,H,colors);
 strip(-1.10,1.10,far,near,grad);
 g.save();g.clip();
 g.fillStyle=grain;g.globalAlpha=.68;g.fillRect(0,hor,W,H-hor);g.globalAlpha=1;
 for(const side of [-1,1]){
  for(const a of [.23,.63,.925]){
   const width=a>.89?.14:.21;
   for(let i=0;i<12;i++){
    const hw=width*(i+1)/12;
    const color=a===.925?z.tone+'08':i<8?z.tone+'03':'#e5eff703';
    strip(side*(a-hw),side*(a+hw),far,near,color);
   }
  }
  strip(side*.955,side*.963,far,near,z.tone+'bc');
  strip(side*.55,side*.557,far,near,'#020a1699');
  strip(side*.56,side*.564,far,near,'#b0c1cc29');
  // A single reflected strip breaks into many short glints toward the camera.
  let seed=384+index*171+side;
  const rand=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
  const c=['#ace2f2','#ff985e','#bef1ff'][index];
  for(let i=0;i<188;i++){
   const p=.25+rand()*1.18,u=32/p-32;
   const x=side*((i%5===0?.28:.87)+(rand()-.5)*.25);
   const [a,b]=point(x,u);
   const len=(1+rand()*rand()*half*.09)*p;
   g.fillStyle=c+(rand()>.9?'23':'0f');g.fillRect(a-len*.5,b,len,Math.max(.42,p*rand()));
  }
 }
 g.restore();
 for(const s of [-1,1]){
  const casing=['#335067','#76433c','#454776'][index];
  strip(s*1.01,s*1.16,far,near,casing);
  strip(s*1.015,s*1.027,far,near,z.tone+'b0');
  strip(s*1.043,s*1.132,far,near,'#081326');
  strip(s*1.077,s*1.092,far,near,z.tone+'70');
  const slab=(h1,h2,color)=>poly([point(s*1.134,far,h1),point(s*1.134,near,h1),point(s*1.134,near,h2),point(s*1.134,far,h2)],color);
  slab(0,20,['#385c72d8','#442835de','#6d75a9b4'][index]);
  slab(14,18,'#0a172dca');slab(18,20,'#cbd7e3b7');slab(7,8.4,z.tone+'7a');
 }
 const van=point(0,far);bloom(van[0],van[1],Math.min(W*.26,H*.175),z.tone+'59');
}

// A small number of moving transverse panels supply most of the optic flow.
// No full-deck clips/gradients are needed in the hot path.
function deckMotion(index,d){
 const c=zones[index].tone,pitch=9.5;
 const seam=(from,to,shift,col,w)=>{
  g.strokeStyle=col;g.lineWidth=w;g.beginPath();
  for(let j=0;j<=17;j++){
   const z=j*pitch-d%pitch+shift;if(z>FAR)break;
   const l=point(from,z),r=point(to,z);
   g.moveTo(l[0],l[1]);g.lineTo(r[0],r[1]);
  }
  g.stroke();
 };
 seam(-1.10,1.10,0,'#0004169e',1.3);seam(-1.10,1.10,-.135,'#d8f6ff29',.9);
 g.strokeStyle='#0e1b33';g.lineWidth=1.65;g.beginPath();
 for(const side of [-1,1]){
  for(let j=0;j<=17;j++){
   const z=j*pitch-d%pitch;if(z>FAR)break;
   const [x,y,p]=point(side*1.134,z);g.moveTo(x,y);g.lineTo(x,y-20*p);
  }
 }
 g.stroke();
 const strip=(a,b,z,len,col)=>poly([point(a,z),point(b,z),point(b,z+len),point(a,z+len)],col);
 for(let j=0;j<=12;j++){
  const z=j*pitch-d%pitch;
  for(const side of [-1,1]){
   strip(side*.885,side*.928,z+.55,1.3,c+'75');
   strip(side*.8,side*.86,z+.53,.28,'#040d1aba');
  }
  if(j<8)strip(-.006,.006,z+.55,1.4,'#c3ecf336');
 }
 for(let j=4;j>=0;j--){
  const z=j*pitch*4-d%(pitch*4);if(z>FAR||z<-11)continue;
  for(const side of [-1,1]){
   const [x,y,p]=point(side*1.134,z),scale=p*cap(half*.0028,.63,1.15);
   if(x< -60||x>W+60)continue;
   g.save();g.translate(x,y);g.scale(scale*side,scale);
   if(index===0){
    // Nimbus: blue enamel support with a cool lamp and wet base.
    poly([[-3,0],[-4,-56],[8,-75],[16,-68],[14,-7],[12,2]],'#152b41','#74a7c3',1);
    poly([[0,-41],[7,-63],[12,-64],[7,-31],[8,-4],[0,0]],'#3e6682');
    line(-1,-52,8,-69,'#adffec',3.5);line(2,-43,2,-21,c,1);
    line(-6,2,-19,21,'#96fffb54',3);
    ell(10,-72,2,2,'#ffab98');
   }else if(index===1){
    // Foundry: separate black heat sinks with amber-lit vents.
    poly([[-4,0],[0,-33],[5,-42],[36,-39],[44,-17],[35,5]],'#341d2b','#cd8260',1.4);
    poly([[4,-30],[8,-39],[34,-36],[29,-27]],'#b06548');
    for(let k=0;k<3;k++)line(6,-24+7*k,27,-22+7*k,'#ff9951',3.1);
    line(31,-29,35,-7,'#593647',3.5);
    line(-4,-5,-19,9,'#ffa36959',4);
   }else{
    // Aurora: refracting prismatic fins, open at the edge.
    poly([[0,0],[-1,-43],[19,-86],[29,-28],[16,3]],'#495689d9','#cee5ff',1.25);
    poly([[1,-37],[19,-85],[13,-31],[14,-5]],'#9ad6f8b2');
    poly([[19,-81],[27,-29],[16,-20]],'#69599b');
    line(14,-4,16,-24,'#9bf5fb',2);
    line(3,-6,7,-19,'#adbbff',1.8);
   }
   g.restore();
  }
 }
}

function metal(x1,y1,x2,y2,colors){
 const a=g.createLinearGradient(x1,y1,x2,y2);colors.forEach((c,i)=>a.addColorStop(i/(colors.length-1),c));return a;
}
function jet(x,y,w,l,col){
 const fg=metal(x,y,x,y+l,['#ffffff',col,col+'55',col+'00']);
 poly([[x-w,y],[x+w,y],[x+w*.48,y+l*.55],[x,y+l],[x-w*.45,y+l*.55]],fg);
 poly([[x-.5*w,y],[x+.5*w,y],[x,y+l*.62]],'#eeffffc7');
}
function ship(t,col,hero,frame='base',paint=currentFinish()){
 const hull=metal(-12,-40,8,-2,paint.hull);
 const pane=metal(0,-29,0,-7,paint.pane);
 const glow=reduce?1:.91+.10*Math.cos(t*24);
 for(const s of [-1,1]){
  g.save();g.scale(s,1);
  const wing=metal(1,-25,24,4,s>0?[paint.wing[1],paint.wing[2],paint.wing[3],paint.wing[0]]:paint.wing);
  // Each tactical frame has a distinct wing plan before awakening.
  if(frame==='wing'){
   poly([[12,-9],[22,-13],[31,-5],[28,-2],[20,-4],[20,4],[15,5]],'#112b3c',paint.wing[2],.63);
   poly([[14,-8],[22,-12],[29,-5],[23,-7],[18,-4]],wing);
   line(21,-9,26,-6,col,1.22);
   jet(25,-3,1.52,glow*12,col);
  }else if(frame==='lance'){
   poly([[7,-18],[13,-36],[17,-30],[17,3],[8,5]],'#172c47',paint.wing[2],.67);
   poly([[10,-18],[13,-35],[15,-29],[14,-12]],wing);
   poly([[13,-34],[14,-30],[13,-16],[12,-20]],col);
   line(11,-19,13,-27,'#faffff',.76);
   g.scale(.82,1);
  }else if(frame==='reactor'){
   poly([[10,-15],[16,-23],[25,-20],[29,-8],[25,7],[16,8],[10,4]],'#11213b',paint.wing[2],.79);
   poly([[12,-13],[16,-21],[23,-18],[27,-10],[26,-4],[15,-5]],wing);
   jet(21,6,3.5,glow*16,col);
  }


  // Lift engines, notches, hard-facing panels and dark ceramic edging.
  jet(10,5,2.7,glow*17,col);jet(19,6,1.03,glow*8,col);
  poly([[3,-24],[14,-14],[17,-12],[26,1],[25,8],[15,4],[9,9],[4,8]],'#122137','#5c859a',.52);
  poly([[4,-23],[16,-11],[24,1],[24,5],[8,0]],wing,'#a4c9da',.37);
  poly([[6,-19],[17,-7],[19,-3],[14,-4]],'#42637d');
  poly([[18,-5],[24,1],[24,2],[18,0]],'#182635');
  poly([[20,-2],[23,.7],[23,1.5],[20,.2]],'#ff8a68');
  poly([[6,-12],[9,-17],[13,-13],[14,3],[12,7],[7,7]],'#182c3c','#618299',.49);
  poly([[7,-13],[10,-16],[12,-12],[12.8,2],[9.4,3],[7,1]],wing,'#f5ffff',.25);
  poly([[10,-12],[12,-9],[12,1],[10,.4]],'#3a5b77');
  line(7.8,5,12.2,5,col,1.08);
  poly([[15,-7],[18,-10],[21,4],[18,5],[16,1]],'#11253c','#98bccc',.36);
  poly([[17,-8],[18,-10],[19.6,-1],[18,1]],'#dee9f3');
  line(17,-1,19,3,col,.6);
  poly([[4,2],[8,2.4],[7,9],[3,6]],'#213853','#7c9fae',.34);
  if(frame==='reactor'){
   poly([[11,-12],[17,-18],[24,-16],[27,-6],[23,4],[15,6]],'#192947',paint.wing[2],.66);
   poly([[13,-11],[16,-17],[22,-15],[24,-8],[20,2],[16,1]],wing);
   ell(19,-8,5.8,6.6,'#0d1b2f');ell(19,-8,4.58,5.2,col);
   ell(19,-8,3.38,3.8,'#2b1e4a');ell(19,-8,1.65,2.32,'#fff8fc');
   line(17,2,21,1,col,1.01);
  }else if(frame==='lance'){
   line(13,-12,14,2,col,1.25);
   line(16,-4,16,3,'#ffce8c',.57);
  }else if(frame==='wing'){
   poly([[18,-.3],[24,2],[24,3.25],[19,1.55]],col);
  }
  if(paint.id!=='pearl'){
   line(11,-13,13,-10,paint.tone,1.15);
   line(10,-10,12,-7,paint.tone,.79);
  }

  if(hero){
   for(let i=0;i<4;i++)line(8.4,-3+i*1.13,10,-2.42+i*1.13,'#1d354e',.27);
   for(const [a,b] of [[15,-6],[20,.9],[8,-8],[13,1]])ell(a,b,.28,.28,'#10253d');
   line(13,-10,16,-7,'#24425c',.35);
   line(12,4.6,13.2,2.1,'#3b6082',.27);
  }
  g.restore();
 }
 jet(0,7,2.1,glow*11,col);
 if(frame==='lance'){
  poly([[0,-49],[3,-28],[0,-25],[-3,-28]],hull,'#dcfaff',.66);
  line(0,-47,0,-34,col,.83);
 }
 poly([[0,-40],[4,-28],[8,-13],[7,2],[3,8],[-3,8],[-7,2],[-8,-13],[-4,-28]],hull,'#e6ffff',.55);
 poly([[0,-40],[.4,-32],[4,-22],[3,-18],[1,-20]],'#fff');
 poly([[0,-27],[4,-20],[5,-13],[3,-8],[-3,-8],[-5,-13],[-4,-20]],pane,'#152c45',1.15);
 line(-3.2,-19,-4,-13,'#a1fff5',.55);
 poly([[-4,-7],[4,-7],[4,4],[0,7],[-4,4]],'#0c2036','#789db4',.45);
 poly([[0,-5],[3,.1],[0,3],[-3,.1]],col);
 poly([[0,-3],[1.6,.1],[0,1.7],[-1.6,.1]],'#123447');
 line(-2.3,6,2.3,6,col,.65);
 if(hero){
  g.fillStyle='#122434';g.font='bold 2.05px monospace';g.textAlign='center';g.fillText('07',0,-29);
  g.fillStyle='#d1e6ee';g.font='bold 1.45px monospace';g.fillText('NB',0,4.55);
 }
}
function drone(kind,col){
 const armor=metal(-13,-22,13,3,['#ffe3e2','#9d5064','#502844','#2a233c']);
 const shell=kind==='tank'?'#c88d64':kind==='dash'?'#695eaf':'#b6596f';
 for(const s of [-1,1]){
  g.save();g.scale(s,1);
  if(kind==='jammer'){
   poly([[4,-22],[13,-30],[23,-28],[20,-12],[13,-4],[6,-9]],'#262245','#d1bdff',1);
   poly([[13,-26],[21,-26],[18,-15],[12,-11],[9,-16]],'#574685');
   line(12,-23,18,-22,col,1.5);line(10,-19,16,-18,col,1.15);
  }else if(kind==='bulwark'||kind==='tank'){
   poly([[3,-24],[17,-24],[23,-17],[22,-1],[17,5],[7,2]],'#172331','#d8a380',1);
   poly([[8,-22],[16,-22],[20,-16],[19,-5],[13,-3],[7,-9]],shell,'#ffdeb4',.5);
   for(let i=0;i<3;i++)line(12,-15+i*3,18,-15+i*3,'#483440',1.2);
   line(10,0,17,1,col,1.7);
  }else if(kind==='breach'){
   poly([[3,-25],[12,-26],[24,-11],[20,1],[15,-3],[14,-10],[8,-12]],'#581d33','#ffc0be',.85);
   poly([[6,-23],[12,-24],[19,-13],[14,-14],[9,-17]],'#d2737c');
   line(16,-9,20,-5,col,2.1);line(13,-3,16,-1,col,1);
  }else if(kind==='dash'){
   poly([[2,-21],[19,-32],[15,-10],[7,7],[7,-4]],'#35244b','#cfb8ff',.9);
   poly([[4,-17],[17,-27],[12,-13],[8,-7]],shell);
   line(14,-21,10,-12,col,1.4);
  }else{
   poly([[3,-19],[15,-23],[21,-14],[15,-1],[8,-6]],'#39182b','#ffb0a4',.8);
   poly([[5,-17],[15,-20],[19,-14],[12,-12],[8,-9]],armor);
   line(13,-8,17,-14,col,1.7);
  }
  g.restore();
 }
 poly([[0,-27],[11,-18],[9,-5],[0,4],[-9,-5],[-11,-18]],armor,'#ffdbd7',.8);
 poly([[-10,-16],[0,-12],[10,-16],[7,-8],[0,-5],[-7,-8]],'#130f21');
 line(-7,-12,0,-9,col,1.8);line(0,-9,7,-12,col,1.8);
 ell(0,-10,2.4,2.1,'#fff4d5');
}
function guardian(index,phase,t,col){
 const light=phase?'#ffc566':col;
 const armor=metal(-20,-33,10,1,['#f7e5e2','#ba7382','#4e3c5d','#1c233f']);
 for(const s of [-1,1]){
  g.save();g.scale(s,1);
  const flare=phase?5:0;
  if(index===0){
   poly([[5,-32],[21,-36],[36,-22],[35,-7],[27,6],[18,-1],[8,-3]],'#242239','#ffb5ad',.75);
   poly([[8,-23],[20,-34],[33,-22],[23,-15],[11,-12]],armor,'#fce9dd',.65);
   poly([[20,-11],[33,-19],[29,-4],[24,1]],'#602d48');
   poly([[19,-13],[33,-20],[26,-12],[20,-10]],light);
   poly([[19,-2],[28,-3],[25,10+flare],[20,6]],'#48374f','#eeb3a6',.68);
  }else if(index===1){
   poly([[6,-30],[29,-34],[42,-22],[43,-4],[32,5],[12,6]],'#2a1d31','#f3bb95',1);
   poly([[12,-26],[28,-30],[38,-20],[36,-7],[23,-2],[11,-10]],armor,'#ffd8b0',.8);
   for(let i=0;i<4;i++)line(17,-22+4*i,30,-24+4*i,light,1.7);
   poly([[27,-2],[35,-6],[34,9+flare],[27,11]],'#3c2a3a','#ffcca4',.9);
   line(29,6,33,5,'#ffde8c',2.1);
  }else{
   const b=phase?4+Math.sin(t*4)*1.6:2;
   poly([[6,-29],[15,-41-b],[30,-48-b],[26,-24],[12,-8]],'#2d254a','#ceb9ff',.78);
   poly([[11,-27],[27,-43-b],[21,-24],[13,-16]],'#917bd2');
   poly([[14,-16],[39+b,-24],[32,-7],[11,7]],'#48366c','#dbccff',.95);
   line(13,-10,33+b,-20,light,1.8);
   poly([[15,1],[27,-4],[20,12+flare]],'#312345','#ead0ff',.72);
  }
  g.restore();
 }
 poly([[0,-41],[14,-27],[12,-2],[0,13],[-12,-2],[-14,-27]],armor,'#ffede7',.9);
 poly([[0,-32],[10,-17],[7,-6],[0,4],[-7,-6],[-10,-17]],'#170f22','#422735',.9);
 ell(0,-14,7.5,7.5,light);ell(0,-14,5.8,5.8,'#381d35');ell(0,-14,3.65,3.65,'#fff5da');
 line(-3,4,0,7,light,1);line(0,7,3,4,light,1);
}
// Rasterize repeated geometry once per appearance. Keep the player and bosses
// at high resolution; small escorts do not need a full-screen sprite sheet.
function sprite(kind,col){
 const player=kind==='player',ally=kind==='ally',frame=player?run.frame?.id||'base':'';
 const id=kind+':'+col+':'+frame+((player||ally)?':'+profile.paint:'');
 if(pool.has(id))return pool.get(id);
 const factor=player?4:ally?2:2.5;
 const tile=document.createElement('canvas');tile.width=80*factor;tile.height=88*factor;
 renderTo(tile,()=>{
  g.setTransform(factor,0,0,factor,40*factor,53*factor);
  if(player||ally)ship(0,col,false,frame);
  else drone(kind,col);
 });
 if(pool.size>=30)pool.delete(pool.keys().next().value);
 pool.set(id,tile);return tile;
}
function mech(x,y,size,col,kind,flash=false,tilt=0){
 const m=size/38;g.save();g.translate(x,y);
 if(tilt)g.rotate(tilt);g.scale(m,m);
 const isBoss=kind==='boss',isHero=kind==='hero';
 if(!isHero){ell(0,5,isBoss?40:21,isBoss?9:5,'#020612ac');ell(0,4,14,4,col+'4a');}
 if(isHero)ship(menuT,col,true,launchFrame);
 else if(isBoss)guardian(run.locale(),run.boss?.phase,reduce?0:menuT,col);
 else g.drawImage(sprite(kind,col),-40,-53,80,88);
 if(flash)bloom(0,-12,isBoss?22:15,'#ffddbb80');
 g.restore();
}

function hero(t){
 const landscape=W>=540&&H<531,compact=W<700&&!landscape, small=H<580;
 const cx=landscape?W*.77:compact?W*.56:W*.693, cy=landscape?H*.55:compact?Math.max(91,H*.205):H*.45;
 const scale=landscape?Math.min(W*.16,H*.30):compact?Math.min(W*.29,H*.13):Math.min(W*.23,H*.40);
 const bob=reduce?0:Math.sin(t*1.12)*Math.min(6,scale*.04);
 if(compact&&small)return;
 g.save();g.translate(cx,cy+bob);
 const radius=scale*.85;
 bloom(0,0,radius*1.6,'#42cccd2b');
 g.strokeStyle='#afffe255';g.lineWidth=1;
 for(let i=0;i<3;i++){
  g.save();g.rotate((reduce?0:t*.10)*(i%2?1:-1)+i*.85);
  g.beginPath();g.arc(0,0,radius*(1+i*.09),.2,4.85+i*.13);g.stroke();
  if(i===1)for(let n=0;n<44;n++){const a=n*Math.PI/22,r=radius*1.09;line(Math.cos(a)*r,Math.sin(a)*r,Math.cos(a)*(r+4),Math.sin(a)*(r+4),'#e4fff872',n%4?.65:1.65);}
  g.restore();
 }
 g.rotate(.70);
 g.save();g.scale(scale/38,scale/38);for(const s of [-1,1]){bloom(s*10,17,10,'#00caff65');jet(s*10,19,1.28,compact?24:42,profile.paint==='pearl'?'#77effd':currentFinish().tone);}g.restore();
 mech(0,scale*.23,scale,currentFinish().tone,'hero',false,0);
 g.restore();
}
function gatePreview(e){
 // A later gate can appear while an earlier gate still needs a decision.
 // Show only its distant footprint until the first choice is resolved.
 const [cx,y,p]=point(0,e.z),w=half*p;
 g.save();g.globalAlpha=.46;
 for(const s of [-1,1]){
  const c=e.opts[s<0?0:1].c;
  line(cx+s*w*.17,y,cx+s*w*.92,y,c,1.15);
  line(cx+s*w*.92,y,cx+s*w*.92,y-7,c,1.15);
 }
 g.restore();
}

function gate(e){
 const span=Math.min(H/730,W/470,1.15);
 const [cx,y,p]=point(0,e.z),w=half*p*.91;
 const ww=Math.max(w,Math.min(W*.32,90)),hh=e.fork?Math.max(58,Math.min(120*span,ww*.58)):Math.max(42,Math.min(Math.max(56,132*span),ww*.54)),top=y-hh;
 g.save();g.globalAlpha=cap((100-e.z)/18,.4,1);
 for(let j=0;j<2;j++){
  const o=e.opts[j],side=j===0?-1:1,x=cx+side*(ww*.5+Math.max(3,half*p*(run.tactical?.11:.041))),ll=x-ww/2,rr=x+ww/2,k=Math.min(8,ww*.1);
  const locked=e.fork&&!run.canAffordFork(o),selected=run.gateOption(e)===o,a=g.createLinearGradient(0,top,0,y);
  a.addColorStop(0,'#061524ef');a.addColorStop(.6,selected?'#0b1d2eee':'#081524cf');a.addColorStop(1,o.c+(selected?'88':'40'));
  const shape=[[ll,top+k],[ll+k,top],[rr-k,top],[rr,top+k],[rr,y-3],[rr-4,y],[ll+4,y],[ll,y-3]];
  if(selected&&e.z<40&&!reduce)bloom(x,y,ww*.72,o.c+'2d');
  poly(shape,a,o.c,selected?2:1);
  for(const s of [-1,1]){
   const edge=s<0?ll:rr;
   line(edge-s*3,top+k+1,edge-s*3,y-4,o.c+'85',1);
   if(selected)poly([[edge-s*7,y-hh*.58],[edge-s*11,y-hh*.5],[edge-s*7,y-hh*.42]],o.c);
  }
  const n=cap(ww*.12,12,18),label=cap(hh*(e.fork?.32:.42),15,42);
  g.textAlign='center';g.textBaseline='middle';g.font='800 '+n+'px system-ui';g.fillStyle=o.c;g.fillText(o.name,x,top+hh*.25,ww-12);
  g.font='900 '+(o.energyCost&&!e.fork?label*.86:label)+'px system-ui';g.fillStyle='#f7feff';g.fillText(locked?(run.hp<=18?'机体不足':'电量不足'):o.label,x,top+hh*(e.fork?.54:o.energyCost?.57:.67),ww-18);
  if(e.fork){
   const cost=o.fork==='risk'?'电量 −28%':o.sheltered?'不触发反扑':'电量 +28%';
   g.font='800 '+cap(ww*.1,11,14)+'px system-ui';g.fillStyle=o.fork==='risk'?'#ffe2cc':'#d7f4ff';
   g.fillText(locked?'改走补给':ww<155?cost:o.detail,x,top+hh*.81,ww-10);
  }else if(o.energyCost){g.font='750 '+cap(ww*.094,9,12)+'px system-ui';g.fillStyle='#ffd3df';g.fillText('电量 −30%',x,top+hh*.85);}
  if(selected){
   g.fillStyle=o.c;g.fillRect(x-ww*.22,y-2,ww*.44,3);
   if(e.z>8)poly([[x-5,y+5],[x+5,y+5],[x,y+10]],o.c);
  }
 }
 if(run.tactical&&e.z<32){
  const [a,b]=[point(-.11,e.z),point(.11,e.z)],free=!run.gateOption(e);
  line(a[0],a[1]+3,b[0],b[1]+3,free?'#e9fffb':'#d2e8e87b',free?3:1);
  if(free){g.font='700 11px system-ui';g.textAlign='center';g.fillStyle='#d2e8e8';g.fillText('跳过',cx,y+13);}
 }
 g.restore();
}
function gateReceipt(e){
 // Short projected transfer from the gate into the hull. Use elapsed
 // simulation time so pausing never consumes the player's feedback.
 const toneColor=e.c||'#93ffe2';
 pickup={color:toneColor,at:run.sim,side:Math.sign(run.x)};
}
function pickupPaint(x,y,size){
 const age=run.sim-pickup.at;
 if(age>=.56)return;
 const a=cap(1-age/.56,0,1),k=reduce?.65:cap(age/.42,0,1),col=pickup.color;
 const r=size*(.92-.39*k),fy=y-size*(.24+.08*k);
 g.save();g.globalAlpha=a*(reduce?.66:.95);
 g.strokeStyle=col;g.lineWidth=2;
 g.beginPath();g.ellipse(x,fy,r,r*.29,0,-Math.PI*1.18,Math.PI*.20);g.stroke();
 const sx=x+pickup.side*r*.82,len=reduce?r*.23:r*(.29+.26*k);
 for(const s of [-1,1]){
  const p=x+r*s,q=fy+(s===pickup.side?-2:2);
  line(p,q-2,p-s*len,q-2,col,2);
  line(p,q+4,p-s*len*.65,q+4,col+'a5',1.25);
 }
 ell(sx,fy,2.1,2.1,'#edfff3');
 g.restore();
}
function steerMarker(x,y,size){
 // Destination bracket only while travelling between positions. It is a
 // spatial acknowledgement of an accepted tap, not an extra aim assist.
 const dx=run.target-run.x;
 if(Math.abs(dx)<.11)return;
 const [q,v]=point(run.target,0),w=cap(size*.19,9,17)*(reduce?1:.8+.20*cap(Math.abs(dx)*3,0,1));
 const color=run.boss&&run.objs.some(o=>o.type==='blast'&&o.hp>0&&Math.abs(o.x-run.target)<o.width)?
  '#ffd1c8':'#bbfff2';
 for(const s of [-1,1]){
  const yy=v-6,p=q+s*w;
  line(p,yy-3,p,yy+6,'#06152a',4);
  line(p,yy+6,q+s*w*.25,yy+6,'#06152a',4);
  line(p,yy-3,p,yy+6,color,1.55);
  line(p,yy+6,q+s*w*.25,yy+6,color,1.55);
 }
 if(!reduce)line(x,y+6,q,v+6,color+'6b',1);
}
const relayColors={sweep:'#9bffe7',pull:'#ffcf85'};
const relayNames={sweep:'横扫',pull:'聚束'};
const relayDir=d=>d<0?'左侧':'右侧';
const relayChoice=r=>r.round===2?'左聚束 / 右横扫':'左横扫 / 右聚束';
function activeRelay(){
 const r=run?.relay;
 return r?.phase==='choose'||r?.phase==='cross'?r:null;
}
function activeFollow(){
 const r=run?.relay;
 return r?.phase==='burst'&&r.follow?.left>0&&r.follow.hits<r.follow.need?r.follow:null;
}
function relayDeck(r){
 if(r?.phase!=='cross')return;
 const side=r.targetSide,c=r.tone||relayColors[r.kind],inner=cap(r.crossX??.39,.12,.92)*side,outer=1.025*side;
 const from=point(inner,30),far=point(outer,30),end=point(outer,0),near=point(inner,0);
 const x=r.landingX??(inner+outer)*.5,remaining=cap(r.left/r.max,0,1);
 g.save();
 poly([from,far,end,near],c+'20',c+'6e',1.3);
 for(let z=6;z<23;z+=7){
  const [a,b,p]=point(x,z),w=Math.max(6,half*p*.09),s=side;
  poly([[a+w*s,b],[a-w*s,b-5],[a-w*.65*s,b],[a-w*s,b+5]],c+'bc','#09232b',.8);
 }
 const [qx,qy,p]=point(x,3),span=Math.max(21,half*.155*p);
 line(qx-span,qy+3,qx+span,qy+3,'#0c1928',7);
 line(qx-span,qy+3,qx-span+span*2*remaining,qy+3,c,3);
 if(r.landNeed>0&&r.land>0){
  const k=cap(r.land/r.landNeed,0,1);
  line(qx-span,qy+8,qx+span,qy+8,'#253046',3);
  line(qx-span,qy+8,qx-span+span*2*k,qy+8,'#edfff4',2);
 }
 const size=cap(Math.min(W*.04,H*.04),12,16),title=relayDir(side)+' '+(Math.ceil(r.left*10)/10).toFixed(1)+'s';
 g.fillStyle='#092132ee';g.fillRect(qx-size*2.48,qy-22,size*4.96,18);
 g.textAlign='center';g.textBaseline='middle';g.font='800 '+size+'px system-ui';g.fillStyle=c;
 g.fillText(title,qx,qy-13);
 g.restore();
}
function relayNode(e,t){
 const [x,y,p]=point(e.x,e.z,13),kind=e.mode,col=e.tone||relayColors[kind],size=cap(Math.min(half*.25,H*.092)*p,14,34);
 const r=run.relay,aligned=run.x*e.side>=(e.receiver?(r?.crossX??.46):.40),score=cap(e.hp/e.max,0,1);
 const reading=!e.receiver&&r?.readLeft>0;
 const active=run.relay?.aimSide===e.side&&run.relay.aimNeed>0;
 const loaded=active?cap(run.relay.aim/run.relay.aimNeed,0,1):0;
 const yoff=reduce?0:Math.sin(t*2+e.side)*1.6;
 g.save();g.translate(x,y+yoff);
 const radius=size*(aligned?1.13:1),beam=col+(aligned?'78':'4a');
 bloom(0,-size*.17,radius*1.85,beam);
 const path=[[-radius,-radius*.25],[-radius*.61,-radius*.86],[radius*.61,-radius*.86],[radius,-radius*.25],
  [radius*.67,radius*.40],[0,radius*.79],[-radius*.67,radius*.40]];
 poly(path,'#0a1527',col,aligned?2:1.15);
 poly(path.map(([a,b])=>[a*.77,b*.76]),'#231f3a',col+'a6',.85);
 if(e.receiver){
  for(const s of [-1,1]){
   const a=radius*.50*s,b=radius*.25*s,i=radius*.29;
   line(a,-i,b,-i,col,2);line(a,-i,a,i,col,2);line(a,i,b,i,col,2);
  }
  ell(0,0,radius*.13,radius*.13,col);
 }else if(kind==='sweep'){
  // Two bowed lips read differently from the inward marks on 聚束.
  for(const s of [-1,1]){
   g.strokeStyle=col;
   g.lineWidth=2;
   g.beginPath();g.ellipse(0,s*radius*.53,radius*.58,radius*.46,0,s<0?.54:3.73,s<0?2.6:5.72);g.stroke();
  }
  ell(0,0,radius*.112,radius*.112,'#ebffff');
 }else{
  for(const s of [-1,1]){
   const a=radius*.51*s,b=radius*.15*s;
   line(a,-radius*.25,b,0,col,2);
   line(b,0,a,radius*.25,col,2);
  }
  poly([[0,-radius*.26],[radius*.13,0],[0,radius*.22],[-radius*.13,0]],'#fff5de',col,1);
 }
 if(e.flash>0)ell(0,0,radius*.16,radius*.17,'#ffffff');
 const label=e.receiver?'换边落点':reading?'预备':relayNames[kind],width=Math.min(Math.max(radius*2.12,52),89),ly=radius*.74;
 g.fillStyle='#091622f5';g.fillRect(-width/2,ly,width,21);
 g.fillStyle=col+'2d';g.fillRect(-width/2+4,ly+17,width-8,2);
 g.fillStyle=col;g.fillRect(-width/2+4,ly+17,(width-8)*score,2);
 if(loaded>0){g.fillStyle='#faffd6';g.fillRect(-width/2+4,ly+21,(width-8)*loaded,1.6);}
 g.font='800 '+cap(radius*.60,11,14)+'px system-ui';g.textAlign='center';g.textBaseline='middle';
 g.fillText(label,0,ly+9,width-6);
 g.restore();
}
function relayMark(o,x,y,scale){
 const f=activeFollow();
 if(!f||o.relayMark!==run.relay.id)return;
 const s=cap(scale*.50,11,29),base=y-scale*.35,col=relayColors.pull;
 g.save();
 for(const dx of [-1,1])for(const dy of [-1,1]){
  const a=x+dx*s,b=base+dy*s*.7;
  line(a,b,a-dx*s*.42,b,'#10182c',4.7);
  line(a,b,a,b-dy*s*.36,'#10182c',4.7);
  line(a,b,a-dx*s*.42,b,col,1.7);
  line(a,b,a,b-dy*s*.36,col,1.7);
 }
 g.restore();
}
function relayReleasePaint(){
 if(!relayFx)return;
 const e=relayFx,age=run.sim-e.at,a=cap(1-age/.56,0,1);
 if(!a){relayFx=null;return;}
 const c=e.tone||relayColors[e.kind],side=e.targetSide;
 g.save();g.globalAlpha=a*(reduce?.62:1);
 if(e.kind==='sweep'){
  const depth=reduce?20:cap(age/.35,0,1)*44+3;
  const y=point(0,depth)[1],w=half*point(0,depth)[2],h=cap(w*.26,9,32);
  g.strokeStyle=c+'80';g.lineWidth=reduce?7:14;
  g.beginPath();g.ellipse(mid,y,w,h,0,-Math.PI*.89,-Math.PI*.11);g.stroke();
  g.strokeStyle=c;g.lineWidth=2.25;
  g.beginPath();g.ellipse(mid,y,w,h,0,-Math.PI*.89,-Math.PI*.11);g.stroke();
 }else{
  const aim=Number.isFinite(e.x)?e.x:side*.59,at=point(aim,42,7);
  for(const s of [-1,1]){
   const p=point(cap(aim+s*.38,-.97,.97),3,13);
   line(p[0],p[1],at[0],at[1],c+'66',reduce?5:12);
   line(p[0],p[1],at[0],at[1],c,1.9);
  }
 }
 for(const hit of e.hits.slice(0,10)){
  const [x,y,p]=point(hit.x,Math.max(0,hit.z),14),s=cap(p*21,6,22)*(reduce?1:.58+age);
  poly([[x-s,y],[x,y-s*.5],[x+s,y],[x,y+s*.5]],null,c,1.45);
 }
 g.restore();
}
// These are suggestions, never a second collision model. Test the same lane
// coordinates used by the touch buttons against every live red interval.
function railCue(){
 const m=run.boss?.mirror;
 if(!m||m.protocol!=='split'||m.locked||!m.railBeat)return null;
 const bands=run.objs.filter(o=>o.type==='blast'&&o.hp>0&&o.source===run.boss.uid);
 if(!bands.length||!bands.some(o=>o.kind?.startsWith('rail-')))return null;
 const first=m.railBeat===1;
 const lanes=(first?[0]:[-.56,.56]).filter(q=>!bands.some(o=>Math.abs(q-o.x)<o.width));
 if(!lanes.length)return null;
 const tip=first?'先居中':lanes.length>1?'换到任一侧':'转到'+(lanes[0]>0?'右':'左')+'翼';
 return {lanes,tip,first};
}
function railMarkers(){
 const cue=railCue();if(!cue)return;
 g.save();
 for(const q of cue.lanes){
  const [x,y,p]=point(q,6),w=cap(half*.115*p,13,28);
  const col='#a1ffe7';
  for(let j=0;j<2;j++){
   const v=y-4-j*8;
   poly([[x-w,v+5],[x,v-4],[x+w,v+5],[x+w*.51,v+4],[x,v],[x-w*.51,v+4]],col,'#163043',1.4);
  }
 }
 g.restore();
}

function danger(e,t){
 const l=Math.max(-1.04,e.x-e.width),r=Math.min(1.04,e.x+e.width);
 const blink=reduce?0:Math.cos(t*6)*.022;
 const y0=e.armed>0?21:e.z;
 const v=[point(l,y0),point(r,y0),point(r,-2),point(l,-2)];
 poly(v,'rgba(255,44,80,'+((e.armed>0?.225:.19)+blink)+')','#ff8391',1.6);
 if(e.armed>0){
  const a=v[0],b=v[1],k=cap(1-e.armed/e.windup,0,1);
  line(a[0],a[1],b[0],b[1],'#640f2d',5);
  line(a[0],a[1],a[0]+(b[0]-a[0])*k,b[1],'#ffc2bc',3.3);
  for(let k=2;k<19;k+=4){
   const a=point(l,k),b=point(r,k),c=point((l+r)*.5,k-.91);line(a[0],a[1],c[0],c[1],'#ffacb789',1);line(b[0],b[1],c[0],c[1],'#ffacb789',1);
  }
 }else{
  const a=point(l,e.z),b=point(r,e.z);
  line(a[0],a[1],b[0],b[1],'#ff4f7b6b',11);line(a[0],a[1],b[0],b[1],'#ff859e',5);line(a[0],a[1],b[0],b[1],'#ffefc5',2);
 }
}
const threatColor={breach:'#ff849b',bulwark:'#ffbf83',jammer:'#d0b1ff'};
function threatTag(e,x,y,s,t){
 const col=threatColor[e.type],top=y-s*(e.type==='bulwark'?1.32:1.44),r=cap(s*.16,4,8);
 if(e.link?.hp>0&&!e.link.resolved){
  const [a,b]=point(e.link.x,e.link.z,15);
  g.save();g.setLineDash([3,4]);line(a,b,x,y-s*.47,'#dcbbffa1',e.guardFlash>0?2.3:1);g.restore();
  g.strokeStyle=e.guardFlash>0?'#f4ddff':'#af81eb';g.lineWidth=e.guardFlash>0?2:1;g.beginPath();g.ellipse(x,y-s*.44,s*.72,s*.61,0,0,6.29);g.stroke();
 }
 if(e.armor>0){g.strokeStyle='#ffce90ad';g.lineWidth=1.25;g.beginPath();g.ellipse(x,y-s*.34,s*.75,s*.60,0,0,6.29);g.stroke();}
 const m=r*1.1;
 poly([[x,top-m],[x+m,top],[x,top+m],[x-m,top]],'#161225',col,1.2);
 if(e.type==='breach'){line(x,top-r*.43,x,top+r*.06,col,1.4);ell(x,top+r*.38,.85,.85,col);}
 if(e.type==='jammer'){ell(x,top,r*.42,r*.42,col);ell(x,top,r*.23,r*.23,'#29203e');}
 if(e.type==='bulwark'){line(x-r*.40,top,x+r*.40,top,col,1.5);line(x,top-r*.40,x,top+r*.40,col,1.5);}
 const width=Math.max(19,s*.76);
 g.fillStyle='#111629';g.fillRect(x-width/2,top+m+2,width,4);
 g.fillStyle=col;g.fillRect(x-width/2,top+m+2,width*cap(e.hp/e.max,0,1),2);
 if(e.armor>0){g.fillStyle='#ffefce';g.fillRect(x-width/2,top+m+5,width*e.armor/e.armorMax,2);}
 if(e.z<14&&(!reduce||Math.sin(t*10)>-.4))bloom(x,top,1.9*r,col+'5b');
}
function finisherPaint(nearGate){
 if(gold>0){
  const [x,y]=point(run.x,0);
  const a=reduce?gold*.09:gold*.24;bloom(x,y,Math.min(W*.52,H*.43),'rgba(255,157,56,'+a+')');
  if(!reduce){
   const radius=(1.01-gold)*Math.min(W,H)*.51+22;
   g.strokeStyle='rgba(255,211,132,'+gold*.55+')';g.lineWidth=2;g.beginPath();g.ellipse(x,y,radius,radius*.26,0,0,Math.PI*2);g.stroke();
  }
 }
 for(const f of goldFX){
  const a=point(f.a.x,f.a.z,17),b=point(f.b.x,f.b.z,17);
  const dx=b[0]-a[0],dy=b[1]-a[1],amp=reduce?0:Math.min(15,Math.hypot(dx,dy)*.10),pts=[a];
  for(let i=1;i<7;i++){
   const w=i/7,k=Math.sin((i+f.shot)*29.41)*amp;
   pts.push([a[0]+dx*w+k,a[1]+dy*w+k*.37]);
  }
  pts.push(b);g.globalAlpha=cap(f.life/.36,0,1);
  for(let i=1;i<pts.length;i++){
   const v=pts[i-1],z=pts[i];
   line(v[0],v[1],z[0],z[1],'#fbb04746',f.boss?19:12);line(v[0],v[1],z[0],z[1],'#ffd385',4.4);line(v[0],v[1],z[0],z[1],'#fff8dc',1.45);
  }
  bloom(b[0],b[1],f.boss?44:27,'#ffc76490');
  const r=(1-f.life/.40)*(f.boss?46:22)+9;
  poly([[b[0]-r,b[1]],[b[0],b[1]-r*.6],[b[0]+r,b[1]],[b[0],b[1]+r*.6]],null,'#ffdf9c',1.65);
  g.globalAlpha=1;
 }
 if(streakText){
  const alpha=cap(streakText.life*2.65,0,1);
  g.globalAlpha=alpha;g.textAlign='center';g.textBaseline='middle';
  // Keep gate prices, seal timers and openings visible during a chain.
  if(run.boss||nearGate){
   const lane=nearGate&&point(0,nearGate.z)[1]>H*.57?.32:.635;
   const y=H*lane,size=cap(Math.min(W*.033,H*.035),12,22);
   g.font='800 '+size+'px system-ui';g.fillStyle='#ffe29a';
   const caption=streakText.label+'　'+streakText.sub;
   g.lineWidth=4;g.strokeStyle='#0b1126';
   g.strokeText(caption,mid,y,W*.84);g.fillText(caption,mid,y,W*.84);
   g.globalAlpha=1;
   return;
  }
  const y=H*.46;
  g.font='900 '+cap(Math.min(W*.044,H*.05),17,39)+'px system-ui';g.fillStyle='#ffdf8e';g.shadowColor='#24190b';g.shadowBlur=16;g.fillText(streakText.label,mid,y,W*.86);
  g.font='800 '+cap(Math.min(W*.023,H*.026),11,20)+'px system-ui';g.fillStyle='#fff3d3';g.fillText(streakText.sub,mid,y+cap(Math.min(W*.045,H*.051),18,38),W*.89);g.shadowBlur=0;g.globalAlpha=1;
 }
}
function wakeArmor(x,y,size,t){
 const w=run.wake;if(!w&&morph<.02)return;
 const c=w?.c||'#ffe3a0',frame=run.frame.id,vis=cap(morph,0,1),deploy=(reduce?1:vis);
 const shape=frame==='lance'?[[7,-17],[16,-35],[24,-33],[19,-5],[12,8],[8,5]]:
  frame==='reactor'?[[8,-18],[23,-22],[29,-11],[28,5],[19,11],[10,3]]:
  [[8,-15],[26,-23],[36,-8],[24,11],[15,13],[8,5]];
 g.save();g.translate(x,y);g.scale(size/42,size/42);g.globalAlpha=vis;
 const fringe=metal(0,-16,0,24,[c,'#6b6987','#11152d']);
 const lightPhase=reduce?1:.86+.14*Math.sin(t*19);
 bloom(0,-5,42,c+'54');
 for(const s of [-1,1]){
  g.save();g.scale(s,1);g.translate((1-deploy)*-8,0);g.rotate((1-deploy)*-.48);
  poly(shape,fringe,c,1.07);
  const tip=shape[2],tail=shape[3];
  poly([[8,-11],tip,[tail[0]-3,tail[1]-2],[14,6]],'#211d35',c+'a0',.72);
  line(tip[0]-3,tip[1]+1,tail[0]-1,tail[1]-2,'#fff5cf',1.15);
  line(11,-10,16,-7,c,1);line(13,-6,18,-3,c,.9);
  jet(14,7,2.3,(21+7*lightPhase),c);
  if(frame==='reactor'){
   const v=reduce?0:Math.sin(t*6)*2, pts=[[24,-11+v],[28,-6+v],[24,-1+v],[20,-6+v]];
   poly(pts,'#fff4e5',c,1.1);bloom(24,-6+v,8,c+'ca');
  }
  g.restore();
 }
 if(w){
  const remain=cap(w.left/w.full,0,1);
  g.strokeStyle=c;g.lineWidth=1.4;g.beginPath();g.ellipse(0,7,31,7,0,Math.PI*.1,Math.PI*(.1+1.8*remain));g.stroke();
 }
 g.restore();
}
// The mirror encounter is a different silhouette, not a palette swap. A dark
// iris means sealed, an open amber iris means vulnerable. Seals render last.
function mirrorCore(e,x,y,size,t){
 const m=e.mirror,scale=size/38,lit=e.open>0&&!m.locked,glint=e.flash>0;
 const tint=m.locked?'#c4abff':lit?'#ffdc93':m.branch==='bold'?'#ffa6c1':'#9deaff';
 g.save();g.translate(x,y-size*.35);g.scale(scale,scale);
 const wide=m.locked?1:m.act==='final'?1.14:.94;
 const alpha=reduce?0:t;
 const radial=metal(-14,-26,19,19,['#fff9ff','#999be8','#3d426e','#141933','#a4caff']);
 const front=metal(-12,-15,14,12,['#f1efff','#9998cf','#34375f','#172346','#879dd0']);
 bloom(0,-3,41,tint+'58');
 for(let j=0;j<2;j++){
  const r=24+j*4;
  g.lineWidth=j?.36:.69;g.strokeStyle=tint+(j?'95':'cf');
  for(let i=0;i<6;i++){
   const angle=(i+j*.5)*Math.PI/3+alpha*(j?-.32:.54);
   g.beginPath();g.arc(0,0,r,angle,angle+.69);g.stroke();
   const a=Math.cos(angle)*r,b=Math.sin(angle)*r;
   ell(a,b,.74,.74,'#ffe9ff');
  }
 }
 for(const s of [-1,1]){
  g.save();g.scale(s,1);
  g.translate((wide-1)*16,0);
  poly([[6,-11],[21,-28],[34,-19],[32,-8],[21,13],[10,12]],'#11142d',tint,.82);
  poly([[8,-11],[21,-28],[26,-15],[21,-5],[12,4]],radial,'#ebefff',.55);
  poly([[21,-28],[34,-19],[26,-15]],'#55629c');
  poly([[29,-14],[32,-8],[21,13],[23,-3]],front,'#c6d8ff',.45);
  poly([[10,12],[21,13],[23,-3],[16,1]],'#3e4272');
  line(14,-8,21,-17,'#d0edff',.6);line(16,8,19,5,tint,1.58);
  const lift=reduce?0:Math.sin(t*2+s*.7)*1.8;
  g.translate(0,lift);
  poly([[36,-19],[40,-9],[33,6],[32,-6]],radial,tint,.57);
  poly([[29,8],[32,15],[15,22],[20,16]],front,tint,.45);
  line(36,-14,34,-2,tint,1.22);
  g.restore();
 }
 poly([[0,-24],[14,-7],[12,9],[0,23],[-12,9],[-14,-7]],radial,'#edefff',.85);
 poly([[0,-17],[11,0],[0,17],[-11,0]],'#090d27',tint,1);
 if(m.locked){
  const c=e.guardFlash>0?'#ffefcb':'#d5c7ff';
  for(const s of [-1,1])line(-5,-5*s,5,5*s,c,2.35);
 }else{
  const r=lit?9:6;
  bloom(0,0,r*2.2,tint+'ab');ell(0,0,r,r,tint);ell(0,0,r*.79,r*.79,'#261943');
  ell(0,0,r*.52,r*.52,'#fffde2');
  if(lit){line(-17,0,17,0,'#fff4bd',.92);line(0,-9,0,9,'#fff4bd',.47);}
 }
 if(glint)bloom(0,0,15,'#ffe6adbc');
 g.restore();
}
function mirrorTarget(o,t){
 const boss=run.boss,m=boss?.mirror;if(!m||o.hp<=0)return;
 const [x,y,p]=point(o.x,o.z),urgent=m.breakTime>0,choice=o.sealRole==='choice';
 const side=o.side,aim=Math.abs(run.x-o.x)<.19,c=urgent?'#ffdc92':o.tone;
 const r=cap(Math.min(half*p*.26,H*.054),12,36),cy=y-r*.40;
 const w=cap(half*p*.89,57,96),barY=cy+r*1.32;
 g.save();
 bloom(x,cy,r*1.9,c+(urgent?'83':'51'));
 g.save();g.translate(x,cy);
 if(aim||urgent){
  const a=reduce?0:t*.84;
  g.lineWidth=2;g.strokeStyle=c;
  for(let k=0;k<4;k++){
   const q=a+k*Math.PI*.5;g.beginPath();g.arc(0,0,r*1.23,q,q+1.04);g.stroke();
  }
 }
 const f=metal(-r,-r,r,r,['#fdffff',c,'#575787','#1c2348',c]);
 poly([[0,-r*1.17],[r*.86,0],[0,r*1.12],[-r*.86,0]],'#0b1024',c,2.2);
 poly([[0,-r*.95],[r*.69,0],[0,r*.89],[-r*.69,0]],f,'#edf6ff',.8);
 poly([[0,-r*.95],[r*.69,0],[0,r*.89]],'#0d1d4199');
 if(choice){
  const n=side<0?1:2;
  for(let i=0;i<n;i++){
   const a=(i-.5*(n-1))*r*.29;
   line(a,-r*.25,a,r*.25,'#ffffff',Math.max(2,r*.135));
  }
 }else{
  line(-r*.27,0,r*.27,0,'#ffffff',2);line(0,-r*.27,0,r*.27,'#ffffff',2);
 }
 if(o.flash>0)bloom(0,0,r,'#f7fabfb3');
 g.restore();
 // A fixed opaque nameplate keeps the HP bar legible through foreground effects.
 const title=choice?(side<0?'短窗 · 折镜':'长窗 · 觉醒'):urgent?'换边 '+(Math.ceil(m.breakTime*10)/10).toFixed(1)+'s':o.name;
 g.fillStyle='#080e21ee';g.fillRect(x-w/2-3,barY-1,w+6,23);
 g.fillStyle='#363855';g.fillRect(x-w/2,barY+1,w,4);
 g.fillStyle=c;g.fillRect(x-w/2,barY+1,w*cap(o.hp/o.max,0,1),4);
 g.textAlign='center';g.textBaseline='middle';g.fillStyle='#f7f9ff';
 g.font='800 '+cap(w*.14,10,12)+'px system-ui';g.fillText(title,x,barY+13.6,w);
 if(urgent){g.fillStyle=c;g.fillRect(x-w/2,barY+21,w*cap(m.breakTime/m.breakMax,0,1),2);}
 g.restore();
}
function mirrorTether(o){
 const b=run.boss;if(!b?.mirror?.locked)return;
 const [x,y]=point(o.x,o.z,9),[a,h]=point(b.x,b.z,19);
 g.save();g.setLineDash([6,5]);
 line(x,y,a,h,'#0a0e24ac',4.8);line(x,y,a,h,o.tone,1.55);
 g.restore();
}

// Layered localized impact: a short iris, one annular shock and angular hull
// splinters. Caps apply to the whole burst, even on a full-field discharge.
function impact(e,c,kind='hit'){
 const boss=e.type==='boss',kill=kind==='kill',heavy=kill||kind==='break';
 const [x,y,k]=point(e.x,e.z,boss?44:15);
 const size=(boss?Math.min(half*.38,129):Math.min(half*.19,46))*k;
 const span=cap(size*(kill?1.72:heavy?1.04:.48),6,132);
 const max=heavy?(boss?.64:.32):.135;
 if(rings.length>=30)rings.shift();
 rings.push({x,y,c,max,life:max,span,heavy,boss});
 if(!heavy||reduce)return;
 const count=boss?20:kind==='break'?9:e.objective?7:4;
 for(let i=0;i<count&&debris.length<70;i++){
  const a=(i+Math.random())*6.283/count,v=sc(25,boss?278:112),r=sc(.18,boss?.64:.41);
  debris.push({x,y,a,c,vx:Math.cos(a)*v,vy:Math.sin(a)*v-25,w:sc(3,boss?15:7),max:r,life:r,spin:sc(-9,9)});
 }
}
function aftermath(){
 g.save();
 for(const p of rings){
  const k=p.life/p.max,r=p.span*(reduce?.72:1.07-k*k);
  g.globalAlpha=k*(reduce?.6:1);
  if(p.heavy)bloom(p.x,p.y,r*1.68,p.c+'75');
  if(k>.46){
   const h=p.heavy?r*.84:r*.54;
   poly([[p.x-h*1.5,p.y],[p.x-h*.16,p.y-h*.16],[p.x,p.y-h],[p.x+h*.16,p.y-h*.16],
    [p.x+h*1.5,p.y],[p.x+h*.13,p.y+h*.13],[p.x,p.y+h],[p.x-h*.13,p.y+h*.13]],'#fff4d9');
  }
  g.strokeStyle=p.c;g.lineWidth=p.boss?3:1.3;
  g.beginPath();g.ellipse(p.x,p.y,r,r*.83,0,0,Math.PI*2);g.stroke();
  if(p.boss&&p.heavy){g.lineWidth=1;g.beginPath();g.ellipse(p.x,p.y,r*1.75,r*.47,0,0,Math.PI*2);g.stroke();}
 }
 for(const p of debris){
  g.save();g.translate(p.x,p.y);g.rotate(p.a);g.globalAlpha=cap(p.life/p.max*1.58,0,1);
  poly([[-p.w*.52,p.w*.33],[p.w*1.18,0],[-p.w*.33,-p.w*.52]],'#59374c',p.c,.91);
  line(-p.w*.33,-p.w*.52,p.w*1.18,0,'#fff3d0',.85);g.restore();
 }
 g.restore();
}
function flareEdges(){
 if(hitFlash<=0||state==='menu')return;
 const col='rgba(255,61,92,'+hitFlash*(reduce?.27:.55)+')';
 const shade=g.createLinearGradient(0,0,W,0);shade.addColorStop(0,col);shade.addColorStop(.16,'#ff385100');
 shade.addColorStop(.84,'#ff385100');shade.addColorStop(1,col);
 g.fillStyle=shade;g.fillRect(0,0,W,H);
}
function overdrive(x,y){
 const amount=1-shock;
 const end=point(0,79),cx=x+(end[0]-x)*amount,cy=y+(end[1]-y)*amount;
 g.save();g.globalAlpha=shock;
 if(!reduce){
  for(let j=0;j<3;j++){
   const w=Math.min(half*1.34,H*.68)*cap(amount*2-j*.19,0,1)+9;
   g.lineWidth=shock*(j===0?4:1);g.strokeStyle=j?'#b5fff4a9':'#93ffee';
   g.beginPath();g.ellipse(cx,cy+j*8,w,w*.27,0,0,6.3);g.stroke();
  }
  bloom(cx,cy,Math.min(half,H*.68)*.48,'#8affec42');
 }else bloom(x,y,39,'#a2ffe989');
 g.restore();
}

function targeting(x,y,size,all){
 // This dot is on the actual hit lane, not the animated wing tip.
 if(!run.boss)return;
 const risk=all.some(o=>o.type==='blast'&&o.hp>0&&Math.abs(o.x-run.x)<o.width);
 const c=risk?'#ff93a0':'#bbfff1';
 g.save();
 if(risk){
  const w=cap(size*.22,9,17),h=cap(size*.25,12,20);
  for(const s of [-1,1]){
   const a=x+s*w*1.6;
   line(a+s*5,y+6-h*.6,a,y+6,'#ffcfbb',2.2);
   line(a,y+6,a+s*5,y+6+h*.6,'#ffcfbb',2.2);
  }
 }
 ell(x,y+6,risk?8:5.4,risk?8:5.4,'#071522');
 ell(x,y+6,risk?6.3:3.5,risk?6.3:3.5,c);
 if(risk){line(x,y+2.5,x,y+6.7,'#120f28',1.85);ell(x,y+9,1,1,'#120f28');}
 g.restore();
}
let windowBoss=null,lastWindow=0,windowSpan=0;
function openWindow(e,scale){
 // Each type of opening has its own duration. Track what actually started
 // rather than treating a short, freshly opened window as already half gone.
 if(windowBoss!==e||e.open>lastWindow){windowSpan=e.open;windowBoss=e;}
 lastWindow=e.open;
 if(e.open<=0||e.shield>0||e.mirror?.locked)return;
 const [x,y]=point(e.x,e.z),cy=y-scale*.36;
 g.save();
 const r=scale*.234;
 const q=cap(e.open/(windowSpan||e.open),0,1);
 g.strokeStyle='#15182fed';g.lineWidth=5;
 g.beginPath();g.arc(x,cy,r,0,Math.PI*2);g.stroke();
 g.strokeStyle='#ffe6a0';g.lineWidth=2.65;
 g.beginPath();g.arc(x,cy,r,-Math.PI/2,2*Math.PI*q-Math.PI/2);g.stroke();
 for(const s of [-1,1]){
  line(x+r*s*1.45,cy,x+r*s*1.9,cy,'#ffefa8',2);
  line(x,cy+r*s*1.45,x,cy+r*s*1.9,'#ffefa8',2);
 }
 g.restore();
}

function draw(t){
 if(!W||!H)return;
 if(reduce)t=0;
 const stage=state==='menu'?0:run.locale(),d=state==='menu'?t*3:run.d,accent=zones[stage].tone;
 g.save();plate(stage);weather(stage,t);
 if(shake>0&&!reduce)g.translate(sc(-1,1)*Math.min(3,shake),sc(-1,1)*Math.min(1.9,shake*.49));
 if(state==='menu'){
  hero(t);
 }else{
  deckMotion(stage,reduce?0:d);
  const relay=activeRelay();
  relayDeck(relay);
  if(shock>0)overdrive(...point(run.x,0));
  const all=[...run.objs].sort((a,b)=>b.z-a.z);
  const objSize=cap(Math.min(H/11,W*.123),33,72);
  let nearGate;
  for(let i=all.length-1;i>=0;i--){
   if(all[i].type==='gate'&&!all[i].done){nearGate=all[i];break;}
  }
  for(const e of all)if(e.type==='blast'&&e.hp>0)danger(e,t);
  if(run.boss?.mirror?.protocol==='split')railMarkers();
  for(const e of all)if(e.type==='mirrorSeal'&&e.hp>0)mirrorTether(e);
  for(const e of all){if(e.z>126||e.type==='blast'||e.type==='mirrorSeal'||e.hp<=0)continue;if(e.type==='gate'){
    if(e===nearGate&&(!relay||e.z<16))gate(e);else gatePreview(e);continue;
   }
   if(e.type==='relayNode'){relayNode(e,t);continue;}
   const p=point(e.x,e.z),[x,y,s]=p;

   let col=threatColor[e.type]||(e.type==='boss'?'#ff998b':e.type==='tank'?'#ffc17f':e.type==='dash'?'#cfacff':'#ff879e'),scale=s*objSize*(e.type==='boss'?(W<580?2.07:2.93):e.type==='tank'||e.type==='bulwark'?1.1:e.objective?1.02:.87);
   if(e.type==='boss'&&e.mirror){mirrorCore(e,x,y,scale,t);openWindow(e,scale);continue;}
   if(e.type==='boss'){bloom(x,y-scale*.39,scale*.75,col+'80');
    if(e.shield>0){g.strokeStyle='#9ddfff';g.lineWidth=1.5;g.beginPath();g.ellipse(x,y-scale*.30,scale*1.12,scale*.87,0,0,6.29);g.stroke();}
    else if(run.tactical&&e.open>0){bloom(x,y-scale*.36,scale*.60,'#fbe0a79c');g.save();g.setLineDash([5,4]);g.strokeStyle='#ffe1a7';g.lineWidth=1.7;g.beginPath();g.ellipse(x,y-scale*.36,scale*.69,scale*.56,0,0,6.29);g.stroke();g.restore();}}

   mech(x,y,scale,col,e.type,e.flash>0);
   relayMark(e,x,y,scale);
   if(e.type==='boss')openWindow(e,scale);
   if(e.objective)threatTag(e,x,y,scale,t);
   if((e.type==='tank'||e.type==='dash')&&e.hp<e.max){g.fillStyle='#1e2638';g.fillRect(x-scale*.37,y-scale*.89,scale*.74,3);g.fillStyle=col;g.fillRect(x-scale*.37,y-scale*.89,scale*.74*Math.max(0,e.hp/e.max),2);}
  }
  for(const b of run.bolts){
   const mode=b.mode,head=point(b.x,b.z,13),tail=point(b.x-(b.drift||0)*.084,Math.max(0,b.z-(mode==='lance'?15:mode?9:b.pierce?7:4)),13);
   const col=mode==='wing'?'#ffe6a5':mode==='reactor'?'#dbbeff':mode==='lance'?'#ff9a81':b.pierce?'#ffc58c':accent;
   line(head[0],head[1],tail[0],tail[1],col+'80',(mode?10:b.pierce?6:4)*head[2]);
   line(head[0],head[1],tail[0],tail[1],mode?'#fff8e7':b.pierce?'#fff4c8':'#e2fff8',Math.max(1,(mode?2.6:1.45)*head[2]));
  }
  for(const a of arcFX){const p=point(a.a.x,a.a.z,12),v=point(a.b.x,a.b.z,12),pts=[p,...[.25,.48,.70].map(k=>[p[0]+(v[0]-p[0])*k,p[1]+(v[1]-p[1])*k+Math.sin(k*15+t*55)*12]),v];g.globalAlpha=cap(a.life*5,0,1);for(let k=1;k<pts.length;k++)line(pts[k-1][0],pts[k-1][1],pts[k][0],pts[k][1],'#d5bcff',2);g.globalAlpha=1;}
  aftermath();
  relayReleasePaint();
  for(const e of all)if(e.type==='mirrorSeal')mirrorTarget(e,t);
  const [x,y]=point(run.x,0), size=cap(Math.min(H/11.9,W*.132),32,85), n=Math.min(run.wing-1,10);
  steerMarker(x,y,size);
  for(let i=n-1;i>=0;i--){const j=Math.floor(i/2)+1,s=i%2?1:-1,p=point(cap(run.x,-.75,.75)+s*(.11+j*.04),3.4+j*2);mech(p[0],p[1]-3+Math.sin(t*4+i)*2,size*(.55-j*.035),accent,'ally');}
  const launch=point(run.x,30);
  line(x,y-11,launch[0],launch[1],accent+'26',1);
  if(glow>0){bloom(x-size*.15,y-size*.53,size*.19,accent+'ab');bloom(x+size*.15,y-size*.53,size*.19,accent+'ab');}
  wakeArmor(x,y,size,t);
  const hullColor=run.wake?.c||(profile.paint==='pearl'?run.frame?.tone||accent:currentFinish().tone);
  bloom(x,y+3,size*.69,hullColor+'3a');
  mech(x,y,size,hullColor,'player',false,reduce?0:cap((run.target-run.x)*.55,-.2,.2));
  if(pickup)pickupPaint(x,y,size);
  if(run.fx>0){
   g.save();g.globalAlpha=cap(run.fx*2.8,0,1);
   g.lineWidth=2;g.strokeStyle='#ff8d9e';g.beginPath();g.ellipse(x,y-size*.36,size*.74,size*.77,0,0,Math.PI*2);g.stroke();g.restore();
  }
  g.strokeStyle=accent;g.lineWidth=1.3;g.beginPath();g.ellipse(x,y+6,size*.37,size*.10,0,0,6.3);g.stroke();
  targeting(x,y,size,all);
  if(run.frame?.id==='lance'){
   line(x-size*.26,y+15,x+size*.26,y+15,'#253445',3);
   if(run.focus>0)line(x-size*.26,y+15,x+(run.focus-.5)*size*.52,y+15,run.focus>=.92?'#ffd599':'#99826b',2);
  }
  for(const p of particles){g.globalAlpha=cap(p.life/p.max,0,1);line(p.x,p.y,p.x-p.vx*.028,p.y-p.vy*.028,p.col,p.r);g.globalAlpha=1;}
  for(const p of floaters){
   g.globalAlpha=cap(p.life*3,0,1);g.textAlign='center';g.font='800 '+(W<550?13:16)+'px system-ui';
   g.strokeStyle='#070e1edb';g.lineWidth=3.3;g.strokeText(p.text,p.x,p.y);
   g.fillStyle=p.col;g.fillText(p.text,p.x,p.y);g.globalAlpha=1;
  }
  if(gold>0||goldFX.length||streakText)finisherPaint(nearGate);
 }
 g.restore();
 flareEdges();
}
// One local effects bus for every cue, including notes scheduled into the future.
// No network audio, background loops, or timers running outside the simulation.
let bus=null,noiseBed=null,hitAt=0,killAt=0,warnAt=0;
const voices=new Set();
function soundLabel(){
 const on=profile.sound;
 $('sound').textContent=on?'音效：开':'音效：关';
 $('sound').setAttribute('aria-pressed',String(on));
 $('sound').setAttribute('aria-label',on?'关闭音效，当前音量 '+profile.volume+'%':'开启音效');
 $('sound').title='音量可在暂停或玩法中调节';
}
function stopCues(){
 if(!A)return;
 const t=A.currentTime;
 for(const n of voices){try{n.stop(t+.018);}catch{}}
 // Clear queued fades and stop old voices so unmuting never replays a burst.
 if(bus){
  bus.gain.cancelScheduledValues(t);
  bus.gain.setTargetAtTime(0,t,.003);
 }
 fireAt=hitAt=killAt=warnAt=t;
}
function initAudio(){
 if(!profile.sound||document.hidden)return;
 try{
  if(!A||A.state==='closed'){
   A=new (window.AudioContext||window.webkitAudioContext)();
   bus=A.createGain();bus.gain.value=0;bus.connect(A.destination);
   // A short deterministic noise sample for filtered, non-repeating impact tails.
   noiseBed=A.createBuffer(1,Math.ceil(A.sampleRate*.5),A.sampleRate);
   const v=noiseBed.getChannelData(0);
   let seed=37;
   for(let i=0;i<v.length;i++){seed=(Math.imul(seed,1664525)+1013904223)>>>0;v[i]=seed/2147483648-1;}
  }
  if(A.state==='suspended'||A.state==='interrupted')A.resume().catch(()=>{});
  bus.gain.setTargetAtTime(.86*Math.pow(profile.volume*.01,1.25),A.currentTime,.009);
 }catch{profile.sound=false;soundLabel();}
}
function playVoice(source,len,vol,offset=0,pan=0,filter=null){
 const t=A.currentTime+offset,env=A.createGain(),start=filter||source;
 if(filter)source.connect(filter);
 env.gain.setValueAtTime(.0001,t);
 env.gain.exponentialRampToValueAtTime(vol,t+Math.min(.007,len*.2));
 env.gain.exponentialRampToValueAtTime(.0001,t+len);
 start.connect(env);
 let stereo=null;
 if(pan&&A.createStereoPanner){
  stereo=A.createStereoPanner();stereo.pan.value=cap(pan*.55,-.58,.58);
  env.connect(stereo).connect(bus);
 }else env.connect(bus);
 voices.add(source);
 source.onended=()=>{voices.delete(source);source.disconnect();filter?.disconnect();env.disconnect();stereo?.disconnect();};
 source.start(t);source.stop(t+len+.015);
}
function audioReady(){return !!(A&&bus&&A.state!=='closed'&&profile.sound&&!document.hidden&&voices.size<22);}
function tone(a,b,len,vol,kind='sine',offset=0,pan=0){
 if(!audioReady())return;
 const t=A.currentTime+offset,o=A.createOscillator();o.type=kind;
 o.frequency.setValueAtTime(a,t);o.frequency.exponentialRampToValueAtTime(b,t+len);
 playVoice(o,len,vol,offset,pan);
}
function crunch(hz,len,vol,pan=0,offset=0){
 if(!audioReady()||!noiseBed)return;
 const s=A.createBufferSource(),f=A.createBiquadFilter(),t=A.currentTime+offset;
 s.buffer=noiseBed;f.type='lowpass';f.Q.value=.72;
 f.frequency.setValueAtTime(hz,t);f.frequency.exponentialRampToValueAtTime(Math.max(140,hz*.14),t+len);
 playVoice(s,len,vol,offset,pan,f);
}
function chord(notes,step=.075,volume=.053){
 if(!audioReady())return;
 notes.forEach((hz,i)=>tone(hz*.987,hz,.18+i*.038,volume/(1+i*.16),i===0?'triangle':'sine',i*step));
}
function switchSound(on){
 profile.sound=on;
 if(on){initAudio();chord([392,587],.08,.055);}
 else stopCues();
 soundLabel();persist();
}
function accessPanel(){
 const box=document.createElement('div');box.className='accessPanel';
 const volume=document.createElement('input'),val=document.createElement('output'),volLabel=document.createElement('label');
 volume.id='volume';volume.type='range';volume.min='0';volume.max='100';volume.step='1';
 volume.value=profile.sound?profile.volume:0;volume.setAttribute('aria-label','音效音量');val.id='volumeVal';
 const show=()=>{val.textContent=+volume.value?volume.value+'%':'静音';volume.setAttribute('aria-valuetext',val.textContent);};
 show();
 volume.oninput=()=>{
  show();
  if(+volume.value>0){profile.sound=true;profile.volume=+volume.value;initAudio();}
  else{profile.sound=false;stopCues();}
  soundLabel();
 };
 volume.onchange=()=>{persist();chord([440,660],.085,.051);};
 volLabel.append('音量',volume,val);
 const motion=document.createElement('input'),motionLabel=document.createElement('label');
 motion.id='lowMotion';motion.type='checkbox';motion.checked=reduce;
 motion.onchange=()=>{
  profile.reducedMotion=motion.checked;motionPref();stamp=0;
  if(reduce){shake=0;particles.length=debris.length=0;}
  persist();
 };
 motionLabel.append(motion,'减少动态效果');
 box.append(volLabel,motionLabel);$('doptions').append(box);
}
function notify(t,col='#94ffe6'){const n=$('notice');n.textContent=t;n.style.color=col;note=2.2;}
function burst(e,n,col){if(reduce)return;const [x,y]=point(e.x,e.z,12);for(let i=0;i<(reduce?Math.ceil(n/4):n)&&particles.length<255;i++){const th=sc(0,6.283),v=sc(15,e.type==='boss'?230:125),max=sc(.18,.65);particles.push({x,y,vx:Math.cos(th)*v,vy:Math.sin(th)*v,r:sc(1,3),life:max,max,col:i%4===0?'#fff5d6':col});}}
function setState(s){
 state=s;shell.dataset.state=s;keys.clear();pointer=null;stamp=0;
 $('controlStatus').textContent='';
 if(s==='paused'||s==='menu')stopCues();
}
function hideDialog(){dialog.hidden=true;openedFrom=null;}
function shipPreview(button,frame,paint){
 const surface=document.createElement('canvas');surface.width=surface.height=144;
 surface.className='shipThumb';surface.setAttribute('aria-hidden','true');
 renderTo(surface,()=>{
  g.setTransform(1.76,0,0,1.76,67,89);
  g.rotate(.34);bloom(0,-7,36,paint.tone+'33');
  ship(0,paint.id==='pearl'?frames.find(f=>f.id===frame)?.tone||paint.tone:paint.tone,false,frame,paint);
 });
 button.classList.add('hasShip');button.append(surface);
}

function overlay(k,title,txt,buttons,style=''){
 if(dialog.hidden)openedFrom=document.activeElement;
 dialog.hidden=false;$('dkicker').textContent=k;$('dtitle').textContent=title;$('dbody').textContent=txt;
 const box=$('doptions');box.replaceChildren();box.className=style;
 for(const o of buttons){const b=document.createElement('button');b.type='button';b.textContent=o.label;b.disabled=!!o.disabled;if(o.primary)b.className='primary';if(o.desc){const p=document.createElement('small');p.textContent=o.desc;b.append(p);}
  if(o.tag){const tag=document.createElement('span');tag.className='choiceTag';tag.textContent=o.tag;b.prepend(tag);b.classList.add('tacticalChoice');b.style.setProperty('--choice',o.tone||'#94ffe6');}
  if(o.framePreview||o.paintPreview)shipPreview(b,o.framePreview||launchFrame,o.paintPreview||currentFinish());
  b.addEventListener('click',o.action);box.append(b);
 }
 modal.scrollTop=0;(box.querySelector('button:not(:disabled)')||modal).focus({preventScroll:true});
}
function closeMenu(){const old=openedFrom;hideDialog();(old?.isConnected?old:$('campaign')).focus();}
function showMenu(){hideDialog();setState('menu');cv.setAttribute('tabindex','-1');refreshDaily();refreshRift();$('best').textContent=fmt(Math.max(0,...profile.records.map(a=>a.score)));$('campaign').focus({preventScroll:true});}
function refreshDaily(){
 const plan=NEON.dailyPlan(), entry=profile.daily?.[plan.key];
 $('dailyName').textContent=zones[plan.zone].name;
 $('dailyBest').textContent=entry?'最佳 '+fmt(entry.score):'标准机体 · 一区决胜';
}
function dailyInfo(){
 const plan=NEON.dailyPlan(),entry=profile.daily?.[plan.key];
 overlay('每日挑战 / '+plan.key,zones[plan.zone].name,
 '同一天的门和敌阵固定，整备强化不计入。击破一位守门核心即通关。每晚北京时间零点换图。\n'+
 (entry?'本机今日最佳 '+fmt(entry.score)+' 分 · '+(entry.cleared?'已通关':'未通关'):'今天还没有成绩。'),
 [{label:'开始挑战',primary:true,action:()=>begin('daily')},{label:'返回',action:closeMenu}]);
}
function hangar(receipt=null){
 const retry=typeof receipt==='function';
 overlay('战役整备 / SELECT FRAME',retry?'同一开局，换一种打法':'选机体，再出击',retry?'沿用上局的初始敌阵与分岔。改装和终局可以重选。':'战役的红菱目标一旦越线，即使躲开也会掉血。选你想用的打法。',[
  ...frames.map((f,i)=>({label:f.name,framePreview:f.id,desc:f.detail,tag:'0'+(i+1)+'  '+f.role,tone:f.tone,action:()=>{launchFrame=f.id;begin('campaign',retry);}})),
  {label:retry?'返回战报':'返回控制台',action:retry?receipt:closeMenu}
 ],'frameOptions');
}
function refreshRift(){
 const n=Object.keys(profile.rift.badges).length;
 $('riftBest').textContent=n?('徽章 '+n+' / '+allMedals.length):profile.rift.best?'最佳 '+fmt(profile.rift.best):'新模式';
}
function riftHub(){
 const p=profile.rift;
 const current=upgrades.find(u=>u.id===p.sidegrade)||upgrades[0];
 overlay('裂隙行动 / BRANCH RUN','选一条不一样的路',
  '每次从两份契约中选路。连续打下三处，才能带回契约记录。\n通关 '+p.cleared+' 次 · 收录 '+p.contracts.length+' / '+rifts.length+' 种 · 最佳 '+fmt(p.best),
  [{label:'标准行动',desc:'熟悉契约，赢取战术模块。整备加成不生效。',primary:true,action:()=>{pressure='standard';riftFrames();}},
   {label:'红线行动'+(p.redBest?' · '+fmt(p.redBest):''),tag:'高压规则',tone:'#ff9aba',desc:'每段加一批双信标交叉封锁。全程第 3 架漏网即告负；转场不自动修复。',action:()=>{pressure='redline';riftFrames();}},
   {label:'破阵模块 · '+current.name,desc:current.detail,action:riftModules},
   {label:'查看作战徽章',action:riftBadges},{label:'返回控制台',action:closeMenu}]);
}
function riftModules(){
 const p=profile.rift;
 overlay('裂隙改装 / SIDEGRADES','改破阵，不加战力','这些模块只在裂隙生效。挑战徽章后可换一种打法，不用升级数值。',[
  ...upgrades.map(u=>({label:u.name+(p.sidegrade===u.id?' · 已装备':''),
   desc:u.detail+(u.badge&&!p.badges[u.badge]?'　解锁：'+allMedals.find(m=>m.id===u.badge).name:''),
   disabled:!!u.badge&&!p.badges[u.badge],action:()=>{p.sidegrade=u.id;persist();riftModules();}})),
  {label:'返回裂隙行动',action:riftHub}]);
}
function riftBadges(){
 const p=profile.rift;
 overlay('裂隙档案 / MASTERY','作战徽章',allMedals.map(m=>(p.badges[m.id]?'✓ ':'○ ')+m.name+'　'+m.detail+(m.unlock?' 奖励：'+m.unlock:'')).join('\n'),
  [{label:'返回裂隙行动',primary:true,action:riftHub}]);
}
function riftFrames(){
 overlay('裂隙整备 / SELECT FRAME','战役机体，裂隙规则','三种机体都能突围；强化属性不会带进裂隙。',[
  ...frames.map((f,i)=>({label:f.name,framePreview:f.id,desc:f.detail,tag:'0'+(i+1)+'  '+f.role,tone:f.tone,action:()=>{launchFrame=f.id;riftStart();}})),
  {label:'返回裂隙行动',action:riftHub}
 ],'frameOptions');
}
function riftStart(){
 const seed=NEON.route('rift').seed;
 overlay('裂隙行动 / ROUTE 01','选择首段契约','每条路都有独特规则，下一段仍可改道。',[
  ...riftChoices(seed,0).map(c=>({label:c.name,desc:c.detail,tag:zones[c.zone].name,tone:c.tone,action:()=>{
   const module=upgrades.find(u=>u.id===profile.rift.sidegrade&&(!u.badge||profile.rift.badges[u.badge]))||upgrades[0];
   launchRift={seed,route:c.id,sidegrade:module.id,pressure};begin('rift');
  }})),{label:'返回选择机体',action:riftFrames}
 ],'frameOptions');
}
function begin(mode,repeatRoute=false){
 stopCues();initAudio();hideDialog();launchMode=mode;particles=[];arcFX=[];floaters=[];shock=0;shake=0;hitFlash=0;awaiting=0;glow=0;exposedTip=false;
 rings=[];debris=[];lastImpact=0;
 pickup=relayFx=null;
 gold=0;goldFX=[];streakText=null;morph=0;
 currentRoute=mode==='rift'?{...launchRift,zone:0}:repeatRoute&&currentRoute?{...currentRoute}:NEON.route(mode);
 run=new Run(mode,profile.mods,events,currentRoute.seed,currentRoute.zone,launchFrame,currentRoute);
 setState('run');cv.setAttribute('tabindex','0');cv.focus({preventScroll:true});
 $('hint').textContent=run.rift?run.contract.detail:run.tactical?'拦截攒破阵 · 满格按 F（点金色按钮）':'横移选门 · 自动射击';
 hud(true);notify('横移选门 · 自动开火',run.contract?.tone);
 chord([196,294,392],.062);
}
const protocolName=k=>k==='split'?'分轨谱':'追影谱';
const branchName=k=>k==='bold'?'迎锋':'避锋';
const branchProgress=k=>['calm','bold'].map(b=>(profile.mirrorLog.includes(k+':'+b)?'✓ ':'○ ')+branchName(b)).join('　');
function replayTip(won,mirror){
 if(!run.tactical)return '';
 if(!won){
  const m=run.boss?.mirror;
  if(m?.act==='pair')return '下次先打碎近侧连镜，立即换边，再用超载击碎另一面。';
  if(m?.protocol==='split')return '分轨先居中，再看绿箭头换翼。超载可以打断两拍。';
  if(m)return '回声会追着旧位置落下。等红区出现再移动，露核时反击。';
  if(run.boss&&run.charge>=99.99)return '下次等护盾消退、红区收紧再放超载，能清掉来袭并打开露核窗口。';
  if(run.boss){
   if(run.locale()===0)return run.boss.phase?'第二道红区会晚一点到。一次移出两道，等它们都过去再回头。':'等红区锁定后再横移，躲开后追着金色核心打。';
   if(run.locale()===1)return '熔流同时夹击两边时，回到中线。等红区消退再追击核心。';
   return '先找光栅间没有染红的缺口，停在里面等这一波过去。';
  }
  if(!run.tactics.relayBursts&&run.tactics.relayArms)
   return '接力节点打亮后，马上换到箭头区并稳住。横扫会先扫掉普通敌群，好留出位置拦截红菱。';
  if(run.tactics.pullBursts&&!run.tactics.relayFollows)
   return '聚束把敌机拉到落点后就别再换边了。自动射掉金框里的目标，才会触发觉醒。';
  if(run.tactics.leaks)return '红菱冲线前就该转火。若有紫线，优先击破保护它的信标。';
  if(!run.tactics.finishStreaks)return '等场上有四个可命中的目标再放破阵，更容易觉醒。';
 }else{
  if(mirror){
   const other=mirror.branch==='bold'?'calm':'bold';
   if(!profile.mirrorLog.includes(mirror.protocol+':'+other))
    return '再飞这条航线，试试开局打'+(other==='calm'?'左镜，挡住一次回声。':'右镜，无伤躲过一整轮可觉醒。');
   if(!run.rift&&profile.mirrorLog.length<4)
    return '下一局第二区改装选'+(mirror.protocol==='echo'?'「破壳弹头」挑战分轨谱。':'「轨翼联动」或「逆流电池」挑战追影谱。');
  }else if(profile.mirrorLog.length<4)return '下一局通过第二区后，改道迎战零号回声。';
  if(run.tactics.finishers&&!run.tactics.finishStreaks)return '破阵命中至少四段可以变形，下一次试着在敌阵最密时出手。';
 }
 return '';
}
function end(won){
 if(state==='result')return;
 setState('result');
 // Loss is emitted inside tick(): never leave the throttled, pre-hit HUD
 // or a pending skill prompt underneath the receipt. Redline can end above 0.
 hud(true);note=0;
 $('notice').textContent='';$('notice').style.opacity='0';
 $('hint').textContent=$('controlStatus').textContent=won?'防线突破':run.lossReason||'机体耗尽，战斗结束';
 const credits=Math.max(1,Math.floor(run.score/210)+run.bosses*12);
 const summary=[],prior=profile.records[0]?.score;
 if(!won&&run.boss&&!run.lossReason){
  const b=run.boss;
  summary.push('止步 '+b.name+' · '+b.pattern+' · 核心剩余 '+Math.ceil(100*b.hp/b.max)+'%');
 }
 const mirror=run.finaleResult||run.boss?.mirror;
 const finish=mirror?{protocol:mirror.protocol,branch:mirror.branch,pairRetries:mirror.pairRetries}:null;
 if(won)chord([294,440,587,740],.095,.054);
 else tone(247,123,.38,.048,'triangle');
 if(run.mode==='daily'){
  const key=currentRoute.key,best=profile.daily[key];
  profile.daily[key]={score:Math.max(best?.score||0,run.score),cleared:won||!!best?.cleared};
  for(const k of Object.keys(profile.daily).sort().slice(0,-14))delete profile.daily[k];
  summary.push(!best||run.score>best.score?'今日新纪录！':'今日最佳 '+fmt(best.score)+' 分');
 }else if(prior&&run.score>prior)summary.push('本机新高 · 超过原纪录 '+fmt(run.score-prior)+' 分');
 if(run.tactical){
  const b=run.tactics,total=(run.redline?4:3)*run.stage+run.opIndex;
  summary.push(run.frame.name+' · 完整拦截 '+b.cleared+' / '+total+' 批 · 漏网 '+b.leaks+' 架',
   '破阵 '+b.finishers+' 次 · 连锁 '+b.finishStreaks+' 次 · 破甲 '+b.breaks+' 次');
  if(b.relayBursts){
   const first=Number.isFinite(b.firstRelayAt)?' · 首次 '+b.firstRelayAt.toFixed(1)+' 秒':'';
   summary.push('接力：横扫 '+b.sweepBursts+' 次 · 聚束追击完成 '+b.relayFollows+' / '+b.pullBursts+first);
  }
 }
 if(finish){
  const k=finish.protocol+':'+finish.branch;
  const first=won&&!profile.mirrorLog.includes(k);
  if(first)profile.mirrorLog.push(k);
  summary.push((first?'首次击破！':'镜核 · ')+protocolName(finish.protocol)+(finish.branch?' · '+branchName(finish.branch):'')+
   (won?' · '+(finish.pairRetries?'连镜复原 '+finish.pairRetries+' 次':'连镜一次破除'):''));
 }
 if(run.rift){
  const p=profile.rift,newBadges=riftMedals(run,p);
  p.runs++;p.best=Math.max(p.best,run.score);
  if(run.redline)p.redBest=Math.max(p.redBest,run.score);
  if(won){
   p.cleared++;p.contracts=[...new Set([...p.contracts,...run.riftPath])];
   for(const badge of newBadges)p.badges[badge.id]=Date.now();
  }
  summary.push('航线 '+run.riftPath.map(id=>rifts.find(c=>c.id===id).name).join(' › '));
  if(run.lossReason)summary.push(run.lossReason);
  if(newBadges.length)summary.push('新徽章：'+newBadges.map(m=>m.name+(m.unlock?'（解锁'+m.unlock+'）':'')).join('、'));
 }
 profile.credits+=credits;
 profile.records.push({score:run.score,kills:run.kills,bosses:run.bosses,mode:run.mode,won,d:run.d,date:Date.now(),peak:run.peak,dodges:run.dodges,
  ...(run.tactical?{frame:run.frame.id,intercepts:run.tactics.cleared,redline:!!run.redline}:{}),...(finish?{mirror:finish}:{})});
 profile.records.sort((a,b)=>b.score-a.score);profile.records=profile.records.slice(0,12);persist();
 const recommendation=replayTip(won,finish);
 const header=won?(run.mode==='daily'?'每日挑战 / CLEAR':run.rift?'裂隙突围 / ROUTE CLEAR':'战役完成 / CLEAR'):'信号中断 / END OF RUN';
 const title=won?(finish?'镜核击破':'防线突破'):'机群失联';
 const body=['得分 '+fmt(run.score)+'　·　击破 '+run.kills+'　·　核心 '+run.bosses,
  '最高连击 '+run.peak+'　·　擦边 '+run.dodges+' 次',
  '获得 '+credits+' 整备零件'+(quotaOK?'，已保存在本机。':'，仅本次打开有效。'),...summary,
  ...(recommendation?['',recommendation]:[])].join('\n');
 // Return to the exact receipt without running settlement (and award logic) twice.
 const showResult=()=>overlay(header,title,body,[
  {label:run.rift?'重飞这条航线':'立即重开',primary:true,action:()=>begin(launchMode)},
  ...(run.mode==='campaign'?[{label:'换机挑战同一开局',action:()=>hangar(showResult)}]:[]),
  ...(run.rift?[{label:'选择新航线',action:()=>{showMenu();riftFrames();}}]:[]),{label:'回到控制台',action:showMenu}
 ]);
 showResult();
}

function events(type,e){
 if(type==='relayOpen'){
  $('hint').textContent='击破一侧，再换到另一侧 · '+relayChoice(e);
  $('controlStatus').textContent=$('hint').textContent;
  hud(true);tone(282,373,.17,.048,'triangle');tone(432,592,.19,.039,'sine',.095);
  return;
 }
 if(type==='relayArmed'){
  const c=e.tone||relayColors[e.kind],dir=relayDir(e.targetSide);
  $('hint').textContent=(relayNames[e.kind]||'接力')+'就绪 · 立即换到'+dir;
  $('controlStatus').textContent=$('hint').textContent;
  note=0;
  hud(true);
  tone(325,492,.23,.049,'triangle',0,e.originSide*.6);
  tone(520,756,.28,.051,'sine',.095,e.targetSide*.6);
  return;
 }
 if(type==='relayBurst'){
  const c=e.tone||relayColors[e.kind],hits=(e.kind==='pull'?e.pulled:e.hits)||[],pulled=e.pulled?.length||0;
  relayFx={...e,hits,at:run.sim};
  const charge=Number.isFinite(e.charge)?Math.round(e.charge):0;
  const detail=e.kind==='pull'?(pulled?pulled+' 台被拉近'+(charge?' · 电量 +'+charge+'%':''):charge?'电量 +'+charge+'%':'继续射击'):(hits.length?hits.length+' 台受波及':'机体觉醒');
  const title=e.kind==='pull'?(activeFollow()?'聚束准备 · 留在落点':'聚束接力'):'横扫接力';
  $('hint').textContent=run.rift?run.contract.detail:'拦截攒破阵 · 满格按 F（点金色按钮）';
  notify(title+' · '+detail,c);
  gateReceipt({c});
  if(!reduce)shake=Math.max(3.6,shake);
  for(const target of hits.slice(0,8))impact(target,c,'break');
  tone(e.kind==='pull'?440:164,e.kind==='pull'?207:415,.28,.067,'triangle',0,e.targetSide*.65);
  crunch(2980,.19,.063,e.targetSide*.6);
  chord(e.kind==='pull'?[330,494,659]:[311,466,622,831],.064,.051);
  return;
 }
 if(type==='relayFollow'){
  tone(400+e.hits*90,470+e.hits*95,.12,.043,'triangle');
  return;
 }
 if(type==='relayFollowMiss'){
  notify('聚束弹散 · 追击 '+e.hits+' / '+e.need+' · 下次守住落点','#f4d7b0');
  tone(274,183,.19,.029,'sine');
  return;
 }
 if(type==='relayFinish'){
  const c=e.tone||relayColors.pull;
  notify('聚束全清 · 机体觉醒',c);
  streakText={label:'聚束全清',sub:e.hits+' 台击破 · 机体觉醒',life:1.05};
  gold=Math.max(gold,.67);
  chord([294,440,587,880],.063,.053);
  return;
 }
 if(type==='relayMiss'){
  $('hint').textContent=run.rift?run.contract.detail:'拦截攒破阵 · 满格按 F（点金色按钮）';
  notify(e.kind?'错过接力 · 下次破节点后立即换边':'接力结束 · 下次先击破一侧节点','#b9cfe5');
  tone(272,200,.15,.025,'sine');
  return;
 }
 if(type==='mirrorCue'||type==='mirrorShift'||type==='mirrorPrize'){
  const prize=type==='mirrorPrize';
  $('hint').textContent=e.tip;
  const mirrorMessage={
   '选镜':run.boss?.mirror?.protocol==='split'?'左镜可挡一次 · 右镜无伤觉醒':'左镜单线短窗 · 右镜双线长窗','核心免伤':e.tip,
   '镜面复原':'连镜复原 · 再试一次，时间更长','连镜断裂':'第一面已碎，换边！',
   '双镜连锁':'先破一面，再限时击破另一面','棱壳瓦解':run.boss?.mirror?.protocol==='split'?'棱壳瓦解 · 最后一轮仍要先居中':'棱壳瓦解 · 趁金色露核集火',
   '回声未落':'先躲过这道回声，再破棱壳','最后一道回声':'最后一道回声 · 闪避或用超载取消',
   '分轨 · 先居中':'先居中，下一拍换翼','分轨 · 转翼':'现在换到任一侧',
   '分轨 · 转右翼':'现在转到右侧','分轨 · 转左翼':'现在转到左侧',
   '分轨未落':'先居中，再换翼 · 躲完两拍','最后两拍':'最后两拍 · 可用超载取消'
  };
  const hint=e.act==='hunt'&&run.boss?.mirror?.protocol!=='split'?(e.branch==='calm'?'避锋 · 挡一次回声再反打':'迎锋 · 完美闪避双线可觉醒'):e.tip;
  notify(prize?e.title+' · '+e.tip:mirrorMessage[e.title]||hint,prize?'#ffdf9d':'#decafa');
  if(prize)chord([392,494,659],.07);
  else if(type==='mirrorShift')chord(e.act==='pair'?[370,293,246]:[246,370,523],.09);
  return;
 }
 if(type==='mirrorSeal'){
  if(e.reason==='restored'){tone(330,175,.25,.053,'triangle',0,e.x);return;}
  impact(e,e.tone,'break');burst(e,25,e.tone);chord([440,660,880],.045,.05);
  crunch(4800,.23,.08,e.x);shake=Math.max(shake,2.3);
  return;
 }

 if(type==='arc'){arcFX.push({...e,life:.18});return;}
 if(type==='ready'){tone(594,805,.15,.043,'triangle');tone(805,1110,.22,.049,'sine',.095);return;}
 if(type==='finisher'){gold=1;shake=Math.max(shake,3);streakText={label:'破 阵',sub:'金色连锁启动',life:.53};tone(190,610,.24,.078,'triangle');return;}
 if(type==='finisherHit'){
  goldFX.push({...e,life:.39});burst({x:e.b.x,z:e.b.z},e.boss?13:7,'#ffd086');
  const root=[294,330,392,440,494,587,660,784][(e.shot-1)%8];
  tone(root,root*1.01,.19,.055,'triangle',0,e.b.x);tone(root*1.96,root*2,.116,.022,'sine',.02,e.b.x);return;
 }
 if(type==='finisherCombo'){
  streakText={label:e.hits+' 连 · 破阵',sub:'+'+fmt(e.bonus)+' 分'+(e.repair?' · 修复 '+e.repair:''),life:.94};
  gold=Math.max(.62,gold);shake=Math.max(4,shake);tone(610,1060,.24,.068,'triangle');tone(910,1220,.29,.051,'sine',.13);return;
 }
 if(type==='awaken'){
  if(e.cause==='chain'&&streakText)streakText.sub+=' · '+e.name;
  else if(e.cause==='clutch')streakText={label:'擦边反击',sub:e.name+' · '+e.tip,life:.94};
  morph=Math.max(.32,morph);gold=Math.max(.55,gold);shake=Math.max(4,shake);burst({x:e.x,z:0},29,e.c);
  tone(176,320,.22,.067,'triangle');tone(440,782,.34,.045,'sine',.05);tone(659,985,.38,.048,'triangle',.14);return;
 }
 if(type==='wakeEnd')return;
 if(type==='fork'){notify('前方分岔 · 补给或迎战「'+e.variant.name+'」','#ffe1ad');tone(360,470,.23,.047,'triangle');return;}
 if(type==='forkSafe'||type==='forkBlocked'){
  const parts=[e.repair?'修复 '+e.repair:'',e.energy?'电量 +'+Math.ceil(e.energy)+'%':''].filter(Boolean);
  notify((type==='forkBlocked'?(e.reason==='charge'?'电量不足':'机体不足')+' · 转补给':'补给通道')+(parts.length?' · '+parts.join(' · '):' · 已满载'),'#9fe8ff');
  tone(470,780,.29,.054,'sine');burst({x:run.x,z:0},18,'#9ceaff');return;
 }
 if(type==='counter'){notify('接战 · '+e.name+' · 全拦截再觉醒',e.tone);tone(195,120,.32,.066,'triangle');return;}
 if(type==='counterWin'){
  streakText={label:'反扑击溃',sub:'觉醒续燃'+(e.repair?' · 修复 '+e.repair:''),life:1.13};
  gold=1;shake=Math.max(6,shake);burst(e,36,'#fff0af');tone(525,895,.37,.076,'triangle');tone(785,1390,.40,.050,'sine',.13);return;
 }
 if(type==='counterLost'){notify('反扑漏线 · 未能续燃','#ffa2af');return;}
 if(type==='riftClear')return;
 if(type==='operation'){tone(410,515,.18,.044,'sine');tone(515,735,.24,.035,'triangle',.13);return;}
 if(type==='intercept'){notify('全数拦截  +350','#a4ffe2');tone(570,895,.16,.044,'triangle');return;}
 if(type==='breach'){notify(e.type==='jammer'?'干扰信标漏网 · 电量 −27%':'突入目标越线 · 机体受损','#ff9cb0');return;}
 if(type==='break'){impact(e,'#ffdc9f','break');crunch(3600,.16,.074,e.x);burst(e,11,'#ffe0a3');tone(175,430,.14,.049,'triangle');return;}
 if(type==='expose'){if(!exposedTip){exposedTip=true;notify('金色露核 · 现在集火','#ffe2a6');}tone(380,680,.16,.032,'sine');return;}
 if(type==='rage'){notify('警告 · 首领加快攻击','#ff9b9f');tone(300,270,.24,.045,'sine');return;}
 if(type==='phase'){
  impact(e,'#ffcb89','break');crunch(2400,.24,.096,e.x);
  burst(e,e.shattered?48:24,'#ffc069');
  notify((e.shattered?'外壳粉碎 · ':'第二阶段 · ')+(e.relocate<0?'向左追击':'向右追击'),'#ffba88');
  if(e.shattered){gold=Math.max(gold,.6);shake=7;tone(156,420,.30,.066,'triangle');}
  else{shake=3;tone(165,260,.24,.046,'triangle');}
  return;
 }
 if(type==='graze'){const p=point(run.x,0,48);floaters.push({x:cap(p[0],65,W-65),y:p[1],text:e.grazePoints===0?'擦边 · 回充':'擦边 +125',col:'#96ffe0',life:.77});tone(650,920,.14,.043);return;}
 if(type==='fire'){
  glow=.065;
  if(audioReady()&&A.currentTime>=fireAt){
   fireAt=A.currentTime+(e.wake?.135:.209);
   const hz=run.frame?.id==='lance'?395:run.frame?.id==='reactor'?220:305;
   tone(hz,hz*.36,.074,.021,'triangle',0,run.x);
   if(e.wake)tone(hz*1.49,hz*.92,.095,.018,'sine',.018,run.x);
  }
  return;
 }
 if(type==='hit'){
  if(run.sim>=lastImpact){impact(e,e.tone||'#ffdcac');burst(e,2,'#f8c9a0');lastImpact=run.sim+.048;}
  if(audioReady()&&A.currentTime>=hitAt){
   hitAt=A.currentTime+.137;
   if(e.armor>0)tone(158,113,.06,.03,'triangle',0,e.x);
   else if(e.type==='boss'&&e.open>0)tone(710,438,.075,.021,'sine',0,e.x);
   else crunch(1700,.061,.029,e.x);
  }
  return;
 }
 if(type==='kill'){
  const boss=e.type==='boss',col=boss?(e.mirror?'#dbbeff':'#ffb182'):threatColor[e.type]||'#ffbd90';
  burst(e,boss?54:10,col);impact(e,col,'kill');
  const [x,y]=point(e.x,e.z,boss?68:30);
  if(floaters.length<10||boss)floaters.push({x:cap(x,42,W-42),y,text:(boss?'核心击破  ':'')+'+'+fmt(e.points),life:boss?.73:.51,col});
  if(boss){
   shake=4.2;tone(138,42,.52,.098,'triangle');crunch(2700,.43,.135,e.x);chord([196,294,392,587],.096,.059);
  }else if(audioReady()&&A.currentTime>=killAt){
   killAt=A.currentTime+.092;
   const root=e.objective?256:147;
   tone(root,64,.112,.042,'sine',0,e.x);crunch(2400,.098,.054,e.x);
   if(run.combo>0&&run.combo%10===0)chord([392,494,587],.051,.037);
  }
  return;
 }

 if(type==='gate'){
  const up=e.id==='wing'||e.id==='power'||e.id==='rate';
  gateReceipt(e);
  notify(e.id==='risk'?e.detail:e.name+'  '+e.label,e.c);
  chord(up?[330,494,660]:[392,587],.069,.044);
  tone(up?165:196,up?330:295,.17,.042,'triangle',0,run.x);
  burst({x:run.x,z:1},up?19:13,e.c);return;
 }
 if(type==='pulse'){shock=1;shake=4;crunch(2720,.25,.069,run.x);tone(250,44,.52,.083,'triangle');notify('超载释放');return;}
 if(type==='hurt'){
  const p=point(run.x,0,65);
  floaters.push({x:cap(p[0],38,W-38),y:p[1],text:'−'+e,col:'#ffafba',life:.68});
  crunch(1090,.19,.082,run.x);hitFlash=.95;shake=3;tone(113,54,.23,.067,'triangle');return;}
 if(type==='warn'){
  if(audioReady()&&A.currentTime>=warnAt){warnAt=A.currentTime+.39;tone(330,262,.18,.05,'triangle');if(e.mirror)tone(247,220,.21,.041,'sine',.127);}
  return;
 }
 if(type==='boss'){notify('守门核心接近', '#ffc1a0');$('hint').textContent=run.tactical?'闪避红区，趁金色露核集火':'红色预警线出现后，立即横移';tone(115,74,.4,.06,'triangle');return;}
 if(type==='zone'){notify((run.contract?.name||e)+'  /  继续推进',run.contract?.tone);$('hint').textContent=run.rift?run.contract.detail:run.tactical?'全拦截攒破阵，满格按 F 或点破阵':'拖动选门 · 自动射击';return;}
 if(type==='upgrade'){setState('cleared');hud(true);awaiting=.70;notify('守门核心击破');return;}
 if(type==='upgradePanel'){setState('upgrade');hud(true);overlay('改装窗口 / SELECT ONE','补短板，还是加码？',run.tactical?
  ('每项都有代价。选一项，本局生效；'+(run.redline?'红线档不自动修复。':'自动修复 13 点。')+'\n机体 '+Math.ceil(run.hp)+' / '+run.hpMax+' · 超载 '+Math.floor(run.charge)+'%'):
  '选择一项协议。本局生效，进入下一城区时额外恢复 18 点机体。',
  run.choices().map((c,i)=>({label:c.name,desc:c.detail,primary:!run.tactical&&i===0,tag:run.tactical?['A  强化','B  强化','C  强化'][i]:null,tone:['#94ffe6','#ffc189','#c6b6ff'][i],
   action:()=>{if(run.rift)riftFork(c);else continueRun(c.id);}})),run.tactical?'frameOptions':'');return;}
 if(type==='won'){setState('cleared');hud(true);awaiting=.77;notify('守门核心击破');return;}
 if(type==='lost')end(false);
}
function continueRun(doctrine,contract,finale){
 const choices=run.finaleChoices(contract,doctrine);
 if(choices.length&&finale===undefined){
  const card=run.choices().find(c=>c.id===doctrine),next=rifts.find(c=>c.id===contract);
  const boss=zones[next?.zone??2].boss;
  const protocol=choices.find(c=>c.id==='mirror').protocol;
  overlay('终局分岔 / FINAL SIGNAL','选择最后的对手',
   '已选「'+card.name+'」。原航线挑战'+boss+'。两条路都能通关。\n镜核已破 '+profile.mirrorLog.length+' / 4 · '+protocolName(protocol)+'　'+branchProgress(protocol),[
    ...choices.map(c=>({label:c.name,desc:c.detail,tag:c.id==='mirror'?'挑战 · 新机制':'标准 · '+boss,tone:c.tone,
      action:()=>continueRun(doctrine,contract,c.id)})),
    {label:run.rift?'返回选择契约':'返回改装选项',action:()=>run.rift?riftFork(card):events('upgradePanel',{})}
   ],'frameOptions');
  return;
 }
 if(!run.upgrade(doctrine,contract,finale))return;
 hideDialog();setState('run');cv.focus({preventScroll:true});hud(true);
 if(finale==='mirror'){
  notify('镜核来袭 · 击破侧镜才能伤及核心','#d4b3ff');chord([247,370,523],.11);
 }
}

function riftFork(doctrine){
 overlay('裂隙行动 / ROUTE 0'+(run.stage+2),'下一段，你来定','改装：'+doctrine.name+'。接下来选择战场规则。',[
  ...run.routeChoices().map(c=>({label:c.name,desc:c.detail,tag:zones[c.zone].name,tone:c.tone,action:()=>continueRun(doctrine.id,c.id)})),
  {label:'返回改装选项',action:()=>events('upgradePanel',{})}
 ],'frameOptions');
}
function hud(force=false){if(!run)return;if(!force&&run.sim-lastHud<.09&&run.sim>=lastHud)return;lastHud=run.sim;
 $('hp').textContent=Math.ceil(run.hp)+' / '+run.hpMax;$('health').style.width=(100*run.hp/run.hpMax)+'%';
 $('stats').textContent=run.wake?run.wake.name+' · '+run.wake.left.toFixed(1)+' 秒':run.wing+' 机 · '+Math.round(run.power*100)+'% 火力';
 $('stats').classList.toggle('awake',!!run.wake);
 $('sectorNo').textContent=(run.mode==='endless'?'无尽':run.mode==='daily'?'每日':run.rift?run.contract.name:'战役')+' / '+String(run.stage+1).padStart(2,'0');
 $('sectorName').textContent=run.zone().name;$('distance').textContent=fmt(run.d)+' m';
 $('score').textContent=fmt(run.score);$('combo').textContent=run.redline?'红线 '+run.tactics.leaks+' / 3':run.combo>=2?run.combo+' 连击':'核心 '+run.bosses;
 $('progress').style.width=Math.min(100,run.levelTime/run.bossAt*100)+'%';
 const entering=run.boss?.mirror?.readTime>0,finished=state==='result';
 $('charge').textContent=finished?'结束':entering?'入场中':run.charge>=99.99?'释放':Math.floor(run.charge)+'%';
 $('pulse').style.setProperty('--fill',run.charge+'%');$('pulse').classList.toggle('ready',!finished&&!entering&&run.charge>=99.99);
 $('finisher').hidden=!run.tactical;
 if(run.tactical){
  $('momentum').textContent=finished?'结束':entering?'入场中':run.sequence?'连锁中':run.momentum>=100?'就绪':Math.floor(run.momentum)+'%';
  $('finisher').style.setProperty('--fill',run.momentum+'%');$('finisher').classList.toggle('ready',!finished&&!entering&&run.momentum>=100);
 }
 $('boss').hidden=!run.boss;
 if(run.boss){
  const b=run.boss,m=b.mirror,exposed=b.shield<=0&&b.open>0&&!m?.locked;
  $('boss').classList.toggle('exposed',exposed);
  $('boss').classList.toggle('sealed',!!m?.locked);
  const timer=exposed?' '+(Math.ceil(b.open*10)/10).toFixed(1)+'s':'';
  let status=b.shield>0?'护盾':run.tactical?(exposed?'露核'+timer:b.rage?'急袭':'装甲'):'';
  let name=b.name+' · '+(b.phase?'Ⅱ ':'Ⅰ ')+b.pattern+(status?' / '+status:'');
  if(m){
   const rail=railCue();
   if(rail)name='分轨谱 '+(rail.first?'1/2':'2/2')+' · '+rail.tip;
   else if(m.act==='choose')name='零号回声 · 打左右侧镜，核心免伤';
   else if(m.act==='pair'){
    const left=(Math.ceil(m.breakTime*10)/10).toFixed(1);
    name=m.breakTime>0?'快换到'+(m.requiredSide>0?'右':'左')+'侧击破连镜 · '+left+'s':'击破左右连镜 · 打核心无效';
   }else if(m.huntWait&&!m.huntResolved||m.lastStand&&!m.finalResolved)name='零号回声 · 先躲过或取消回声';
   else name=(m.protocolName||'零号回声')+' · '+b.pattern+' / '+status;
  }
  $('bossName').textContent=name;
  $('bossHp').style.width=cap(100*b.hp/b.max,0,100)+'%';
 }

 const op=run.counter||run.objective,fork=run.fork,r=activeRelay(),f=activeFollow();
 $('operation').hidden=!(op||fork||r||f)||!!run.boss||finished;
 if(r){
  $('operation').style.setProperty('--op',r.tone||relayColors[r.kind]||'#a6fce8');
  const left=(Math.ceil(r.left*10)/10).toFixed(1)+'s';
  const label=r.phase==='choose'?(r.round===2?'二次接力':'接力节点')+' · 击破任一面':(relayNames[r.kind]||'接力')+' · 换到'+relayDir(r.targetSide);
  $('opName').textContent=label+'　'+left;
  $('opHint').textContent=r.phase==='choose'?'停一侧射击 · '+relayChoice(r):'移入箭头区并短停 · 不按技能';
 }else if(f){
  $('operation').style.setProperty('--op',relayColors.pull);
  $('opName').textContent='聚束追击 · '+f.hits+' / '+f.need+'　'+(Math.ceil(f.left*10)/10).toFixed(1)+'s';
  $('opHint').textContent='留在落点，射击金框目标触发觉醒';
 }else if(fork){
  $('operation').style.setProperty('--op','#ffdda2');
  $('opName').textContent='分岔 · 补给 / '+fork.variant.name;
  const risk=fork.opts.find(o=>o.fork==='risk');
  $('opHint').textContent=run.canAffordFork(risk)?'接战 −18 机体、−28% 电量；全清再觉醒'+(run.redline?'，漏网计红线':''):'机体须高于 18 且电量至少 28%，否则转补给';
 }else if(op){$('operation').style.setProperty('--op',op.tone);$('opName').textContent=op.name+' · 剩 '+op.remaining;$('opHint').textContent=op.tip;}
}
function pause(){if(state!=='run')return;setState('paused');pausePanel();}
function pausePanel(){
 const m=run.boss?.mirror,r=activeRelay();
 const reminder=r?.phase==='choose'?relayChoice(r)+'。击破节点再换边。横扫直接觉醒；聚束拉过敌机，留在落点打金框可觉醒。':
  r?.phase==='cross'?'换到'+relayDir(r.targetSide)+'的箭头区，然后稍作停留。不需要按技能。':
  m?.act==='pair'?'先破一面连镜，再换边击破另一面。超时会复原，但下一次会给你更多时间。':
  m?.act==='choose'?'打左镜可挡一次回声；打右镜后若躲过整组来袭，就能觉醒。':
  railCue()?'分轨先扫两边，再扫中线。看绿色箭头，先居中，再移向安全的一侧。':
  !$('operation').hidden?$('opHint').textContent:run.boss?$('hint').textContent:
  run.frame?.id==='lance'?'稳住半秒可蓄力穿甲，觉醒时横移也能穿透。':$('hint').textContent;
 overlay('暂停 / PAUSED','战斗暂停',reminder,[
  {label:'继续战斗',primary:true,action:resume},
  {label:'从头重开',action:()=>confirmPause(true)},
  {label:'退出到控制台',action:()=>confirmPause(false)}
 ]);
 accessPanel();
}
function confirmPause(again){
 overlay('暂停 / PAUSED',again?'确定从头重开？':'确定退出战斗？','本局分数和零件不会保存。',[
  {label:'取消，返回暂停',primary:true,action:pausePanel},
  {label:again?'确认重开':'确认退出',action:again?()=>begin(launchMode):showMenu}
 ],'confirmPause');
}
function resume(){if(state!=='paused')return;initAudio();hideDialog();setState('run');cv.focus({preventScroll:true});}
const modData=[['hull','强化机壳','初始机体上限 +15'],['amp','换装导体','初始火力 +9%'],['cell','备用电芯','初始超载电量 +10%']];
function base(){
 overlay('本地成长 / WORKSHOP','整备舱','可用零件：'+fmt(profile.credits)+'。强化最多三级，裂隙与每日不计入。',[
  ...modData.map(([id,label,desc])=>{
   const n=profile.mods[id]||0,cost=16+13*n;
   return {label:label+' · '+n+'/3',desc:n===3?'已强化至上限':desc+'　/　'+cost+' 零件',disabled:n===3||profile.credits<cost,
    action:()=>{if(profile.credits<cost||profile.mods[id]!==n)return;profile.credits-=cost;profile.mods[id]=n+1;persist();base();}};
  }),
  {label:'机体涂装 · '+currentFinish().name,desc:'更换外观，不影响战力',paintPreview:currentFinish(),action:()=>paints()},
  {label:'返回',primary:true,action:closeMenu}
 ]);
}
function paints(confirmId=''){
 overlay('整备舱 / LIVERY','机体涂装','可用零件：'+fmt(profile.credits)+'。解锁一次，所有机体通用。'+(!quotaOK?'当前仅本次打开有效。':''),[
  ...finishes.map(f=>{
   const active=profile.paint===f.id,owned=profile.paints.includes(f.id),chosen=confirmId===f.id;
   const locked=!owned&&profile.credits<f.cost;
   const text=active?'已装备':owned?'换上涂装':locked?'还差 '+fmt(f.cost-profile.credits)+' 零件':chosen?'确认解锁，扣除 '+f.cost+' 零件':f.cost+' 零件 · 点击查看';
   return {label:f.name,desc:text,paintPreview:f,disabled:active||locked,action:()=>{
    if(!profile.paints.includes(f.id)){
     if(profile.credits<f.cost)return;
     if(!chosen){paints(f.id);return;}
     profile.credits-=f.cost;profile.paints.push(f.id);
    }
    profile.paint=f.id;persist();stamp=0;paints();
   }};
  }),
  {label:confirmId?'取消解锁':'返回整备舱',primary:true,action:confirmId?()=>paints():base}
 ]);
}
function records(){
 const board=profile.records.slice(0,8);
 const rows=board.map((r,i)=>{
  const mode=r.mode==='endless'?'无尽':r.mode==='daily'?'每日':r.mode==='rift'?(r.redline?'红线':'裂隙'):'战役';
  const route=r.mirror?' · '+protocolName(r.mirror.protocol)+(r.mirror.branch?' · '+branchName(r.mirror.branch):''):'';
  return (i+1)+'. '+fmt(r.score)+' 分 · '+mode+(r.won?'通关':'')+route+' · '+fmt(r.d)+' m';
 });
 if(rows.length){
  rows.push('','镜核首破：'+profile.mirrorLog.length+' / 4 种组合',...['echo','split'].map(k=>protocolName(k)+'　'+branchProgress(k)));
 }
 overlay('本地存档 / RECORDS','战斗记录',rows.length?rows.join('\n'):'还没有战斗记录，试一局就会在这里留下成绩。',[
  {label:'返回',primary:true,action:closeMenu}
 ]);
}

function guide(){
 overlay('飞行手册 / QUICK START','拆阵，再决定要不要追',
  '轻点战场选位，拖动微调。A / D 横移，按 S 或点中线跳过门。自动射击，Esc 暂停。\n'+
  '战役与裂隙开场会有接力节点。击破一边，沿箭头换到另一边。横扫直接觉醒；聚束要留在落点射掉金框才觉醒。\n'+
  '红菱越线就扣血。先打紫色信标，再清受保护的目标。F 破阵，命中 4 段就能修复并觉醒；空格超载可以消除红区。\n'+
  '分岔可选补给，或付 18 机体和 28% 电量接战。全拦反扑可修复 12 点并再次觉醒。\n'+
  '通过第二区可挑战零号回声。左镜能挡一次，右镜无伤可觉醒。追影谱闪开旧位置；分轨谱先居中再换翼。连镜出现时，破一面后限时换边。',
  [{label:'知道了',primary:true,action:closeMenu}]);
 accessPanel();
}

$('daily').onclick=dailyInfo;$('rift').onclick=riftHub;refreshDaily();refreshRift();
$('campaign').onclick=hangar;$('endless').onclick=()=>begin('endless');$('pause').onclick=pause;
$('base').onclick=base;$('records').onclick=records;$('guide').onclick=guide;
$('sound').onclick=()=>switchSound(!profile.sound);soundLabel();
const keys=new Set();
function loop(now){
 const dt=Math.min(.05,(now-last)/1000||0);last=now;
 if(document.hidden){requestAnimationFrame(loop);return;}
 if(state!=='paused'&&!reduce)menuT+=dt;
 if(state==='run'){const dx=Number(keys.has('ArrowRight')||keys.has('KeyD'))-Number(keys.has('ArrowLeft')||keys.has('KeyA'));if(dx)run.target=cap(run.target+dx*dt*4.25,-.99,.99);run.tick(dt);hud();}
 if(state==='cleared'&&(awaiting-=dt)<=0){if(run.phase==='won')end(true);else events('upgradePanel',{});}
 if(state!=='paused'){glow=Math.max(0,glow-dt);note=Math.max(0,note-dt);shock=Math.max(0,shock-dt*1.2);shake=Math.max(0,shake-dt*32);hitFlash=Math.max(0,hitFlash-dt*3.8);
  morph=cap(morph+(run?.wake&&!['menu','result'].includes(state)?7.5:-4.8)*dt,0,1);
  gold=Math.max(0,gold-dt*1.95);goldFX=goldFX.filter(f=>(f.life-=dt)>0);
  if(streakText&&(streakText.life-=dt)<=0)streakText=null;
  rings=rings.filter(p=>(p.life-=dt)>0);
  for(const p of debris){p.x+=p.vx*dt;p.y+=p.vy*dt;p.vy+=165*dt;p.a+=p.spin*dt;}
  debris=debris.filter(p=>(p.life-=dt)>0);
  for(const p of particles){p.life-=dt;p.x+=p.vx*dt;p.y+=p.vy*dt;p.vy+=110*dt;}
  particles=particles.filter(p=>p.life>0);for(const p of floaters){if(!reduce)p.y-=27*dt;p.life-=dt;}floaters=floaters.filter(p=>p.life>0);for(const a of arcFX)a.life-=dt;arcFX=arcFX.filter(a=>a.life>0);
 }
 if(state!=='menu')$('notice').style.opacity=String(Math.min(1,note*2.8));
 const sleeping=state==='paused'||state==='upgrade'||state==='result';
 // No redraw under static modals. Downsample an idle hangar, never gameplay.
 if(!stamp||(!sleeping&&(state!=='menu'||now-stamp>=(reduce?500:32)))){
  draw(menuT);stamp=now;
 }
 requestAnimationFrame(loop);
}
$('best').textContent=fmt(Math.max(0,...profile.records.map(a=>a.score)));requestAnimationFrame(loop);

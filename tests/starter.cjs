'use strict';
// Live-rule player scripts over the first 45 seconds. Steering is rate-limited
// and skills are pressed normally. Timings are not estimates of human retention.
// node tests/starter.cjs [seed count] [git revision or -] [campaign|rift|redline]
const assert=require('node:assert/strict');
const fs=require('node:fs'), vm=require('node:vm'), cp=require('node:child_process');
const {createHash}=require('node:crypto');
const rounds=Number(process.argv[2]||36),revision=process.argv[3];
const mode=process.argv[4]||'campaign';assert(['campaign','rift','redline'].includes(mode));
assert(Number.isSafeInteger(rounds)&&rounds>=1&&rounds<=2000);
const source=revision&&revision!=='-'?cp.execFileSync('git',['show',revision+':dist/engine.js']):fs.readFileSync(require('node:path').resolve(__dirname,'../dist/engine.js'));
const mod={exports:{}};vm.runInNewContext(source.toString(),{module:mod});
const {Run,frames,cap}=mod.exports;
const policies=['idle','sweepBlind','slowBlind','rookie','active','risk','wantSweep','wantPull','noSwitch','abandonLanding','newcomerSweep','newcomerPull'];
const combat=new Set(['scout','tank','dash']);
const gateOrder=['shield','wing','power','rate','charge','tempo','risk'];
function mix(n){n=Math.imul(n^(n>>>16),0x7feb352d);n=Math.imul(n^(n>>>15),0x846ca68b);return (n^(n>>>16))>>>0;}
function flight(i,policy,mode='campaign'){
 const seed=mix(i+8121), frame=frames[i%3].id, hz=[30,60,120][Math.floor(i/3)%3],dt=1/hz;
 const novice=policy==='rookie'||policy.startsWith('newcomer');
 const speed=novice?2.65:4.25;
 const reaction=novice?.42:/Blind$/.test(policy)?.24:.13;
 const knowsRelay=['wantSweep','wantPull','noSwitch','abandonLanding','newcomerSweep','newcomerPull'].includes(policy);
 const desired=policy.endsWith('Pull')||policy==='abandonLanding'?'pull':'sweep';
 const ev=[];
 const r=new Run(mode==='redline'?'rift':mode,{},(k,e)=>{
  if(k==='fire'||k==='hit'||k==='finisherHit')return;
  ev.push([k,r.sim,{kind:e?.kind,mode:e?.mode??r.relay?.kind,hits:Array.isArray(e?.hits)?e.hits.length:e?.hits,pulled:Array.isArray(e?.pulled)?e.pulled.length:e?.pulled,reason:e?.reason,
   round:e?.round,spareCharge:e?.charge,targetSide:e?.targetSide??r.relay?.targetSide,hp:r.hp,charge:r.charge,score:r.score}]);
 },seed,0,frame,{pressure:mode==='redline'?'redline':'standard'});
 let watch=0,samples=0,aim=-.5;
 for(let n=0;n<45*hz&&r.phase==='run';n++){
  if(policy!=='idle'&&r.sim>=watch){
   watch=r.sim+reaction;
   const live=r.objs.filter(o=>o.hp>0&&o.z<86);
   const objectives=live.filter(o=>o.objective&&!(o.link?.hp>0)).sort((a,b)=>a.z-b.z);
   const near=live.filter(o=>combat.has(o.type)).sort((a,b)=>a.z-b.z)[0];
   const gate=r.objs.find(o=>o.type==='gate'&&o.z<12);
   const noise=(mix(seed+(++samples))/4294967296-.5)*(novice?.25:0);
   const relay=r.relay, node=knowsRelay&&relay?.phase==='choose'?
     live.find(o=>o.type==='relayNode'&&(o.mode||o.kind)===desired):null;
   const routeCommitted=knowsRelay&&relay?.phase==='cross';
   const landing=knowsRelay&&['burst','pull','collect','finish','chase'].includes(relay?.phase)&&relay.kind==='pull';
   if(/Blind$/.test(policy)){
    aim=Math.floor(r.sim/(policy==='slowBlind'?1.1:.60))%2?-.80:.80;
   }else if(node){
    aim=node.x;
   }else if(routeCommitted){
    aim=(policy==='noSwitch'?relay.originSide:relay.targetSide)*.78;
   }else if(landing){
    aim=relay.targetSide*(policy==='abandonLanding'?-.78:.78);
   }else if(r.boss){
    const warnings=r.objs.filter(w=>w.type==='blast'&&w.hp>0&&w.armed+w.z/34<.77);
    let cost=Infinity;
    for(let j=-12;j<=12;j++){const x=j*.08,d=Math.abs(x-r.boss.x)+.07*Math.abs(r.x-x);
      if(d<cost&&warnings.every(w=>Math.abs(x-w.x)>w.width+.08)){cost=d;aim=x;}}
   }else if(gate&&(!objectives.length||objectives[0].z>12||novice)){
    const left=gate.opts[0],right=gate.opts[1];
    if(gate.fork)aim=(left.fork===(policy==='risk'?'risk':'safe')?-.55:.55);
    else aim=(novice?noise<0:gateOrder.indexOf(left.id)<gateOrder.indexOf(right.id))?-.50:.50;
   }else if(!novice&&objectives.length)aim=objectives[0].x;
   else if(near)aim=near.x;
   if(!node&&!routeCommitted&&!landing)aim=cap(aim+noise,-.99,.99);
   if(!node&&!routeCommitted&&!landing){
    if(/Blind$/.test(policy)||novice&&samples%4===0){
      if(r.momentum>=100)r.finisher();if(r.charge>=99.99)r.pulse();
    }else if(!novice){
      if (r.momentum>=100&&live.length>=4)r.finisher();
      if (r.charge>=99.99&&(r.boss&&r.boss.shield<=0||objectives.some(o=>o.z<=22)))r.pulse();
    }
   }
  }
  if(policy!=='idle')r.target+=cap(aim-r.target,-speed*dt,speed*dt);
  if(r.phase==='run')r.tick(dt);
  assert(Number.isFinite(r.hp+r.score+r.time+r.charge)&&r.hp>=0&&r.hp<=r.hpMax,policy+' finite controls');
 }
 return {ev,policy,desired,frame,hz,seed,time:r.sim,phase:r.phase,hp:r.hp};
}
const rows=[];
for(let i=0;i<rounds;i++)for(const p of policies)rows.push(flight(i,p,mode));
for(const p of ['idle','wantSweep','wantPull','abandonLanding'])assert.deepEqual(flight(2,p,mode),flight(2,p,mode),'seed repeat');
const median=a=>a.length?Math.round(a.slice().sort((x,y)=>x-y)[a.length>>1]*100)/100:null;
const quantile=(a,q)=>a.length?Math.round(a.slice().sort((x,y)=>x-y)[Math.ceil(a.length*q)-1]*100)/100:null;
const pick=(r,k)=>r.ev.find(e=>e[0]===k);
const split=(p)=>{
 const g=rows.filter(r=>r.policy===p);
 const time=(k)=>g.map(r=>pick(r,k)?.[1]).filter(t=>t!==undefined);
 const within=(k,t)=>time(k).filter(sec=>sec<=t).length;
 const bursts=g.flatMap(r=>r.ev.filter(e=>e[0]==='relayBurst'));
 const firstBursts=bursts.filter(e=>e[2].round===1);
 const firstFinishes=g.flatMap(r=>r.ev.filter(e=>e[0]==='relayFinish'&&e[2].round===1));
 const grouped=bursts.map(e=>e[2].kind||e[2].mode);
 return {n:g.length,opened:time('relayOpen').length,armed:time('relayArmed').length,followMisses:time('relayFollowMiss').length,
  triggered:bursts.length,firstBursts:firstBursts.length,firstCorrect:firstBursts.filter(e=>(e[2].kind||e[2].mode)===g[0].desired).length,
  finishedFirst:firstFinishes.length,finished:time('relayFinish').length,finishAt:median(time('relayFinish')),endedLate:time('relayMiss').length,desired:grouped.filter((v)=>v===g[0].desired).length,chosenKinds:[...new Set(grouped)],
  relayOpenAt:median(time('relayOpen')), relayAt:median(time('relayBurst')), relayP90:quantile(time('relayBurst'),.90),
  medianHits:median(bursts.map(e=>e[2].hits).filter(Number.isFinite)), medianPull:median(bursts.map(e=>e[2].pulled).filter(Number.isFinite)),
  medianChargeBurst:median(firstBursts.map(e=>e[2].spareCharge).filter(Number.isFinite)),firstPulse:median(time('pulse')),
  firstSkillReady:median(time('ready')), firstAwake:median(time('awaken')), awakeBy10s:within('awaken',10),
  tookDamageBy20s:within('hurt',20), lost:g.filter(r=>r.phase==='lost').length,endMedianHP:median(g.map(r=>r.hp))};
};
const summary=Object.fromEntries(policies.map(p=>[p,split(p)]));
// Daily is not a teaching mode.
for(let i=0;i<3;i++){
 const daily=flight(i,'newcomerPull','daily');
 assert(daily.ev.every(e=>!e[0].startsWith('relay')),'Daily must not include the starter relay');
}
if(summary.active.opened){
 assert.equal(summary.idle.triggered,0,'parked play must never trigger a moving relay');
 assert.equal(summary.noSwitch.triggered,0,'arming and waiting is not victory');
 for(const p of ['wantSweep','wantPull'])assert(summary[p].firstCorrect>=rounds*.75,p+' first circuit should be intentional/reachable');
}
console.log(JSON.stringify({engineSHA256:createHash('sha256').update(source).digest('hex'),rounds,mode,summary},null,2));

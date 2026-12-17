'use strict';
// Adversarial small fixtures; these are not player routes or retention tests.
const assert=require('node:assert/strict');
const {Run,riftMedals}=require(process.argv[2]||'../dist/engine.js');
const logRun=(options={})=>{
 const ev=[];
 const r=new Run(options.mode||'campaign',{},(type,p)=>ev.push([type,{...p}]),16,0,options.frame||'wing',options);
 return {r,ev};
};
const ids=a=>a.map(o=>o.id);
const live=(r,type)=>r.objs.filter(o=>o.type===type&&o.hp>0);
const seal=(r,side)=>live(r,'mirrorSeal').find(o=>o.side===side);
const breakWithTestDamage=(r,e)=>r.hit(e,20000);
function fastBoss(r) {
 r.objs=[];r.bolts=[];r.gun=999;r.spawnBoss();
 r.boss.volley=999;r.boss.shield=0;
 return r.boss;
}
function finalStage(r,finale='mirror'){
 for(let i=0;i<2;i++){
  const b=fastBoss(r);breakWithTestDamage(r,b);b.shield=0;breakWithTestDamage(r,b);
  assert.equal(r.phase,'upgrade');
  const option=r.choices()[0].id, route=r.routeChoices()[0]?.id;
  const prev=r.riftPath?.slice();
  assert.deepEqual(ids(r.finaleChoices()).sort(),i===0?[]:['classic','mirror']);
  assert(!r.upgrade(option,route,i===0?'mirror':'invalid'));
  assert.equal(r.stage,i);assert.deepEqual(r.riftPath,prev);
  assert(r.upgrade(option,route,i===1?finale:undefined));
 }
 assert.equal(r.stage,2);
}
for(const mode of ['campaign','rift']){
 const {r,ev}=logRun({mode,mirrorProtocol:'echo'});finalStage(r);
 r.bolts=[{x:0,z:4}];r.spawnBoss();assert.equal(r.bolts.length,0);
 assert(r.boss.mirror.readTime>=1.2,'do not let the previous encounter select for the player');
 const young=r.boss;
 breakWithTestDamage(r,seal(r,-1));assert.equal(young.mirror.act,'choose');
 r.charge=100;r.momentum=100;
 assert(!r.pulse()&&!r.finisher(),'read time protects against early area skills');
 assert.equal(r.charge,100);
 const b=fastBoss(r),m=b.mirror;
 m.readTime=0;
 assert.equal(b.signature,'mirror');assert.equal(m.act,'choose');assert(m.locked);
 assert(seal(r,-1)&&seal(r,1));
 const max=b.hp;
 r.hit(b,5000);r.hit(b,5000,{finisher:true});assert.equal(b.hp,max);
 r.x=r.target=.60;r.charge=100;assert(r.pulse());
 assert.equal(b.hp,max,'pulse cannot hit core that was locked when pressed');
 assert.equal(m.branch,'bold','pulse chooses nearer mirror');
 assert.equal(m.act,'hunt');assert(!m.locked);assert.equal(live(r,'mirrorSeal').length,0);
 assert(ev.some(([k,p])=>k==='mirrorShift'&&p.branch==='bold'));
 breakWithTestDamage(r,b);
 assert.equal(b.hp,b.max*.54);
 assert.equal(b.phase,0,'phase cannot skip the first echo');
 assert.equal(m.huntResolved,false);assert(live(r,'blast').length>=1);
 r.charge=100;assert(r.pulse());
 assert(m.huntResolved,'cancelling an issued echo is legitimate counterplay');
 if(b.phase===0)breakWithTestDamage(r,b);
 assert.equal(b.hp,b.max*.54);assert.equal(b.phase,1);assert.equal(m.act,'pair');assert(m.locked);
 assert.equal(live(r,'mirrorSeal').length,2);
 const before=b.hp;r.hit(b,20000,{awake:true,pierce:true});assert.equal(b.hp,before);
 r.charge=100;assert(r.pulse());assert.equal(b.hp,before);assert.equal(live(r,'mirrorSeal').length,2);
 const score=r.score;
 r.x=r.target=-.6;breakWithTestDamage(r,seal(r,-1));
 const rightHP=seal(r,1).hp;
 breakWithTestDamage(r,seal(r,1));assert.equal(seal(r,1).hp,rightHP,'second seal is invulnerable until actual lateral movement');
 r.charge=100;assert(r.pulse());assert.equal(seal(r,1).hp,rightHP,'pulse cannot fake second-side turn');
 const window=m.breakTime;assert(window>=3.5&&window<=5.5);
 b.volley=999;r.gun=999;
 for(let i=0;i<(window+.2)*60;i++)r.tick(1/60);
 assert.equal(m.pairRetries,1);
 const restored=seal(r,-1);assert(restored&&restored.hp>0&&restored.hp<restored.max);
 assert.equal(r.score,score+180);
 const energy=r.charge,momentum=r.momentum;
 breakWithTestDamage(r,restored);
 assert(m.breakTime>window);
 assert.equal(r.score,score+180,'cannot farm more score from reformed seal');
 assert.equal(r.charge,energy,'cannot farm more energy from reformed seal');
 assert.equal(r.momentum,momentum,'cannot farm more momentum from reformed seal');
 assert(ev.some(([k,p])=>k==='mirrorSeal'&&p.reason==='restored'));
 r.x=r.target=.6;breakWithTestDamage(r,seal(r,1));
 assert.equal(m.act,'final');assert(!m.locked);assert(b.open>2);assert.equal(live(r,'blast').length,0);
 breakWithTestDamage(r,b);assert.equal(b.hp,1);assert.equal(r.phase,'run');
 assert(!m.finalResolved);assert(live(r,'blast').length>0,'a fast attack still sees the final echo');
 r.charge=100;assert(r.pulse());assert(m.finalResolved);
 if(r.phase==='run')breakWithTestDamage(r,b);
 assert.equal(r.phase,'won');assert.equal(r.bosses,3);
 assert.deepEqual({id:r.finaleResult.id,branch:r.finaleResult.branch,pairRetries:r.finaleResult.pairRetries,seals:r.finaleResult.seals},{id:'mirror',branch:'bold',pairRetries:1,seals:3});
 assert.equal(ev.filter(([k])=>k==='won').length,1);
 assert(!riftMedals(r).some(o=>o.id==='mirrorRelay'),'retry or campaign must never unlock the Rift module');
 const t=r.sim;r.tick(1/60);assert.equal(r.sim,t);assert(!r.pulse()&&!r.finisher());
}
{
 const {r}=logRun();finalStage(r,'classic');
 assert.equal(fastBoss(r).signature,undefined);assert.equal(live(r,'mirrorSeal').length,0);
}
let patterns=0;
for(const side of [-1,1]){
 const {r,ev}=logRun({mirrorProtocol:'echo'});finalStage(r);const b=fastBoss(r);b.mirror.readTime=0;
 breakWithTestDamage(r,seal(r,side));
 assert.equal(b.mirror.branch,side<0?'calm':'bold');
 assert.equal(b.open,side<0?1.45:2.45);
 b.mirror.trails=Array(16).fill(-.72);r.x=.92;b.step=0;r.volley(b);
 assert.equal(live(r,'blast').length,side<0?1:2);
 assert.equal(live(r,'blast')[0].x,-.72,'warning originates from past sampled position, not current');
 // Branch-specific payoffs must be mechanically distinct, not only UI copy.
 const warnings=live(r,'blast');
 const hp=r.hp;
 if(side<0){
  r.x=r.target=warnings[0].x;warnings[0].z=.05;warnings[0].armed=0;r.tick(1/60);
  assert.equal(r.hp,hp,'left mirror absorbs exactly one otherwise damaging echo');
  assert(!b.mirror.reflectReady);assert(b.mirror.huntResolved);
  assert(ev.some(([k,p])=>k==='mirrorPrize'&&p.title.includes('挡击')));
  r.volley(b);const w=live(r,'blast')[0];r.x=r.target=w.x;w.z=.05;w.armed=0;r.tick(1/60);
  assert(r.hp<hp,'second echo after protection is spent deals damage');
 } else {
  r.x=r.target=.07;
  for(const w of warnings){w.z=.05;w.armed=0;}
  r.tick(1/60);r.tick(1/60);assert(b.mirror.huntResolved);
  assert.equal(r.hp,hp);
  assert(r.wake,'right mirror rewards safely clearing multiple lanes with a real wake buff');
 }
 breakWithTestDamage(r,b);
 r.x=r.target=-.6;breakWithTestDamage(r,seal(r,-1));
 r.x=r.target=.6;breakWithTestDamage(r,seal(r,1));assert(!b.mirror.locked);
 for(let step=0;step<8;step++)for(const record of [-.98,-.5,-.05,0,.11,.58,.99]){
  r.objs=[b];b.mirror.trails=Array.from({length:24},(_,j)=>j<12?-record:record);
  b.step=step;r.volley(b);
  const warnings=live(r,'blast');assert(warnings.length>=1&&warnings.length<=3);
  assert(warnings.every(o=>o.windup>=.76));patterns++;
  const hitTime=Math.min(...warnings.map(o=>o.windup+o.z/34));
  for(const start of [-.97,-.55,0,.55,.97]){
   const safe=Array.from({length:199},(_,i)=>-.99+i/100).some(x=>
    Math.abs(x-start)<(hitTime-.42)*2.65-.08&&warnings.every(o=>Math.abs(x-o.x)>o.width+.08));
   assert(safe,JSON.stringify({side,step,record,start}));
  }
 }
}
{
 const {r,ev}=logRun();
 r.levelTime=10.8;r.objs=[];r.spawnGate(22.9);r.gun=100;
 assert(!r.revealFork());assert(r.forkPending);
 for(let i=0;i<120&&!r.fork;i++)r.tick(1/60);
 assert(r.fork,'deferred fork must appear after passing the conflicting gate');
 assert(r.objs.every(o=>o===r.fork||o.type!=='gate'||Math.abs(o.z-r.fork.z)>=23.9));
 const risk=r.fork.opts.find(o=>o.fork==='risk');
 r.hp=18;r.charge=40;assert(!r.canAffordFork(risk));
 r.apply(risk);assert(!r.counter);assert.equal(r.hp,32);
 assert(ev.some(([k])=>k==='forkBlocked'));
 assert(ev.some(([k,p])=>k==='forkBlocked'&&p.reason==='hull'));
 r.hp=63;r.charge=27;r.apply(risk);
 assert(!r.counter);assert.equal(r.hp,77);assert.equal(r.charge,55);
 assert(ev.some(([k,p])=>k==='forkBlocked'&&p.reason==='charge'));
 r.hp=19;r.charge=28;assert(r.canAffordFork(risk));r.apply(risk);assert.equal(r.hp,1);assert.equal(r.charge,0);assert(r.counter);
 r.awaken('chain',3.55);r.awaken('clutch',2.65);assert.equal(r.wake.clutchLeft,2.65);
 r.gun=0;r.tick(1/60);
 assert(Math.abs(r.gun-(.184/r.rate-1/60))<1e-9,'reflex buff should change cadence during existing wake');
}
{
 const {r}=logRun({mode:'rift'});finalStage(r);const b=fastBoss(r);b.mirror.readTime=0;
 r.x=r.target=-.6;breakWithTestDamage(r,seal(r,-1));
 breakWithTestDamage(r,b);r.charge=100;r.pulse();
 if(b.phase===0)breakWithTestDamage(r,b);
 breakWithTestDamage(r,seal(r,-1));r.x=r.target=.6;breakWithTestDamage(r,seal(r,1));
 breakWithTestDamage(r,b);r.charge=100;r.pulse();
 if(r.phase==='run')breakWithTestDamage(r,b);
 assert.equal(r.phase,'won');assert.equal(b.mirror.pairRetries,0);
 assert(riftMedals(r).some(o=>o.id==='mirrorRelay'));
 assert(!riftMedals(r,{badges:{mirrorRelay:12}}).some(o=>o.id==='mirrorRelay'));
}
const weaveParity=[];
for(const hz of [30,60,120]){
 const dt=1/hz;
 const {r,ev}=logRun({mode:'rift',sidegrade:'weave'});
 r.objs=[];r.gun=50;r.x=r.target=.7;
 for(const x of [.7,.6,.5,-.7,-.6,-.5])r.objs.push({type:'scout',x,base:x,z:47,hp:58,max:58,uid:++r.uid});
 r.momentum=100;assert(r.finisher());
 for(let i=0;i<1.1*hz;i++)r.tick(dt);
 const reward=r.score;
 assert.deepEqual(ev.filter(([k])=>k==='finisherHit').map(([,p])=>Math.sign(p.b.x)),[1,-1,1,-1,1,-1]);
 ev.length=0;
 const b=fastBoss(r);r.momentum=100;assert(r.finisher());b.hp=b.max=4000;
 for(let i=0;i<1.7*hz;i++)r.tick(dt);
 const bossHits=ev.filter(([k,p])=>k==='finisherHit'&&p.boss).length;
 assert.equal(bossHits,2,'weave should not be the best boss burst');
 weaveParity.push([reward,r.tactics.finishStreaks,bossHits,4000-b.hp]);
}
assert.deepEqual(weaveParity[0],weaveParity[1]);
assert.deepEqual(weaveParity[0],weaveParity[2]);

// The same draft/sector that is previewed must actually select the warning protocol.
for(const mode of ['campaign','rift']){
 const {r}=logRun({mode});
 const first=fastBoss(r);breakWithTestDamage(r,first);first.shield=0;breakWithTestDamage(r,first);
 assert(r.upgrade(r.choices()[0].id,r.routeChoices()[0]?.id));
 const second=fastBoss(r);breakWithTestDamage(r,second);second.shield=0;breakWithTestDamage(r,second);
 if(mode==='campaign'){
  assert.equal(r.finaleChoices(undefined,'stagger').find(x=>x.id==='mirror').protocol,'split');
  assert.equal(r.finaleChoices(undefined,'swivel').find(x=>x.id==='mirror').protocol,'echo');
 }else{
  for(const route of r.routeChoices()){
   const should=['iron','toll','echo'].includes(route.id)?'split':'echo';
   assert.equal(r.finaleChoices(route.id,'stagger').find(x=>x.id==='mirror').protocol,should);
   assert.equal(r.finaleChoices(route.id,'swivel').find(x=>x.id==='mirror').protocol,should);
  }
 }
 const route=r.routeChoices()[0]?.id;
 const preview=r.finaleChoices(route,'stagger').find(x=>x.id==='mirror');
 assert(r.upgrade('stagger',route,'mirror'));
 assert.equal(fastBoss(r).mirror.protocol,preview.protocol);
}
function move(r,until,x,delay=0){
 const dt=1/60;
 for(let t=0;t<until;t+=dt){
  if(t>=delay)r.target+=Math.max(-2.65*dt,Math.min(2.65*dt,x-r.target));
  r.tick(dt);
 }
}
for(const stage of ['hunt','final'])for(const side of [-1,1])for(const start of [-.96,0,.96]){
 const {r,ev}=logRun({mirrorProtocol:'split'});
 finalStage(r);const boss=fastBoss(r),m=boss.mirror;
 assert.equal(m.protocol,'split');m.readTime=0;
 breakWithTestDamage(r,seal(r,side));
 // Starting pose is a fixture. From here the actual two-step warning/dodge path
 // uses finite steering and 420 ms reaction per independently signalled beat.
 if(stage==='final'){
  m.huntResolved=true;breakWithTestDamage(r,boss);
  r.x=r.target=-.60;breakWithTestDamage(r,seal(r,-1));
  r.x=r.target=.60;breakWithTestDamage(r,seal(r,1));
 }
 assert.equal(m.act,stage);r.x=r.target=start;
 const hp=r.hp,targetAct=stage==='hunt'?'huntResolved':'finalResolved';
 r.volley(boss);assert.equal(m.railBeat,1);
 const first=live(r,'blast');assert.equal(first.length,2);
 assert(first.every(w=>w.kind==='rail-edge'&&Math.abs(w.x)>.6));
 move(r,1.48,0,.42);
 assert.equal(m.railBeat,2);assert.equal(boss.open,0);
 assert(!m[targetAct],'first sweep must not resolve the full rail sequence');
 assert.equal(r.hp,hp,'outer sweep can be avoided from left, center and right');
 const second=live(r,'blast'),sideX=second.find(w=>w.kind==='rail-edge')?.x??0;
 assert(second.some(w=>w.kind==='rail-center'&&w.x===0));
 assert.equal(second.length,stage==='final'&&side===1?2:1);
 move(r,1.5,sideX>0?-.74:.74,.42);
 assert.equal(r.hp,hp,'second sweep is avoidable after an independent reaction');
 assert(m[targetAct]);assert(boss.open>0);
 if(side===1)assert(ev.some(([k])=>k==='mirrorPrize'));
}
{
 const {r}=logRun({mirrorProtocol:'split'});finalStage(r);
 const b=fastBoss(r);b.mirror.readTime=0;breakWithTestDamage(r,seal(r,-1));
 r.volley(b);r.charge=100;assert(r.pulse());assert(b.mirror.huntResolved);
 assert.equal(b.mirror.railBeat,0);assert(!b.mirror.railPending);
 assert(!live(r,'blast').length,'pulse neutralizes the pending second beat too');
}
for(const hz of [30,60,120]){
 const {r,ev}=logRun({frame:'lance',mirrorProtocol:'echo'});finalStage(r);
 const b=fastBoss(r);b.mirror.readTime=0;breakWithTestDamage(r,seal(r,-1));
 b.mirror.huntResolved=true;breakWithTestDamage(r,b);b.volley=0;r.x=r.target=0;
 const s=r.score,hp=r.hp,dt=1/hz;
 for(let i=0;i<60*hz;i++){
  const close=live(r,'blast').filter(o=>o.armed+o.z/34<.55);
  const near=close.find(o=>Math.abs(o.x)<.30);
  const aim=near?[near.x+near.width+.065,near.x-near.width-.065].find(x=>Math.abs(x)<.39&&close.every(o=>Math.abs(x-o.x)>o.width+.025))??0:0;
  r.target+=Math.max(-4.25*dt,Math.min(4.25*dt,aim-r.target));r.tick(dt);
 }
 assert.equal(b.mirror.act,'pair');assert(r.dodges>10);assert.equal(r.hp,hp);
 assert.equal(r.score,s+3*125,'locked-phase grazing must not farm score without limit');
 assert(ev.filter(([k,p])=>k==='graze'&&p.grazePoints===0).length>10,'later grazes retain their feedback');
}
console.log('Mirror rules passed: '+patterns+' sampled warning layouts; two warning protocols; reachable two-beat dodges; locked core; pair restore; anti-farm; clean finish; 30/60/120 Hz weave and anti-farm parity; V5 fork/reflex fixes.');

'use strict';
// Rule fixtures: precise boundaries and deliberate misses, not live win claims.
// Run tests/starter.cjs for full-input pilot samples.
const assert=require('node:assert/strict');
const {Run,cap}=require(process.argv[2]||'../dist/engine.js');
function setup(mode='campaign',hz=60){
 const events=[];
 const r=new Run(mode,{},(k,e)=>events.push([k,{...e}]),13,0,'wing');
 const dt=1/hz;
 r.objs=[];r.bolts=[];r.gateAt=999;r.waveAt=999;r.opIndex=3;r.gun=999;
 const step=(sec,x=r.target,rate=4.25)=>{
  for(let n=0;n<Math.round(sec*hz);n++){
   r.target+=cap(x-r.target,-rate*dt,rate*dt);
   r.tick(dt);
  }
 };
 return {r,events,step,dt};
}
const node=(r,k)=>r.objs.find(o=>o.type==='relayNode'&&o.mode===k&&o.hp>0);
const liveShot=(r,side)=>({auto:true,born:r.sim,origin:side*.59});
const kill=(r,e,shot)=>r.hit(e,2000,shot);
function open(f){
 f.step(2.50,0);assert(!f.r.relay);
 f.step(.09,0);assert.equal(f.r.relay.phase,'choose');
 assert(node(f.r,'sweep')&&node(f.r,'pull'));
}
function arm(f,k){
 const {r,step}=f,n=node(r,k),x=n.x;
 step(1.43,x);
 assert(r.relay.aimSide===n.side);
 kill(r,n,liveShot(r,n.side));
 assert.equal(r.relay.phase,'cross');
 assert.equal(r.relay.kind,k);
}
function go(f){
 const {r,step}=f,toward=r.relay.targetSide*.78;
 step(.75,toward,2.65);
 assert.equal(r.tactics.relayBursts,1,'ordinary steering reaches the pad within the indicated time');
}
for(const hz of [30,60,120]){
 const f=setup('campaign',hz), {r,step,events}=f;
 open(f);const n=node(r,'sweep'), bornBefore=r.relay.liveAt-.01;
 r.x=r.target=n.x;
 const hp=n.hp;
 kill(r,n,liveShot(r,n.side));assert.equal(n.hp,hp,'read time guards against early selected weapons');
 step(.72,n.x);assert(r.relay.readLeft<=0);
 for(const shot of [{pulse:true},{finisher:true},{auto:true,born:bornBefore,origin:n.x},{auto:true,born:r.sim,origin:-n.x}])
  kill(r,n,shot);
 assert.equal(n.hp,hp,'F, Space, pre-encounter bolts and incorrectly fired bolts cannot arm a node');
 kill(r,n,liveShot(r,n.side));assert(n.hp>=1,'must deliberately hold same side before the last point breaks');
 step(.65,n.x);kill(r,n,liveShot(r,n.side));assert.equal(r.relay.kind,'sweep');
 const opposite=r.relay.targetSide;
 // Edge touch or center movement is insufficient. Need .18 seconds held at landing.
 r.x=r.target=opposite*.78;step(.13,opposite*.78);
 assert.equal(r.tactics.relayBursts,0);r.x=r.target=0;step(.06,0);assert.equal(r.relay.land,0);
 const hull=r.hp;
 for(const x of [-.6,.05,.6])r.objs.push({type:'scout',x,base:x,z:43,hp:28,max:28,uid:++r.uid});
 go(f);assert.equal(r.hp,hull);
 assert.equal(r.tactics.sweepBursts,1);assert.equal(r.tactics.pullBursts,0);
 assert.equal(r.wake.cause,'relaySweep');
 assert(events.some(([k,e])=>k==='relayBurst'&&e.hits.length>=2),'sweep damages actual objects rather than only triggering VFX');
 step(3,opposite*.78);assert.equal(r.tactics.relayBursts,1,'lingering cannot repeat a burst');
}
for(const hz of [30,60,120]){
 const f=setup('rift',hz),{r,step,events}=f;
 open(f);arm(f,'pull');
 for(const [i,x] of [-.73,-.36,0,.32,.76].entries())r.objs.push({type:'scout',x,base:x,z:42+i*2,hp:26,max:26,uid:++r.uid});
 r.charge=17;
 go(f);
 assert(r.charge>=41&&r.charge<44,'gather grants its resource without waiting for a kill');
 assert(!r.wake,'gather does not grant the final payoff before follow-up');
 assert(r.relay.follow);
 const mark=r.objs.filter(o=>o.relayMark===r.relay.id&&o.hp>0);
 assert(mark.length>=4);
 const need=r.relay.follow.need;
 const toward=r.relay.targetSide*.66;
 const pre=r.relay.follow.hits;
 kill(r,mark[0],{pulse:true});
 r.x=r.target=-toward;
 kill(r,mark[1],liveShot(r,-r.relay.targetSide));
 assert.equal(r.relay.follow.hits,pre,'only ordinary hits dealt from the correct side can finish the gather');
 r.x=r.target=toward;
 for(const m of mark.slice(2,2+need))kill(r,m,liveShot(r,r.relay.targetSide));
 assert.equal(r.tactics.relayFollows,1);assert.equal(r.wake.cause,'relayPull');
 assert(events.some(([k,e])=>k==='relayFinish'&&e.need===need&&e.hits>=need));
 step(3,toward);assert.equal(r.tactics.relayFollows,1);
}
{
 const f=setup(),{r,step,events}=f;
 open(f);arm(f,'sweep');
 step(2.30,r.relay.originSide*.60);
 assert.equal(r.tactics.relayBursts,0);
 assert(events.some(([k,e])=>k==='relayMiss'&&e.reason==='stayed'));
 assert.equal(r.relay,null);assert(!r.wake);
 r.levelTime=17.98;r.forkUsed=true;step(.10,0);
 assert.equal(r.relay.round,2);
 assert.equal(node(r,'sweep').side,1);assert.equal(node(r,'pull').side,-1);
}
{
 const f=setup(),{r,step,events}=f;
 open(f);arm(f,'pull');
 r.charge=10;go(f);
 assert(r.relay.follow&&r.charge>=34);
 // Stand safely away and let the marked-pack window expire.
 const side=r.relay.targetSide;step(2.55,-side*.78);
 assert.equal(r.tactics.relayFollows,0);assert(!r.wake);
 assert(events.some(([k])=>k==='relayFollowMiss'),'gathering but not finishing must have distinct feedback');
}
for(const mode of ['daily','endless']){
 const {r,step}=setup(mode);
 // The mode stays normal, without a tutorial opening or hidden relay objects.
 step(20,0);assert(!r.relay);assert(r.objs.every(o=>o.type!=='relayNode'));
}
console.log('Relay rules passed: read/arm gates, ordinary fire only, real crossing and short touches, lost window, both payoffs and retry sides at 30/60/120 Hz; Daily and endless stay unchanged.');

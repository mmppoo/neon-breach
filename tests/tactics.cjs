'use strict';
const assert=require('node:assert/strict');
const {Run,gates,cap}=require('../dist/engine.js');
const DEFS={
 wing:{kit:['fork','swivel'],good:['wing','rate','power','charge','risk','shield'],wounded:['shield','wing','charge','power','rate','risk']},
 lance:{kit:['bulwark','stagger'],good:['power','risk','rate','charge','shield','wing'],wounded:['shield','power','rate','charge','wing','risk']},
 reactor:{kit:['overclock','capacitor'],good:['charge','power','rate','wing','risk','shield'],wounded:['shield','charge','power','wing','rate','risk']}
};
// The substitute pilot uses the same finite lateral speed as keyboard play. Its decisions
// have a reaction interval, rather than teleporting to aim at a target every frame.
function fly({frame='wing',seed=1,policy='skilled',fps=60}={}){
 const r=new Run('campaign',{},()=>{},seed,0,frame);
 const plan=DEFS[frame];let previous=0,target=0,reactionAt=0;
 for(let i=0;i<fps*290;i++){
  if(r.phase==='won'||r.phase==='lost')break;
  if(r.phase==='upgrade'){
   assert(r.upgrade(plan.kit[r.stage]));
  }
  if(policy==='idle'){r.tick(1/fps);continue;}
  const danger=r.objs.filter(o=>o.type==='blast'&&o.hp>0);
  const active=r.objs.filter(o=>o.objective&&o.hp>0);
  const incoming=r.objs.filter(o=>o.type==='gate'&&o.z<12).sort((a,b)=>a.z-b.z)[0];
  if(r.time>reactionAt){
   reactionAt=r.time+.112;target=r.target;
   if(r.boss){
    let desired=r.boss.x;
    if(r.boss.relocate!==undefined)desired=r.boss.relocate;
    else desired+=cap((r.boss.x-previous)*2.3,-.25,.25);
    previous=r.boss.x;
    const close=danger.filter(o=>o.armed+o.z/34<.72);
    let cost=20;
    for(let j=-9;j<=9;j++){
     const x=j*.10;
     if(close.some(o=>Math.abs(o.x-x)<o.width+.091))continue;
     const d=Math.abs(x-desired)+.07*Math.abs(r.x-x);
     if(d<cost){cost=d;target=x;}
    }
   }else {
    const live=active.filter(o=>!(o.link?.hp>0));
    const dangerous=live.sort((a,b)=>(a.z-(a.type==='jammer'?12:0))-(b.z-(b.type==='jammer'?12:0)))[0];
    const ordinary=r.objs.filter(o=>['scout','tank','dash'].includes(o.type)).sort((a,b)=>a.z-b.z)[0];
    if(incoming&&(policy!=='ignoresThreats')&&(!dangerous||dangerous.z>10||policy==='nogates')) {
     const rank=policy==='forcepower'?['risk','power','rate','wing','charge','shield']:
       (r.hp<74?(r.hp<47?['shield','charge','power','wing','rate','risk']:plan.wounded):plan.good);
     target=policy==='nogates'?0:rank.indexOf(incoming.opts[0].id)<rank.indexOf(incoming.opts[1].id)?-.51:.51;
    }else if(dangerous&&policy!=='ignoresThreats'){
     if(dangerous.type==='breach'){
      // A good pilot leads modestly and uses a small dead zone instead of copying every jiggle.
      const follow=dangerous.base+.055*Math.sin((r.time+(dangerous.z/102))*2.4+dangerous.uid);
      target=frame==='lance'?Math.round(follow*10)/10:follow;
     }else target=dangerous.x;
    }else if(ordinary)target=ordinary.x;
   }
   if(r.charge>=99.99){
    if(r.boss&&r.boss.shield<=0){
     if(r.boss.phase===0||r.boss.hp>(frame==='reactor'?210:130)||r.hp<65||danger.some(o=>Math.abs(o.x-r.x)<o.width&&o.armed+o.z/34<.6))r.pulse();
    }
    else if(!r.boss&&(active.some(o=>o.z<24)&&(policy!=='ignoresThreats')||r.hp<45&&r.levelTime<30))r.pulse();
   }
  }
  r.target+=cap(target-r.target,-4.25/fps,4.25/fps);
  r.tick(1/fps);
  if(!Number.isFinite(r.score)||r.hp>r.hpMax||r.charge>100||r.hp<0)throw Error('bounds');
 }
 return {frame,seed,policy,phase:r.phase,k:r.kills,b:r.bosses,score:r.score,hp:Math.ceil(r.hp),sec:Math.round(r.time),...r.tactics};
}

// One action can be the right strategic move in one situation and wrong in another.
const make=(frame='wing')=>new Run('campaign',{},()=>{},1,0,frame);
for(const frame of Object.keys(DEFS)){
 const r=make(frame),base=r.charge;
 assert.equal(r.wing,frame==='wing'?3:1);
 const e=r.objs[0];
 r.x=0;assert.equal(r.gateOption(e),null);
 r.x=-.5;assert.equal(r.gateOption(e).id,'wing');
 r.x=.5;assert.equal(r.gateOption(e).id,'power');
 r.apply(gates[5]);
 assert.equal(r.power,1.5);assert.equal(r.hp,70);assert.equal(r.charge,base-30);
 r.phase='upgrade';assert(!r.upgrade('stagger'),'second draft cannot be picked prematurely');
 assert(r.upgrade(DEFS[frame].kit[0]));assert.equal(r.stage,1);
 assert(!r.perks[DEFS[frame].kit[1]],'picks are mutually exclusive');
}
{
 const r=make('lance');r.objs=[];
 for(let i=0;i<30;i++)r.tick(1/60);
 assert.equal(r.focus,1);
 r.target=.8;r.tick(1/20);assert(r.focus<.92,'lateral movement breaks piercing focus');
}
{
 const r=make();r.objs=[];r.spawnOperation('link');
 const [j,l]=r.objs;
 const hp=l.hp;r.hit(l,999);assert.equal(l.hp,hp,'a linked runner is protected even against wasted fire');
 r.hit(j,999);r.hit(l,999);
 assert.equal(r.tactics.cleared,1);assert.equal(r.tactics.leaks,0);assert.equal(r.objective,null);
 r.spawnOperation('wall');const e=r.objs.find(o=>o.type==='bulwark');
 assert(e.armor>0);r.hit(e,12);assert(e.hp>=e.max-6);
 r.charge=100;assert(r.pulse());assert.equal(e.armor,0);assert.equal(r.tactics.breaks,1);
}
{
 const r=make();r.objs=[];r.spawnOperation('cross');
 const e=r.objs[0];r.fx=.4;r.x=r.target=-e.x;e.z=.1;
 r.tick(1/60);
 assert.equal(r.hp,79,'letting a runner across damages the whole formation despite player position and local i-frames');
 assert.equal(r.tactics.leaks,1);
}
{
 const r=make();r.objs=[];r.spawnBoss();const b=r.boss;
 b.shield=0;b.open=0;
 const hp=b.hp;r.hit(b,100);assert.equal(hp-b.hp,43);
 b.open=1;r.hit(b,100);assert.equal(hp-b.hp,159);
 b.open=0;r.volley(b);r.charge=100;assert(r.pulse());
 assert(b.open>2);assert(!r.objs.some(o=>o.type==='blast'),'pulse opens an exposed window and intercepts the volley');
}
{
 const r=make();r.objs=[];r.spawnBoss();const b=r.boss;
 b.shield=100;b.phaseAge=11;
 r.tick(1/60);
 assert.equal(b.rage,true);r.volley(b);assert(b.volley<2.7,'a stalled boss presses harder without tightening the existing warning geometry');
}

const seeds=[1,6,14,31,90,386,21013],results={};
const avg=(rows,k)=>rows.reduce((a,b)=>a+b[k],0)/rows.length;
const wins=rows=>rows.filter(r=>r.phase==='won').length;
for(const frame of Object.keys(DEFS)){
 const skilled=seeds.map(seed=>fly({seed,frame}));
 const idle=seeds.map(seed=>fly({seed,frame,policy:'idle'}));
 const skips=seeds.map(seed=>fly({seed,frame,policy:'nogates'}));
 const greedy=seeds.map(seed=>fly({seed,frame,policy:'forcepower'}));
 const blind=seeds.map(seed=>fly({seed,frame,policy:'ignoresThreats'}));
 assert.equal(wins(skilled),seeds.length,frame+' must have a winning adaptive build');
 assert(skilled.every(r=>r.b===3&&r.cleared>=8),frame+' adaptive pilot can play the actual objectives');
 assert(idle.every(r=>r.phase==='lost'&&r.b===0&&r.leaks>=2),frame+' fixed-lane autopilot must not clear the opening');
 assert.equal(avg(skips,'gates'),0);
 assert(avg(skilled,'score')>avg(skips,'score')*1.06,frame+' ignoring gates must leave a measurable deficit');
 assert(avg(skilled,'score')>avg(blind,'score')*1.14,frame+' ignoring target priorities must leave a measurable deficit');
 assert(avg(skilled,'leaks')+1.3<avg(blind,'leaks'));
 assert(wins(greedy)>=5,frame+' a damage-first build is viable with skill; do not make one forced solution');
 for(const fps of [30,120])assert.equal(fly({seed:1,frame,fps}).phase,'won');
 assert.deepEqual(fly({seed:1,frame}),skilled[0],'campaign deterministic using equal seed and input');
 results[frame]={skilled,idle,skips,greedy,blind};
 const summarize=rows=>[wins(rows)+'/'+seeds.length,Math.round(avg(rows,'score')),Math.round(avg(rows,'sec')),avg(rows,'leaks').toFixed(1)].join(' / ');
 console.log(frame,'(wins / score / sec / leaks):',...Object.entries(results[frame]).map(([k,rows])=>k+' '+summarize(rows)));
}
assert(wins(results.reactor.skips)<=3,'reactor needs gate choices to finish reliably');
assert(avg(results.wing.skips,'sec')>avg(results.wing.skilled,'sec')+16);
assert(avg(results.lance.skips,'sec')>avg(results.lance.skilled,'sec')+16);
console.log('Tactical checks passed: 105 complete policy simulations, plus 30/120 Hz, opponents, gate opportunity costs, boss exposure and multiple viable builds.');

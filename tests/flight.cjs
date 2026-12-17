// Regression tests are local only. They run the same Run.tick, gate and scoring code as the game.
'use strict';
const assert=require('node:assert/strict');
const {Run,dailyPlan,route,cap}=require('../dist/engine.js');
const utc=Date.UTC(2026,11,17,0,0,0),day=86400000;
assert.equal(dailyPlan(utc+16*3600000-1).key,'2026-12-17');
assert.equal(dailyPlan(utc+16*3600000).key,'2026-12-18');
assert.deepEqual(dailyPlan(utc),route('daily',utc+9000000));
assert.notEqual(dailyPlan(utc).seed,dailyPlan(utc+day).seed);
const session=(plan,emit=()=>{})=>new Run('daily',{hull:3,amp:3,cell:3},emit,plan.seed,plan.zone);
for(let index=0;index<3;index++){
 const plan=route('daily',utc+index*day);
 const r=session(plan);assert.equal(r.hp,100);assert.equal(r.power,1);assert.equal(r.charge,32);
 const active=new Run('campaign',{hull:3,amp:3,cell:3});
 assert.equal(active.hp,145);assert.equal(active.power,1.27);assert.equal(active.charge,62);
 r.objs=[];r.spawnBoss();
 assert.equal(r.locale(),plan.zone);
 const e=r.boss;
 r.hit(e,5000);assert.equal(e.hp,e.max,'entrance shield');
 e.shield=0;r.hit(e,5000);assert.equal(e.hp,e.max/2);assert.equal(e.phase,1);
 assert.equal(e.pattern,r.zone().move[1]);assert(r.objs.some(o=>o.type==='blast'));
 assert.equal(r.kills,0);const score=r.score;
 r.charge=100;assert(r.pulse());assert.equal(r.kills,0);assert.equal(r.combo,0);
 assert.equal(r.score,score);assert.equal(r.objs.filter(o=>o.type==='blast').length,0,'pulse cancels warnings without awarding kills');
 e.shield=0;r.hit(e,5000);assert.equal(r.phase,'won');assert.equal(r.kills,1);
 const t=r.time;r.tick(1/60);assert.equal(r.time,t);assert(!r.pulse());assert(!r.upgrade('swarm'));
}
const shapes=new Set();
for(let zone=0;zone<3;zone++)for(let phase=0;phase<2;phase++){
 const r=new Run('daily',{},()=>{},1,zone);r.objs=[];r.spawnBoss();
 const e=r.boss;e.phase=phase;const list=[];
 for(let n=0;n<6;n++){
  r.objs=[e];r.volley(e);const lanes=r.objs.filter(o=>o.type==='blast');
  assert(lanes.length>0);list.push(lanes.map(o=>[o.x,o.width,o.windup]));
  const safe=Array.from({length:151},(_,i)=>i*.013-.975).some(x=>lanes.every(a=>Math.abs(a.x-x)>a.width+.10));
  assert(safe,'player can safely avoid every volley even with margin');
 }
 shapes.add(JSON.stringify(list));
}
assert.equal(shapes.size,6,'all three bosses have two distinct attack patterns');
function graze(offset){
 const r=new Run('daily',{},()=>{},1,0);r.objs=[];r.spawnBoss();
 r.boss.volley=50;r.boss.shield=100;r.x=r.target=offset;
 const blast={type:'blast',x:0,z:.1,width:.2,armed:0,hp:1,volley:'0:1'};
 r.objs.push({...blast},{...blast});r.tick(1/60);return r;
}
const near=graze(.27);assert.equal(near.dodges,1);assert.equal(near.score,125);assert.equal(near.hp,100);assert(near.charge>=40);
const hit=graze(.15);assert.equal(hit.dodges,0);assert.equal(hit.hp,79);
const safe=graze(.35);assert.equal(safe.dodges,0);assert.equal(safe.hp,100);
function fly(plan,fps,idle=null){
 const events=[];
 const r=session(plan,(name,e)=>{if(['boss','gate','phase','won','lost'].includes(name))events.push([name,e?.id||e?.pattern||'']);});
 for(let i=0;i<fps*120&&r.phase==='run';i++){
  const gate=r.objs.filter(o=>o.type==='gate'&&o.z<29).sort((a,b)=>a.z-b.z)[0];
  const enemy=r.objs.filter(o=>['scout','dash','tank'].includes(o.type)).sort((a,b)=>a.z-b.z)[0];
  const danger=r.objs.filter(o=>o.type==='blast'&&o.hp>0);
  if(idle!==null)r.target=idle;
  else {
   if(r.boss){
    // Select the safe lane closest to the visible core.
    let target=r.boss.x,dist=2;
    for(let j=-9;j<=9;j++){
     let x=j*.10;if(danger.some(o=>Math.abs(o.x-x)<o.width+.07))continue;
     const d=Math.abs(x-r.boss.x);if(d<dist){dist=d;target=x;}
    }
    r.target=cap(target,-.95,.95);
   }else if(gate){
    const rank=r.hp<64?['shield','wing','power','rate','charge','risk']:['wing','power','rate','charge','shield','risk'];
    r.target=rank.indexOf(gate.opts[0].id)<rank.indexOf(gate.opts[1].id)?-.56:.56;
   }else if(enemy)r.target=enemy.x;
   if(r.charge>=100&&(r.boss?r.boss.shield<=0&&r.boss.hp>185:r.hp<50))r.pulse();
  }
  r.tick(1/fps);
  assert(r.hp>=0&&r.hp<=r.hpMax);assert(r.charge>=0&&r.charge<=100);assert(Number.isFinite(r.score));
 }
 return {events,phase:r.phase,bosses:r.bosses,score:r.score,time:r.time,zone:r.locale()};
}
let elapsed=0,number=0;
for(let i=0;i<30;i++){
 const plan=dailyPlan(utc+i*day),sim=fly(plan,60);
 assert.equal(sim.phase,'won',plan.key);assert.equal(sim.bosses,1);assert.equal(sim.zone,plan.zone);
 assert(sim.events.some(e=>e[0]==='phase'));
 if(i<3){
  assert.deepEqual(fly(plan,60),sim,'same day and same inputs replay exactly');
  for(const fps of [30,120])assert.equal(fly(plan,fps).phase,'won',plan.key+' at '+fps+'Hz');
  for(const x of [-.93,-.5,0,.5,.93])assert.equal(fly(plan,60,x).phase,'lost','do not reward standing still: '+plan.key+' x='+x);
 }
 elapsed+=sim.time;number++;
}
console.log('Flight checks passed: '+number+' daily routes, mean '+(elapsed/number).toFixed(1)+'s; seeded replay; 30/60/120 Hz; 15 idle losses; 6 attack patterns; graze and overdrive; UTC+8 midnight; campaign mods.');

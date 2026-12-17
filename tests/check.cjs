const assert=require('node:assert/strict'),{Run,gates}=require('../dist/engine.js');
for(const x of [-.55,.55]){
 const ev=[];const r=new Run('campaign',{},(k,e)=>ev.push([k,e]),10);r.x=r.target=x;
 for(let i=0;i<168;i++)r.tick(1/60);
 assert(ev.some(([k,e])=>k==='gate'&&e===gates[x<0?0:1]),'appropriate first gate');
 if(x<0)assert.equal(r.wing,5);else assert.equal(r.power,1.28);
 r.charge=100;assert(r.pulse());assert(!r.pulse());
}
function campaign(mode){
 const events=[];const r=new Run(mode,{},k=>events.push(k),15);
 let ticks=0;
 for(;ticks<60*270;ticks++){
  if(r.phase==='upgrade'){if(mode==='endless'&&r.stage===3)break;const c=r.choices().find(x=>r.stage===0?x.id==='arc':r.stage===1?x.id==='rapid':x.id==='nova')||r.choices()[0]; assert(r.upgrade(c.id));}
  if(r.phase==='won'||r.phase==='lost')break;
  const incoming=r.objs.filter(e=>e.type==='gate'&&e.z<29).sort((a,b)=>a.z-b.z)[0];
  const danger=r.objs.filter(e=>e.type==='blast'&&e.z<22&&Math.abs(r.x-e.x)<.25).sort((a,b)=>a.z-b.z)[0];
  const enemy=r.objs.filter(e=>['scout','tank','dash'].includes(e.type)).sort((a,b)=>a.z-b.z)[0];
  if(danger)r.target=danger.x>.1?-.48:.48;
  else if(incoming){let priorities=r.hp<75?['shield','wing','charge','power','rate','risk']:['wing','power','rate','charge','shield','risk'];r.target=priorities.indexOf(incoming.opts[0].id)<priorities.indexOf(incoming.opts[1].id)?-.51:.51;}
  else if(r.boss)r.target=Math.max(-.89,Math.min(.89,r.boss.x));
  else if(enemy)r.target=enemy.x;
  if(r.charge>=100&&(r.boss?r.boss.z<37&&r.boss.hp>110:r.hp<65))r.pulse();
  r.tick(1/60);
 }
 if(mode==='campaign')assert.equal(r.phase,'won');else assert.equal(r.bosses,4);
 assert(events.includes('gate')&&events.includes('pulse')&&events.includes('boss')&&events.includes('zone'));
 console.log(mode,r.phase,r.bosses,'bosses',r.score,'score',Math.round(r.time)+'s');
}
// The tactical campaign has its own advanced pilot regression in tactics.cjs.
campaign('endless');
const r=new Run();r.hp=5;r.damage(50);assert.equal(r.phase,'lost');

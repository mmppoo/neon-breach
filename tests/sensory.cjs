'use strict';
// UI-only rehearsal states: no assumptions about player win rates or engagement.
const assert=require('node:assert/strict');
const {fixture,start}=require('./profile.cjs');
for(const quota of [false,true]){
 const f=fixture({credits:500,mods:{hull:1},records:[{score:5,d:87.875}]},{quota});
 f.click('base');f.choose(/机体涂装/);
 f.choose(/夜潮钴蓝/);
 assert.equal(f.data('profile.credits'),500,'preview must not spend credits');
 f.choose(/取消解锁/);
 assert.equal(f.data('profile.paint'),'pearl');
 f.choose(/夜潮钴蓝/);f.choose(/夜潮钴蓝/);
 assert.equal(f.data('profile.credits'),320);
 assert.equal(f.data('profile.paint'),'tide');
 f.choose(/夜潮钴蓝/);f.choose(/鎏金霞光/); // already active and insufficient funds
 assert.equal(f.data('profile.credits'),320);
 assert.equal(f.save().records[0].d,87.875);
 f.choose(/极地白瓷/);f.choose(/夜潮钴蓝/);
 assert.equal(f.data('profile.credits'),320);
 const reload=fixture(f.save());
 assert.equal(reload.data('profile.paint'),quota?'pearl':'tide');
 assert.equal(reload.data('profile.credits'),quota?500:320);
 start(reload);assert.equal(reload.data('run.hp'),115);
}
{
 const f=fixture(null);
 f.evaluate("let routeCount=0;NEON.route=()=>({zone:0,key:null,seed:900+(++routeCount)})");
 start(f);
 f.evaluate("run.hp=4;run.charge=100;run.momentum=100;run.spawnBoss();run.boss.phase=1;run.boss.pattern='双重追击';hud(true);$('controlStatus').textContent='超载就绪';run.damage(999,true)");
 assert.equal(f.nodes.hp.textContent,'0 / 100');
 assert.equal(f.nodes.health.style.width,'0%');
 assert.doesNotMatch(f.nodes.controlStatus.textContent,/就绪/);
 assert(!f.nodes.pulse.classList.contains('ready')&&!f.nodes.finisher.classList.contains('ready'));
 assert.match(f.nodes.dbody.textContent,/港区哨卫 · 双重追击/);
 const receipt=f.save();
 f.choose(/换机挑战同一开局/);f.choose(/返回战报/);
 assert.deepEqual(f.save(),receipt,'return to result must not pay twice');
 f.choose(/换机挑战同一开局/);f.choose(/长矛/);
 assert.equal(f.data("run.frame.id"),'lance');
 assert.equal(f.data("run.seed"),901,'rematch must keep seed');
 f.evaluate('run.damage(999,true)');f.choose(/立即重开/);
 assert.equal(f.data("run.seed"),902,'standard restart must refresh seed');
}
{
 let save=null;
 for(const protocol of ['split','echo'])for(const branch of ['calm','bold']){
  const f=fixture(save);start(f);
  f.evaluate('run.finaleResult='+JSON.stringify({protocol,branch,pairRetries:0})+';end(true)');
  save=f.save();
  assert.equal(save.records[0].mirror.pairRetries,0);
  assert(save.mirrorLog.includes(protocol+':'+branch));
 }
 assert.equal(save.mirrorLog.length,4);
 const g=fixture(save);g.click('records');assert.match(g.nodes.dbody.textContent,/4 \/ 4/);
}
{
 const f=fixture(null);start(f);
 const band=(x,width)=>({type:'blast',hp:1,x,width,source:42,kind:'rail-edge'});
 for(const [beat,hazards,expected] of [
  [1,[band(-.60,.35),band(.60,.35)],[0]],
  [2,[band(0,.37)],[-.56,.56]],
  [2,[band(0,.37),band(-.65,.33)],[.56]],
  [2,[band(0,.37),band(.65,.33)],[-.56]],
 ]){
  f.evaluate("run.boss={uid:42,mirror:{protocol:'split',railBeat:"+beat+"}};run.objs="+JSON.stringify(hazards));
  assert.deepEqual(f.data("railCue().lanes"),expected);
 }
}
{
 const f=fixture(null);
 f.click('rift');f.choose(/红线行动/);f.choose(/长矛/);f.nodes.doptions.children[0].click();
 f.evaluate('run.tactics.leaks=2;run.spawnOperation("cross");run.finishTarget(run.objs.find(o=>o.type==="breach"),true)');
 assert.equal(f.data('state'),'result');
 assert(f.data('run.hp')>0);
 assert.equal(f.nodes.hp.textContent,f.data("Math.ceil(run.hp)+' / '+run.hpMax"));
 assert.match(f.nodes.controlStatus.textContent,/第三架目标越线/);
}
{
 const f=fixture(null);start(f);
 f.evaluate('run.revealFork();streakText={label:"测试",sub:"不盖住补给门",life:.7};draw(.75)');
 assert(f.data('run.fork!=null'));
 f.evaluate('run.objs=[];run.spawnBoss();run.boss.shield=0;run.boss.open=1.7;draw(1)');
 assert.equal(f.data('windowSpan'),1.7);
 f.evaluate('run.boss.open=.45;draw(1.5)');
 assert.equal(f.data('windowSpan'),1.7);
 f.evaluate('run.boss.open=2.45;draw(2)');
 assert.equal(f.data('windowSpan'),2.45);
}
console.log('Passed cosmetic spending and quota fallback, fatal HUD, rematch seed, anti-duplicate award, four Mirror clears and split-lane UI.');

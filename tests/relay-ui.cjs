'use strict';
// Actual DOM handlers and virtual RAF, isolated from a live profile. Physical
// browser layout and haptics are a separate device check.
const assert=require('node:assert/strict');
const {fixture,start,key,snapshot}=require('./profile.cjs');
function tap(f,id){
 const b=f.nodes[id], x=id==='left'?34:352;
 b.fire('pointerdown',{button:0,pointerType:'touch',pointerId:4,clientX:x,clientY:768});
 b.fire('pointerup',{pointerId:4,clientX:x,clientY:768});
}
function wait(f,p,limit=330){
 for(let i=0;i<limit;i++){if(f.data(p))return;f.step();}
 assert(f.data(p),'timed out waiting for '+p);
}
{
 const f=fixture(null,{width:390});start(f);
 wait(f,'run.relay?.phase==="choose"');
 assert.match(f.nodes.opName.textContent,/接力节点/);
 wait(f,'run.relay?.phase==="cross"');
 assert.equal(f.data('run.relay.kind'),'sweep');
 assert.match(f.nodes.opName.textContent,/换到右侧/);
 const left=f.data('run.relay.left'),x=f.data('run.x');
 key(f,'Escape');tap(f,'right');f.step(110);
 assert.equal(snapshot(f).state,'paused');
 assert.equal(f.data('run.relay.left'),left);
 assert.equal(f.data('run.x'),x);
 f.choose(/继续战斗/);
 tap(f,'right');
 assert.equal(snapshot(f).target,.56,'action uses the real default short tap rather than test steering');
 wait(f,'run.tactics.relayBursts===1',60);
 assert.equal(f.data('run.wake.cause'),'relaySweep');
 assert.match(f.nodes.notice.textContent,/横扫接力/);
}
function pullPilot(){
 const f=fixture(null,{width:390});start(f);tap(f,'right');
 wait(f,'run.relay?.phase==="cross"');
 assert.equal(f.data('run.relay.kind'),'pull');
 assert.match(f.nodes.opName.textContent,/换到左侧/);
 tap(f,'left');
 assert.equal(snapshot(f).target,-.56);
 wait(f,'run.tactics.pullBursts===1',60);
 f.step(6); // HUD's throttled 90 ms unless the event refreshes it immediately.
 assert.match(f.nodes.opName.textContent,/聚束追击|守住左侧/);
 assert(!/全清|机体觉醒/.test(f.nodes.notice.textContent),'gathering is not the completed payout');
 return f;
}
{
 const f=pullPilot();wait(f,'run.tactics.relayFollows===1',140);
 assert.equal(f.data('run.wake.cause'),'relayPull');
 assert.match(f.nodes.notice.textContent,/全清|收束|聚束/);
}
{
 const f=pullPilot();
 // Fixture for deliberate timeout; players cannot manipulate gun timers.
 f.evaluate('run.gun=999;run.bolts=[]');tap(f,'right');
 f.step(150);
 assert.equal(f.data('run.tactics.relayFollows'),0);
 assert.match(f.nodes.notice.textContent,/聚束弹散|错过|收束未成|追击未成|没有清完|未清/);
}
console.log('Relay UI checks passed: visible instructions, pause freeze, two native one-tap crossings, traced pull and missed follow-up.');

'use strict';
// Input suite on the real script handlers and an isolated deterministic DOM clock.
const assert=require('node:assert/strict');
const {fixture,start,snapshot,key}=require('./profile.cjs');
const done=[];
function test(label,f){try{f();done.push(label);}catch(e){console.error('FAIL',label,e.message);process.exitCode=1;}}
function touch(n,k,id,x,y=300){return n.fire('pointer'+k,{button:0,pointerType:'touch',pointerId:id,clientX:x,clientY:y});}
function pilot(width=390){const a=fixture(null,{width});start(a);return a;}
for(let width of [320,390,667,1280])test('Aim, overscroll rebound, canceled drag @'+width,()=>{
 const f=pilot(width), c=f.nodes.field;
 touch(c,'down',1,width/2);touch(c,'up',1,width/2);assert.equal(snapshot(f).target,0);
 touch(c,'down',1,4);touch(c,'move',1,width-1);assert.equal(snapshot(f).target,.99);
 touch(c,'move',1,width-21);assert(snapshot(f).target<.99);
 const last=snapshot(f).target;c.fire('lostpointercapture',{pointerId:1});touch(c,'move',1,2);assert.equal(snapshot(f).target,last);
 touch(c,'down',2,width/2);touch(c,'move',2,width/2+3);touch(c,'up',2,width/2+3);assert.equal(snapshot(f).target,0);
 touch(c,'down',3,width-2);touch(c,'cancel',3,width-2);assert.equal(snapshot(f).target,0);
});
for(const [id,field] of [['pulse','charge'],['finisher','momentum']])for(const lag of [144,145,146,300])test(id+' threshold '+lag+'ms',()=>{
 const f=pilot();f.evaluate('run.'+field+'=97;performance.now=()=>0;hud(true)');
 touch(f.nodes[id],'down',9,30);f.evaluate('run.'+field+'=100;performance.now=()=>'+lag);f.step(1);
 assert.equal(f.data('run.'+field+'===100'),lag>145);
});
test('Steer during dual-skill contact; click suppression',()=>{
 const f=pilot(), {field,pulse,finisher}=f.nodes;
 f.evaluate('run.charge=run.momentum=100;hud(true)');
 touch(field,'down',1,90);touch(field,'move',1,130);
 touch(pulse,'down',2,260);touch(finisher,'down',3,325);
 touch(field,'move',1,295);assert(snapshot(f).target>.9);
 touch(field,'up',1,295);
 touch(pulse,'up',2,260);f.evaluate('run.charge=100');pulse.fire('click',{detail:1});assert.equal(snapshot(f).energy,100,'no duplicate synthetic click');
 assert.equal(f.data('run.tactics.pulses'),1);
 assert.equal(f.data('run.tactics.finishers'),1);
});
test('Short tap, long hold & canceled hold',()=>{
 const f=pilot(),{left,right,center}=f.nodes;
 touch(left,'down',6,30);assert.equal(snapshot(f).target,-.56);f.step(12);assert.equal(snapshot(f).target,-.56);
 f.step();assert.equal(snapshot(f).target,-.96);touch(left,'up',6,30);
 touch(right,'down',7,90);right.fire('lostpointercapture',{pointerId:7});f.step(22);assert.equal(snapshot(f).target,.56);
 touch(center,'down',8,66);touch(center,'up',8,66);f.step(12);assert.equal(snapshot(f).target,0);
});
test('Keyboard tap entirely between frames and exact center',()=>{
 const f=pilot();key(f,'ArrowRight');f.event('keyup',{code:'ArrowRight'});
 f.step();assert(snapshot(f).target>-.5,'tap was swallowed');key(f,'KeyS');f.step(5);assert.equal(snapshot(f).target,0);
});
test('Refocus never carries held movement/tap to next run',()=>{
 const f=pilot();touch(f.nodes.right,'down',6,80);key(f,'ArrowLeft');f.evaluate('run.charge=97');key(f,'Space');
 f.event('blur');assert.equal(snapshot(f).state,'paused');f.evaluate('run.charge=100');
 f.step(2);f.choose(/继续战斗/);f.step(20);assert.equal(snapshot(f).energy,100);assert.equal(snapshot(f).target,.56);
});
test('No accidental action from held repeat while auto-paused',()=>{
 const f=pilot();const s=snapshot(f);f.event('pagehide');f.step(5);
 assert.equal(snapshot(f).time,s.time);assert.equal(snapshot(f).state,'paused');key(f,'Escape',true);assert.equal(snapshot(f).state,'paused');
 key(f,'Escape');assert.equal(snapshot(f).state,'run');assert.equal(snapshot(f).time,s.time);
});
test('Purely vertical scrolling and long press not treated as tap',()=>{
 const f=pilot();touch(f.nodes.field,'down',1,360);touch(f.nodes.field,'up',1,360,24);assert.equal(snapshot(f).target,-.5);
 touch(f.nodes.field,'down',3,355);f.step(24);touch(f.nodes.field,'up',3,355);assert.equal(snapshot(f).target,-.5);
});
test('Locked mirror does not consume or queue skills',()=>{
 const f=pilot();f.evaluate("run.boss={mirror:{readTime:1.35}};run.charge=run.momentum=100");
 key(f,'Space');key(f,'KeyF');
 assert.equal(f.nodes.pulse.dataset.feedback,'镜核入场');assert.equal(f.nodes.finisher.dataset.feedback,'镜核入场');
 f.evaluate("run.boss=null");f.step(2);assert.equal(snapshot(f).energy,100);assert.equal(snapshot(f).finisher,0);
});
test('Slide across left, center, right, off pad; never fire outside',()=>{
 const f=pilot(),{left,center,right}=f.nodes;
 for(const [i,el] of [left,center,right].entries())el.getBoundingClientRect=()=>({left:10+i*50,right:55+i*50,top:750,bottom:800});
 f.evaluate('run.charge=100');
 touch(left,'down',17,30,775);assert.equal(snapshot(f).target,-.56);
 touch(left,'move',17,84,773);assert.equal(snapshot(f).target,0);
 touch(left,'move',17,127,793);assert.equal(snapshot(f).target,.56);
 touch(left,'move',17,302,785);touch(left,'up',17,302,785);f.step(19);assert.equal(snapshot(f).energy,100);assert.equal(snapshot(f).target,.56);
});
if(process.exitCode!==1)console.log('Passed '+done.length+' input boundaries across narrow, desktop and fast sequential controls.');

'use strict';
// Contract tests run the actual game.js and engine.js in a minimal DOM/Storage
// fixture. This verifies app handlers, not layout/painting on a physical device.
const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs');
const vm = require('node:vm');
const dist=path.resolve(__dirname,'../dist');
const read=file=>fs.readFileSync(path.join(dist,file),'utf8');
const html=read('index.html'),engine=read('engine.js'),game=read('game.js');
const KEY='neon-breach-profile-v1';
function fixture(saved, {quota=false,width=390}={}) {
  let active=null, at=0, serial=0;
  const raf=new Map(),timers=new Map(),observers=new Map(),mutations=new Set();
  const changed=(e,key)=>{for(const o of observers.get(e)||[])if(!o.opts.attributeFilter||o.opts.attributeFilter.includes(key))mutations.add(o.f);};
  const flush=()=>{for(const f of [...mutations]){mutations.delete(f);f();}};
  const audio=[];
  const globalEvents = {}, nodes = {}, entries=new Map(saved!=null?[[KEY,JSON.stringify(saved)]]:[]);
  const grad={addColorStop(){}}, canvas = new Proxy({},{
    get:(o,k)=>o[k]??(({createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4)}),createLinearGradient:()=>grad,createRadialGradient:()=>grad})[k]||(()=>{})),
  });
  class Node {
    constructor(tag){
      let flags=new Set();
      this.tagName=tag.toUpperCase();
      this.children=[];this.events={};this.hidden=false;this.disabled=false;
      this.clientWidth=width;this.clientHeight=844;
      this.style={setProperty(k,v){this[k]=v;}};
      Object.defineProperty(this,'className',{
        get:()=>[...flags].join(' '),
        set:n=>{flags=new Set(String(n).split(/\s+/).filter(Boolean));changed(this,'class');},
      });
      this.classList={
        add:f=>flags.add(f),
        toggle:(f,on=!flags.has(f))=>{if(on)flags.add(f);else flags.delete(f);return on;},
        contains:f=>flags.has(f),
        remove:f=>flags.delete(f),
      };
      this.dataset=new Proxy({},{set:(o,k,v)=>{o[k]=v;changed(this,'data-'+k);return true;}});
      this.isConnected=true;this.attrs={};
      this.textContent='';
    }
    get firstElementChild(){return this.children[0];}
    getContext(){return canvas;}
    getClientRects(){return this.hidden||this.parent&&!this.parent.getClientRects().length?[]:[this.getBoundingClientRect()];}
    getBoundingClientRect(){return {left:0,top:0,right:this.clientWidth,bottom:this.clientHeight,width:this.clientWidth,height:this.clientHeight};}
    removeAttribute(k){delete this.attrs[k];}
    addEventListener(k,f){(this.events[k]??=[]).push(f);}
    append(...els){for(const e of els)if(typeof e!=='string')e.parent=this;this.children.push(...els);}
    prepend(...els){for(const e of els)if(typeof e!=='string')e.parent=this;this.children.unshift(...els);}
    replaceChildren(...els){for(const c of this.children)if(typeof c!=='string')c.isConnected=false;this.children=[];this.append(...els);}
    setAttribute(k,v){this.attrs[k]=String(v);}
    getAttribute(k){return this.attrs[k];}
    setPointerCapture(id){this.captured=id;}
    focus(){active=this;}
    click(){if(!this.disabled){this.focus();this.fire('click');}}
    fire(k,data={}){
      const e={type:k,detail:0,preventDefault(){this.defaultPrevented=true;},...data};
      for(const f of this.events[k]||[])f(e);
      this['on'+k]?.(e);flush();
      return e;
    }
    querySelectorAll(q){
      const nodes=(p)=>p.children.flatMap(c=>typeof c==='string'?[]:[c,...nodes(c)]);
      assert(['button:not(:disabled)','button','button:enabled,input:enabled,[tabindex="0"]'].includes(q),q);
      if(q.includes('input'))return nodes(this).filter(c=>!c.disabled&&(c.tagName==='BUTTON'||c.tagName==='INPUT'||c.attrs.tabindex==='0'));
      return nodes(this).filter(c=>c.tagName==='BUTTON'&&(q==='button'||!c.disabled));
    }
    querySelector(q){return this.querySelectorAll(q)[0]||null;}
  }
  for(const m of html.matchAll(/<([a-z0-9]+)\b[^<>]*\bid="([^"]+)"([^<>]*)>/gi)){
    const e=nodes[m[2]]=new Node(m[1]);e.id=m[2];e.hidden=/\bhidden\b/.test(m[3]);
  }
  const modal=new Node('div');modal.append(nodes.doptions);nodes.dialog.append(modal);
  const document={
    getElementById:id=>{assert(nodes[id],id);return nodes[id];},
    createElement:tag=>new Node(tag),
    get activeElement(){return active;},
    addEventListener(k,f){(globalEvents[k]??=[]).push(f);},
    hidden:false,
  };
  const param=(kind)=>({
    value:0,
    setValueAtTime:(...v)=>audio.push([kind,'value',...v]),
    exponentialRampToValueAtTime:(...v)=>audio.push([kind,'ramp',...v]),
    setTargetAtTime:(...v)=>audio.push([kind,'target',...v]),
    cancelScheduledValues:(...v)=>audio.push([kind,'cancel',...v]),
  });
  class AudioNode{
    constructor(kind){this.kind=kind;this.frequency=param('frequency');this.gain=param('gain');this.Q={};this.pan={};}
    connect(next){return next;}
    disconnect(){}
    start(t){audio.push([this.kind,'play',t]);}
    stop(t){audio.push([this.kind,'stop',t]);}
  }
  const ctx = vm.createContext({console,document,
    AudioContext:class {
      constructor(){this.state='running';this.sampleRate=48000;this.destination=new AudioNode('out');}
      get currentTime(){return at/1000;}
      resume(){this.state='running';return Promise.resolve();}
      createGain(){return new AudioNode('gain');}
      createOscillator(){return new AudioNode('oscillator');}
      createBufferSource(){return new AudioNode('noise');}
      createStereoPanner(){return new AudioNode('pan');}
      createBiquadFilter(){return new AudioNode('filter');}
      createBuffer(_,n){return {getChannelData:()=>new Float32Array(n)};}
    },
    localStorage:{
      getItem:k=>entries.get(k)??null,
      setItem:(k,v)=>{if(quota)throw Error('Quota exceeded');entries.set(k,String(v));},
    },
    matchMedia:()=>({matches:true,addEventListener(){}}),
    addEventListener:(k,f)=>{(globalEvents[k]??=[]).push(f);},
    requestAnimationFrame:f=>{raf.set(++serial,f);return serial;},
    cancelAnimationFrame:i=>raf.delete(i),
    setTimeout:(f,delay)=>{timers.set(++serial,{f,t:at+delay});return serial;},
    clearTimeout:i=>timers.delete(i),
    performance:{now:()=>at},
    MutationObserver:class{constructor(f){this.f=f;}observe(e,opts){this.opts=opts;observers.set(e,[...(observers.get(e)||[]),this]);}},
    Image:class {complete=false;}, devicePixelRatio:2,
  });
  ctx.window=ctx;
  const evaluate=s=>vm.runInContext(s,ctx);
  const data=s=>JSON.parse(evaluate('JSON.stringify('+s+')'));
  for(const [,src] of html.matchAll(/<script\s+defer\s+src="([^"]+)"/g)) evaluate(read(src));
  evaluate(`{const normal=NEON.route;NEON.route=(mode,...args)=>mode==='daily'?normal(mode,...args):{key:null,seed:1223,zone:0};}`);
  return {nodes,evaluate,data,audio,
    save:()=>JSON.parse(entries.get(KEY)||'null'),
    step(n=1){for(let i=0;i<n;i++){
      at+=1000/60;
      for(const [id,a] of timers)if(a.t<=at){timers.delete(id);a.f();}
      assert(raf.size,'game failed to queue next frame');
      for(const [id,f] of [...raf])if(raf.delete(id))f(at);
      flush();
    }},
    event(k,data={}){
      const e={type:k,preventDefault(){this.defaultPrevented=true;},...data};
      for(const f of globalEvents[k]||[])f(e);
      flush();return e;
    },
    click:(id)=>nodes[id].click(),
    choose(q){
      const b=nodes.doptions.children.find(c=>q.test(c.textContent));
      assert(b,'Missing '+q+' among '+nodes.doptions.children.map(c=>c.textContent).join(', '));
      b.click();
      return b;
    },
  };
}
function start(f){f.click('campaign');f.choose(/蜂鸟/);assert.equal(f.data('state'),'run');}
function key(f,code,repeat=false){return f.event('keydown',{code,repeat});}
function snapshot(f){return f.data('({state,target:run.target,time:run.sim,hp:run.hp,energy:run.charge,finisher:run.tactics.finishers,remaining:run.sequence?.left||0})');}
function fixtureKillBoss(f) {
  // Rule fixture; no claims that direct damage is possible from player controls.
  f.evaluate('run.objs=[];run.spawnBoss();run.boss.shield=0;run.hit(run.boss,1e6);run.boss.shield=0;run.hit(run.boss,1e6)');
  f.step(60);
}
function runSuite(){
{
  const old={records:[{score:87,mode:'campaign',won:false,d:94}],credits:177,mods:{hull:1},sound:false};
  const f=fixture(old);
  f.click('records');assert.match(f.nodes.dbody.textContent,/87 分/);
  f.choose(/^返回$/);assert.equal(f.data('document.activeElement.id'),'records');
  f.click('base');f.choose(/换装导体/);f.choose(/^返回$/);
  const save=f.save();
  assert.equal(save.credits,161);
  assert.deepEqual(save.mods,{hull:1,amp:1,cell:0});
  assert.deepEqual(save.records,old.records);
  assert.equal(save.rift.sidegrade,'standard');
  const reload=fixture(save);start(reload);
  assert.equal(reload.data('run.hp'),115);assert.equal(reload.data('run.power'),1.09);
}
{
  const a=fixture(null,{width:1280}), b=fixture(null,{width:390});
  for(const f of [a,b]){start(f);f.evaluate('run.momentum=100;run.charge=100;hud(true)');}
  assert(key(a,'KeyF').defaultPrevented);b.click('finisher');
  assert.deepEqual(snapshot(a),snapshot(b));
  assert.equal(snapshot(a).remaining,6);
  assert.equal(snapshot(a).energy,100,'pressing F does not spend pulse energy');
  key(a,'KeyF',true);b.click('finisher');
  assert.equal(snapshot(a).finisher,1);assert.equal(snapshot(b).finisher,1);
  key(a,'Space');b.click('pulse');
  assert.deepEqual(snapshot(a),snapshot(b));
  assert.equal(snapshot(a).energy,0);
  assert.equal(snapshot(a).remaining,6,'pulsing does not abort the finisher');
  key(a,'Escape');b.click('pause');
  const paused=snapshot(a);assert.equal(paused.state,'paused');
  a.step(90);b.step(90);
  assert.deepEqual(snapshot(a),paused);assert.deepEqual(snapshot(b),paused);
  key(a,'Escape');b.choose(/继续战斗/);
  key(a,'ArrowRight');
  a.step(25);a.event('keyup',{code:'ArrowRight'});
  assert(snapshot(a).target>.9);
  assert(b.nodes.field.fire('pointerdown',{button:0,pointerType:'touch',pointerId:1,clientX:44,clientY:610}).defaultPrevented);
  b.nodes.field.fire('pointermove',{pointerId:2,clientX:310,clientY:610});
  assert.equal(snapshot(b).target,-.5,'stray second touch cannot change steering');
  b.nodes.field.fire('pointermove',{pointerId:1,clientX:310,clientY:610});
  assert(snapshot(b).target>.9);
  b.nodes.field.fire('pointercancel',{pointerId:1});
  const target=snapshot(b).target;
  b.nodes.field.fire('pointermove',{pointerId:1,clientX:10,clientY:610});
  assert.equal(snapshot(b).target,target);
}
{
  const f=fixture(null);
  f.click('rift');f.choose(/破阵模块/);
  assert(f.choose(/接力模块/).disabled);
  assert(f.choose(/破核模块/).disabled);
  f.choose(/返回裂隙行动/);f.choose(/红线行动/);f.choose(/长矛/);
  assert.equal(f.nodes.doptions.children.length,3);
  f.nodes.doptions.children[0].click();
  assert.equal(f.data('run.riftSeed'),1223);
  assert(f.data('run.redline'));
  const first=f.data('run.contract.id');
  fixtureKillBoss(f);
  assert.equal(f.data('state'),'upgrade');
  f.choose(/应急装甲/);f.choose(/返回改装/);
  assert.equal(f.data('run.stage'),0);
  f.choose(/过载协议/);f.nodes.doptions.children[0].click();
  assert.equal(f.data('run.stage'),1);
  assert.notEqual(f.data('run.contract.id'),first);
  f.evaluate('run.tactics.leaks=2;run.spawnOperation("cross");run.finishTarget(run.objs.find(o=>o.type==="breach"),true)');
  assert.equal(f.data('state'),'result');
  assert(f.data('run.hp')>0,'redline is a lost objective, not a misleading HP defeat');
  assert.match(f.nodes.dbody.textContent,/第三架目标越线/);
  const save=f.save();
  assert.equal(save.rift.runs,1);assert.equal(save.rift.cleared,0);
  assert.equal(save.rift.contracts.length,0,'a loss cannot unlock routes');
  assert.equal(save.records[0].mode,'rift');assert.equal(save.records[0].won,false);
  assert(save.rift.redBest>0);
  const reload=fixture(save);reload.click('rift');assert.match(reload.nodes.dbody.textContent,/通关 0 次/);
}
{
  const f=fixture(null);
  start(f);
  f.evaluate('run.charge=93;hud(true)');
  f.nodes.pulse.fire('pointerdown',{button:0,pointerId:2,pointerType:'touch'});
  assert.equal(snapshot(f).energy,93,'nearly full tap only queues');
  f.evaluate('run.charge=100');
  f.step(2);
  assert(snapshot(f).energy<1,'a near-ready touch is applied once promptly');
  f.evaluate('run.charge=93;hud(true)');
  f.nodes.pulse.fire('pointerdown',{button:0,pointerId:2,pointerType:'touch'});
  key(f,'Escape');key(f,'Escape');
  f.evaluate('run.charge=100');f.step(2);
  assert.equal(snapshot(f).energy,100,'no queued ability survives pause and resume');
  key(f,'Escape');
  f.choose(/退出到控制台/);
  assert.match(f.nodes.dtitle.textContent,/确定退出/);
  key(f,'Escape');assert.equal(f.data('state'),'paused');
  assert.equal(f.nodes.dtitle.textContent,'战斗暂停');
  const tabbable=f.nodes.dialog.firstElementChild.querySelectorAll('button:enabled,input:enabled,[tabindex="0"]');
  assert(tabbable.length>=5);
  tabbable.at(-1).focus();
  assert(key(f,'Tab').defaultPrevented);assert.equal(f.nodes.dialog.firstElementChild.querySelectorAll('button:enabled,input:enabled,[tabindex="0"]')[0],tabbable[0]);
  assert.equal(f.evaluate('document.activeElement'),tabbable[0]);
  assert(f.event('keydown',{code:'Tab',shiftKey:true}).defaultPrevented);
  assert.equal(f.evaluate('document.activeElement'),tabbable.at(-1));
  assert.equal(f.save(),null,'pause confirmation must not book unintended records');
}
{
  const corrupt={records:[null,{score:99,mode:'campaign',d:8}],credits:44,mods:{hull:2,amp:'bad'},
    rift:{badges:null,contracts:null,sidegrade:'none'}};
  const f=fixture(corrupt);
  f.click('rift');assert.match(f.nodes.dbody.textContent,/收录 0/);
  assert.deepEqual(f.save(),corrupt,'read/normalize should not overwrite storage');
  assert.deepEqual(f.data('profile.mods'),{hull:2,amp:0,cell:0});
  assert.equal(f.data('profile.credits'),44);
  assert.deepEqual(f.data('profile.records'),[{score:99,mode:'campaign',d:8}]);
  assert.deepEqual(f.data('profile.rift.badges'),{});
  assert.deepEqual(f.data('profile.rift.contracts'),[]);
}
{
  const f=fixture(null,{quota:true});start(f);f.evaluate('run.damage(999,true)');
  assert.equal(f.data('state'),'result');assert.match(f.nodes.dbody.textContent,/仅本次打开有效/);
  assert.equal(f.save(),null);
}
{
  const f=fixture(null);start(f);
  fixtureKillBoss(f);f.choose(/应急装甲/);
  fixtureKillBoss(f);f.choose(/轨翼联动/);
  assert.match(f.nodes.dtitle.textContent,/选择最后的对手/);
  const mirrorOffer=()=>f.nodes.doptions.children.find(o=>/零号回声/.test(o.textContent)).children.find(n=>n.tagName==='SMALL').textContent;
  assert.match(mirrorOffer(),/追影谱/);
  assert.equal(f.data('run.stage'),1,'opening the route selection does not spend the doctrine');
  f.choose(/返回改装选项/);
  assert.equal(f.data('run.stage'),1);
  f.choose(/破壳弹头/);assert.match(mirrorOffer(),/分轨谱/);
  f.choose(/零号回声/);
  assert.equal(f.data('run.finaleId'),'mirror');
  assert.equal(f.data('run.mirrorProtocol'),'split');assert.equal(f.data('state'),'run');
  f.evaluate('run.objs=[];run.bolts=[];run.gun=999;run.spawnBoss();hud(true)');
  assert.match(f.nodes.bossName.textContent,/侧镜.*核心免伤/);
  f.evaluate('run.boss.mirror.readTime=0;run.enterMirrorPair(run.boss);hud(true)');
  assert.match(f.nodes.bossName.textContent,/打核心无效/);
  f.evaluate('run.x=run.target=-.65;run.hit(run.objs.find(o=>o.sealRole==="pair"&&o.side<0),300);hud(true)');
  assert.match(f.nodes.bossName.textContent,/右侧击破.*\d/);
  f.evaluate('events("graze",{grazePoints:0})');assert.match(f.data('floaters.at(-1).text'),/擦边.*回充/);
}
{
  const saved={records:[],rift:{sidegrade:'weave',badges:{mirrorRelay:1234}}};
  const f=fixture(saved);
  f.click('rift');f.choose(/破阵模块/);
  assert(!f.choose(/折光模块/).disabled);
  assert.equal(f.save().rift.badges.mirrorRelay,1234);
  f.choose(/返回裂隙行动/);f.choose(/标准行动/);f.choose(/蜂鸟/);
  f.nodes.doptions.children[0].click();
  assert.equal(f.data('run.sidegrade'),'weave');
  const g=fixture({records:[],rift:{sidegrade:'weave',badges:{}}});
  g.click('rift');g.choose(/标准行动/);g.choose(/蜂鸟/);g.nodes.doptions.children[0].click();
  assert.equal(g.data('run.sidegrade'),'standard','an unavailable module falls back at launch');
}
{
  const f=fixture(null);
  start(f);
  assert.equal(f.audio.filter(r=>r[1]==='play').length,0,'first visit is silent by default');
  f.click('sound');
  assert.equal(f.save().sound,true);assert(f.audio.some(r=>r[1]==='play'));
  key(f,'Escape');
  assert.equal(f.data('state'),'paused');
  assert(f.audio.some(r=>r[1]==='cancel'));
  assert.deepEqual(f.audio.findLast(r=>r[1]==='target').slice(0,3),['gain','target',0]);
  const controls=(n,id)=>n?.id===id?n:n?.children?.map(ch=>controls(ch,id)).find(Boolean);
  const volume=controls(f.nodes.doptions,'volume'), motion=controls(f.nodes.doptions,'lowMotion');
  assert(volume&&motion,'pause should expose sound and motion controls');
  volume.value=25;volume.fire('input');volume.fire('change');
  assert.equal(f.save().volume,25);
  const gain=f.audio.findLast(r=>r[1]==='target')[2];
  assert(Math.abs(gain-.86*Math.pow(.25,1.25))<1e-6,'slider scales the one gain bus');
  volume.value=0;volume.fire('input');volume.fire('change');
  assert.equal(f.save().sound,false);assert.equal(f.save().volume,25,'mute remembers last volume');
  const played=f.audio.filter(r=>r[1]==='play').length;
  f.evaluate('events("warn",{});events("fire",{});');
  assert.equal(f.audio.filter(r=>r[1]==='play').length,played,'mute blocks both warning and shot cues');
  motion.checked=false;motion.fire('change');assert.equal(f.save().reducedMotion,false);
  const persisted=fixture(f.save());
  assert.equal(persisted.data('profile.volume'),25);assert(!persisted.data('profile.sound'));
  assert.equal(persisted.nodes.shell.dataset.reduce,'false','user motion preference overrides inherited system setting');
}
{
  const f=fixture(null);
  f.click('rift');f.choose(/标准行动/);f.choose(/蜂鸟/);f.nodes.doptions.children[0].click();
  fixtureKillBoss(f);f.choose(/应急装甲/);f.nodes.doptions.children[0].click();
  fixtureKillBoss(f);f.choose(/轨翼联动/);f.nodes.doptions.children[0].click();
  f.choose(/零号回声/);
  f.evaluate(`
    run.objs=[];run.bolts=[];run.gun=999;
    run.spawnBoss();const e=run.boss;e.shield=0;e.mirror.readTime=0;
    const chooseSide=(kind,side)=>{run.x=run.target=side*.65;run.hit(run.objs.find(o=>o.sealRole===kind&&o.side===side&&o.hp>0),500);};
    chooseSide('choice',-1);run.hit(e,20000);run.charge=100;run.pulse();
    if(e.phase===0)run.hit(e,20000);
    chooseSide('pair',-1);chooseSide('pair',1);
    run.hit(e,20000);run.charge=100;run.pulse();
    if(run.phase==='run')run.hit(e,20000);
  `);
  f.step(60);
  assert.equal(f.data('state'),'result');
  assert.match(f.nodes.dbody.textContent,/双镜不坠/);
  const save=f.save();
  assert.equal(save.rift.runs,1);assert.equal(save.rift.cleared,1);
  assert.equal(save.rift.contracts.length,3);
  assert(save.rift.badges.mirrorRelay>0);assert.equal(save.rift.redBest,0);
  assert.equal(save.records.length,1);assert.equal(save.records[0].won,true);
  f.step(60);assert.deepEqual(f.save(),save,'terminal reward recorded once');
  const reload=fixture(save);
  reload.click('rift');reload.choose(/破阵模块/);
  assert(!reload.choose(/折光模块/).disabled,'a legitimate no-reset victory unlocks the module across reload');
}
}
// Reuse the DOM fixture for adjacent V6 profile/controls suites without exporting private user data.
module.exports={fixture,start,key,snapshot,fixtureKillBoss};
if(require.main===module){runSuite();console.log('Profile and input contracts passed: save migration/repair, denied storage, Rift loss, keyboard/touch parity, pause cancellation, audio bus and mute, Mirror HUD and routing.');}

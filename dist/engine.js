(function(root){
'use strict';
const cap=(x,a,b)=>Math.max(a,Math.min(b,x));
const zones=[
 {name:'雨港高架',boss:'港区哨卫',tone:'#8fffe5',sky:'#0a173a',fog:'#196875',move:['定点锁定','双重追击']},
 {name:'赤砂熔区',boss:'熔炉主机',tone:'#ffc08d',sky:'#2d1332',fog:'#8a3f45',move:['交替熔流','熔流夹击']},
 {name:'极光核心',boss:'极光母舰',tone:'#bbadff',sky:'#131439',fog:'#394288',move:['棱镜光栅','极光裂隙']}
];
const gates=[
 {id:'wing',label:'+2',name:'僚机',detail:'扩展火力覆盖',c:'#91ffe2'},
 {id:'power',label:'+28%',name:'火力',detail:'每发伤害提升',c:'#ffbd93'},
 {id:'rate',label:'+22%',name:'射速',detail:'提高开火频率',c:'#b9aaff'},
 {id:'shield',label:'+38',name:'修复',detail:'修复机体',c:'#89d9ff'},
 {id:'charge',label:'+45%',name:'储能',detail:'填充超载',c:'#f9db85'},
 {id:'risk',label:'×1.6',name:'火力 −22血',detail:'火力 ×1.6，机体 −22',c:'#ff819f'}
];
const cards=[
 {id:'arc',name:'连锁导体',detail:'脉冲在附近两名敌人之间跳跃，附加 45% 伤害。'},
 {id:'leech',name:'回收护盾',detail:'每摧毁 6 个目标，恢复 12 点机体。'},
 {id:'nova',name:'超载线圈',detail:'超载伤害提升 65%，释放后保留 20% 电量。'},
 {id:'swarm',name:'蜂群协议',detail:'立刻增援 3 架僚机，扩大齐射宽度。'},
 {id:'core',name:'晶核外壳',detail:'机体上限增加 35 点，立即修复 40 点。'},
 {id:'rapid',name:'共振阵列',detail:'本局射速和火力各提升 20%。'}
];
const frames=[
 {id:'wing',name:'蜂群 · 蜂鸟',role:'广域拦截',detail:'初始 3 架，散射覆盖更宽；单点伤害较低。',tone:'#94ffe6'},
 {id:'lance',name:'穿甲 · 长矛',role:'定点破甲',detail:'窄束高伤；稳住约半秒可穿透敌阵并削穿护甲，横移会打断。',tone:'#ffc189'},
 {id:'reactor',name:'超载 · 方舟',role:'爆发清场',detail:'普攻较弱；充能快，超载更强并保留 24% 电量。',tone:'#c6b6ff'}
];
const doctrines=[
 [
  {id:'fork',name:'分叉导体',detail:'命中可跳向邻机，附加 52% 伤害；主束伤害 −17%。'},
  {id:'bulwark',name:'应急装甲',detail:'上限 +30，修复 +38；获得的超载电量 −22%。'},
  {id:'overclock',name:'过载协议',detail:'超载伤害 +50%；普通攻击再降 12%，但击破时充能 +30%。'}
 ],[
  {id:'stagger',name:'破壳弹头',detail:'护甲减伤显著下降，每轮可贯穿一名目标；射速 −12%。'},
  {id:'swivel',name:'轨翼联动',detail:'增援两架，射速 +24%，散射更宽；主束伤害 −12%。'},
  {id:'capacitor',name:'逆流电池',detail:'擦边额外充能 10%，超载后至少保留 24%；机体上限 −20。'}
 ]
];
const operations={
 cross:{name:'双翼突入',tip:'红菱冲过防线会伤机体，优先拦截',tone:'#ff8fa6'},
 wall:{name:'装甲突破',tip:'橙色重甲：集火打碎，或用超载',tone:'#ffc384'},
 link:{name:'链式干扰',tip:'紫色信标保护别处的目标，先打信标',tone:'#d5b5ff'},
 triad:{name:'交叉封锁',tip:'两枚信标各自护一队；先破紫色信标',tone:'#ff7eac'}
};
const schedules=[
 [[3.9,'cross'],[13.85,'wall'],[25.5,'cross']],
 [[5.1,'wall'],[13.9,'link'],[24.7,'wall']],
 [[4.9,'link'],[13.6,'cross'],[24.8,'link']]
];
const burn={...gates[5],label:'×1.5',name:'火力 −30血',detail:'火力 ×1.5，机体 −30，电量 −30%',energyCost:30};
const tempoGate={id:'tempo',name:'破阵',label:'+28%',c:'#ffc777',detail:'破阵进度增加 28 点'};
const wager={hull:18,charge:28,refund:12};
const reprisals=[
 {id:'needle',name:'双翼夹冲',tip:'左右目标几乎同时越线。横扫编队，别守在一边。',tone:'#ffbd7c'},
 {id:'proxy',name:'信标反扑',tip:'先拆信标，才能击破另一侧的受盾目标。',tone:'#d8aaff'},
 {id:'anvil',name:'重甲压阵',tip:'重甲走中间，两侧随后推进。破甲后立刻转向。',tone:'#ffa874'}
];
const wakeStyle={wing:{name:'裂翼形态',tip:'横扫两翼，扇射撕开敌阵',c:'#ffe39c'},
 lance:{name:'极锋形态',tip:'不必停稳，穿透队列',c:'#ffc990'},
 reactor:{name:'流星形态',tip:'横移锁定，星束追上邻近目标',c:'#d7c6ff'}};
const relayModes={
 sweep:{name:'横扫接力',hint:'稳住打亮，再去对侧，横扫整线并觉醒',tone:'#88fff0'},
 pull:{name:'聚束接力',hint:'稳住打亮，再去对侧，把敌群拉到落点',tone:'#ffd492'}
};
const relayShape={read:.65,aim:.60,cross:2.20,crossX:.53,land:.18,follow:2.35};
const finales=[
 {id:'classic',name:'原定航线',detail:'继续挑战本区守门核心，完成原定突围。',tone:'#94ffe6'},
 {id:'mirror',name:'镜核·零号回声',detail:'挑战最终替代首领。选左镜或右镜改写攻击，追踪你的旧轨迹，最后限时拆掉两块连镜。',tone:'#d4bcff'}
];
const mirrorProtocols={
 echo:{name:'追影谱',detail:'回声复刻约一秒前的轨迹，看到预警再换线。'},
 split:{name:'分轨谱',detail:'边缘先扫、中心后扫；先入中线，再换到指定侧。'}
};
const rifts=[
 {id:'redshift',zone:0,name:'红移疾走',detail:'突入机快 26%，并从两翼交替冲线；全拦截多修 8 点。',tone:'#ff91a3',waves:['cross','cross','link']},
 {id:'blackout',zone:0,name:'断电雨港',detail:'没有自然超载充能；干扰信标成双，完整拦截补电 26%。',tone:'#9ff5ff',waves:['link','wall','link']},
 {id:'iron',zone:1,name:'熔铁峡道',detail:'重甲装甲厚 65%；每次破甲额外攒 24 点破阵。',tone:'#ffb384',waves:['wall','wall','cross']},
 {id:'toll',zone:1,name:'以伤换路',detail:'强化门不会修血；完美拦截回 14 点，破阵连锁额外回 10 点。',tone:'#ffdb85',waves:['cross','wall','cross']},
 {id:'echo',zone:2,name:'极光回声',detail:'普通敌阵两次折返；满电超载后保留额外 20% 电量。',tone:'#d0aaff',waves:['wall','cross','link']},
 {id:'mirror',zone:2,name:'无光镜海',detail:'首领频繁攻击，预警时间不减少；每次擦边额外攒 22 点破阵。',tone:'#a1afef',waves:['link','cross','wall']}
];
const upgrades=[
 {id:'standard',name:'均衡模块',detail:'6 段破阵，兼顾扫群和打核心。'},
 {id:'relay',name:'接力模块',detail:'8 段破阵，单次伤害下降；善于扫清多路敌群。',badge:'runner'},
 {id:'core',name:'破核模块',detail:'4 段破阵，打核心与装甲更强；扫群能力下降。',badge:'duelist'},
 {id:'weave',name:'折光模块',detail:'6 段破阵从你这一侧起跳，优先左右交叉；最多命中同一首领 2 段。',badge:'mirrorRelay'}
];
const medals=[
 {id:'runner',name:'无漏防线',detail:'单次裂隙全拦截至少 7 批，且击破全部首领。',unlock:'接力模块'},
 {id:'duelist',name:'核心猎手',detail:'单次裂隙用破阵给首领累计造成 360 点伤害，且击破全部首领。',unlock:'破核模块'},
 {id:'architect',name:'裂隙制图师',detail:'在通关路线中累计完成 6 种不同契约。'},
 {id:'wing',name:'蜂鸟王牌',detail:'用蜂鸟通关裂隙，在同一局完成 3 次破阵连锁。'},
 {id:'lance',name:'长矛王牌',detail:'用长矛通关裂隙，在同一局击破 4 块护甲。'},
 {id:'reactor',name:'方舟王牌',detail:'用方舟通关裂隙，在同一局释放 5 次超载。'},
 {id:'redline',name:'压线突围',detail:'红线档通关。全程漏网必须少于 3 架。'}
];
const mirrorMedals=[{id:'mirrorRelay',name:'双镜不坠',detail:'裂隙镜核路线通关，且两块连镜没有复原。',unlock:'折光模块'}];
function riftChoices(seed,stage,exclude=[]){
 const choices=rifts.filter(c=>!exclude.includes(c.id));
 if(choices.length<2)return choices;
 const n=(Math.imul((seed>>>0)^Math.imul(stage+1,0x9e3779b1),0x85ebca6b)^(seed>>>11))>>>0;
 const a=choices[n%choices.length];
 const other=choices.filter(c=>c.zone!==a.zone);
 return [a,other[(n>>>13)%other.length]||choices.find(c=>c!==a)];
}
function riftMedals(r,previous={}){
 if(r.mode!=='rift'||r.phase!=='won')return [];
 const b=r.tactics,all=new Set([...(previous.contracts||[]),...r.riftPath]);
 const flags={runner:b.cleared>=7,duelist:b.finisherBossDamage>=360,architect:all.size===rifts.length,
  wing:r.frame.id==='wing'&&b.finishStreaks>=3,
  lance:r.frame.id==='lance'&&b.breaks>=4,reactor:r.frame.id==='reactor'&&b.pulses>=5,redline:r.redline,
  mirrorRelay:r.finaleResult?.id==='mirror'&&r.finaleResult.pairRetries===0};
 return [...medals,...mirrorMedals].filter(m=>flags[m.id]&&!previous.badges?.[m.id]);
}
const dailyPlan=(now=Date.now())=>{
 const day=Math.floor((now+8*3600000)/86400000);
 return {key:new Date(day*86400000).toISOString().slice(0,10),seed:Math.imul(day,2654435761)>>>0,zone:day%3};
};
function route(mode,now=Date.now()){
 return mode==='daily'?dailyPlan(now):{key:null,seed:Math.floor(Math.random()*4294967296),zone:0};
}
class Run{
 constructor(mode='campaign',mods={},emit=()=>{},seed=1301,zone=0,frame='wing',options={}){
  if(mode==='daily'||mode==='rift')mods={};
  Object.assign(this,{mode,emit,seed,phase:'run',stage:0,offset:mode==='daily'?zone:0,d:0,time:0,sim:0,x:-.5,target:-.5,wing:1,power:1,rate:1,
   hp:100+15*(mods.hull||0),hpMax:100+15*(mods.hull||0),charge:32+10*(mods.cell||0),score:0,kills:0,combo:0,peak:0,dodges:0,
   bosses:0,gun:0,levelTime:0,waveAt:1.25,gateAt:3.1,pair:0,uid:0,objs:[],bolts:[],perks:{},fx:0,boss:null});
  this.power+=.09*(mods.amp||0);
  this.rift=mode==='rift';
  this.tactical=mode==='campaign'||this.rift;
  this.finaleId=this.tactical&&options.finale==='mirror'?'mirror':'classic';
  this.mirrorProtocolOverride=['echo','split'].includes(options.mirrorProtocol)?options.mirrorProtocol:null;
  this.mirrorProtocol=this.mirrorProtocolOverride||'echo';
  if(this.rift){
   this.riftSeed=seed>>>0;
   this.redline=options.pressure==='redline';
   const first=riftChoices(this.riftSeed,0);
   this.contract=first.find(c=>c.id===options.route)||first[0];
   this.riftPath=[this.contract.id];
   this.sidegrade=upgrades.find(x=>x.id===options.sidegrade)?.id||'standard';
  }
  if(this.tactical){
   this.frame=frames.find(f=>f.id===frame)||frames[0];
   this.focus=0;this.opIndex=0;this.objective=null;this.primary=1;this.circuit=1;
   this.momentum=0;this.sequence=null;this.wake=null;this.fork=null;this.counter=null;this.forkUsed=false;this.forkPending=false;
   this.relay=null;this.relayRound=0;this.relayUid=0;
   this.encounterSeed=seed>>>0;
   this.tactics={cleared:0,leaks:0,gates:0,passes:0,breaks:0,expose:0,pulses:0,finishers:0,finisherHits:0,finishStreaks:0,firstFinisherAt:null,finisherBossDamage:0,
    relayArms:0,relayBursts:0,sweepBursts:0,pullBursts:0,relayFollows:0,firstRelayAt:null};
   if(this.frame.id==='wing')this.wing=3;
   if(this.frame.id==='lance')this.primary=1.16;
   if(this.frame.id==='reactor'){this.primary=.79;this.circuit=1.36;this.charge+=18;}
  }
  this.bossAt=mode==='daily'?29:36;
  this.spawnGate(31);this.pair=1;
 }
 rnd(){this.seed=(1664525*this.seed+1013904223)>>>0;return this.seed/4294967296;}
 locale(){return this.contract?.zone??(this.stage+this.offset)%3;}
 zone(){return zones[this.locale()];}
 energy(n){this.charge=Math.min(100,this.charge+n*(this.circuit||1));}
 tempo(n){
  if(!this.tactical||this.sequence||this.phase!=='run')return;
  const before=this.momentum;this.momentum=Math.min(100,this.momentum+n);
  if(before<100&&this.momentum>=100)this.emit('ready',{});
 }
 routeChoices(){return this.rift&&this.stage<2?riftChoices(this.riftSeed,this.stage+1,this.riftPath):[];}
 pickMirrorProtocol(routeId,doctrineId){
  return this.mirrorProtocolOverride||((this.rift?['iron','toll','echo'].includes(routeId||this.contract?.id):doctrineId==='stagger')?'split':'echo');
 }
 finaleChoices(routeId,doctrineId){
  if(!this.tactical||this.phase!=='upgrade'||this.stage!==1)return [];
  const protocol=this.pickMirrorProtocol(routeId,doctrineId),memo=mirrorProtocols[protocol];
  return [finales[0],{...finales[1],protocol,detail:'【'+memo.name+'】'+memo.detail+' 左右选镜，最后再破一对连镜。'}];
 }
 powerCap(){return this.tactical?3.4:16;}
 wingCap(){return this.tactical?13:18;}
 gateOption(e){return this.tactical&&Math.abs(this.x)<.11?null:e.opts[this.x<0?0:1];}
 canAffordFork(opt){return opt?.fork!=='risk'||this.hp>wager.hull&&this.charge>=wager.charge;}
 awaken(cause,duration){
  if(!this.tactical||this.phase!=='run')return false;
  const style=wakeStyle[this.frame.id];
  if(this.wake){this.wake.left=Math.max(this.wake.left,duration);this.wake.full=Math.max(this.wake.full,duration);}
  else this.wake={left:duration,full:duration,cause,clutchLeft:0,...style};
  if(cause==='clutch')this.wake.clutchLeft=Math.max(this.wake.clutchLeft,duration);
  this.gun=Math.min(.075,this.gun);
  this.emit('awaken',{cause,...style,x:this.x});
  return true;
 }
 openRelay(round){
  // Relay-only bodies have a separate ID range. Just seeing or ignoring one
  // must not change the sine phases of the ordinary enemy formations.
  const r={id:--this.relayUid,round,phase:'choose',kind:null,originSide:0,targetSide:0,left:4.75,max:4.75,
   readLeft:relayShape.read,liveAt:this.sim+relayShape.read,aim:0,aimSide:0,aimNeed:relayShape.aim,
   crossX:relayShape.crossX,land:0,landNeed:relayShape.land,follow:null};
  this.relay=r;this.relayRound=round;
  for(const side of [-1,1]){
   const mode=(side<0)===(round===1)?'sweep':'pull',x=side*.59;
   const hp=round===1?21:26;
   this.objs.push({type:'relayNode',side,mode,x,base:x,z:30+(side>0?3:0),hp,max:hp,uid:--this.relayUid,relayId:r.id,...relayModes[mode]});
  }
  this.emit('relayOpen',{...r});
 }
 relayCanTake(node,shot){
  const r=this.relay;
  return !!r&&r.phase==='choose'&&node.relayId===r.id&&r.readLeft<=0&&shot.auto===true&&
   shot.born>=r.liveAt-1e-7&&shot.origin*node.side>=.28&&this.x*node.side>=.32;
 }
 hitRelayNode(node,n,shot){
  if(!this.relayCanTake(node,shot))return;
  const r=this.relay,aligned=r.aimSide===node.side&&r.aim>=r.aimNeed;
  node.hp=Math.max(aligned?0:1,node.hp-n);node.flash=.11;
  if(node.hp>0){this.emit('hit',node);return;}
  r.phase='cross';r.kind=node.mode;r.originSide=node.side;r.targetSide=-node.side;
  r.max=relayShape.cross;r.left=r.max;r.land=0;r.tone=node.tone;r.source={x:node.x,z:node.z};
  r.landingX=r.targetSide*.59;
  this.tactics.relayArms++;
  // The opposite pad stays visible as the receiver, but no longer takes shots.
  for(const e of this.objs)if(e.type==='relayNode'&&e.relayId===r.id){
   if(e.side===r.targetSide){e.receiver=true;e.x=e.base=r.landingX;e.hp=1;e.max=1;e.name='接力落点';e.tone=node.tone;e.hint='越过中线，稳到这里';}
   else {e.hp=0;e.done=true;}
  }
  this.emit('relayArmed',{...r});
 }
 clearRelayNodes(id){
  for(const o of this.objs)if(o.type==='relayNode'&&o.relayId===id){o.hp=0;o.done=true;}
 }
 tickRelay(dt){
  if(this.stage!==0)return;
  const r=this.relay;
  if(!r){
   if(this.relayRound===0&&this.levelTime>=2.55)this.openRelay(1);
   else if(this.relayRound===1&&this.levelTime>=18.0&&this.levelTime<22&&!this.fork&&!this.counter&&!this.sequence&&!this.boss)this.openRelay(2);
   return;
  }
  r.left=Math.max(0,r.left-dt);
  if(r.phase==='choose'){
   r.readLeft=Math.max(0,r.liveAt-this.sim);
   const side=Math.abs(this.x)>=.40?Math.sign(this.x):0;
   if(!side||side!==r.aimSide||r.readLeft>0){r.aim=0;r.aimSide=side;}
   if(side&&r.readLeft<=0)r.aim=Math.min(r.aimNeed,r.aim+dt);
  }else if(r.phase==='cross'){
   r.land=this.x*r.targetSide>=r.crossX?Math.min(r.landNeed,r.land+dt):0;
   if(r.land>0)r.sawLanding=true;
   if(r.land>=r.landNeed-1e-8&&r.left>0){this.burstRelay(r);return;}
  }else if(r.follow&&!r.follow.done)r.follow.left=r.left;
  if(r.left<=0){
   this.clearRelayNodes(r.id);this.relay=null;
   if(r.phase!=='burst')this.emit('relayMiss',{round:r.round,kind:r.kind,reason:r.phase==='cross'&&!r.sawLanding?'stayed':'time'});
   else if(r.kind==='pull'&&r.follow&&!r.follow.done)this.emit('relayFollowMiss',{hits:r.follow.hits,need:r.follow.need,round:r.round,reason:'time'});
  }
 }
 burstRelay(r){
  r.phase='burst';this.clearRelayNodes(r.id);
  this.tactics.relayBursts++;
  if(this.tactics.firstRelayAt===null)this.tactics.firstRelayAt=this.time;
  const view=e=>({x:e.x,z:e.z,type:e.type,uid:e.uid}),values={...relayModes[r.kind]},hits=[],pulled=[];
  const candidates=this.objs.filter(o=>o.hp>0&&o.z>6&&o.z<=83&&o.type!=='relayNode'&&o.type!=='blast'&&o.type!=='boss'&&o.type!=='mirrorSeal');
  let charge=0;
  if(r.kind==='sweep'){
   this.tactics.sweepBursts++;this.tempo(13);r.left=r.max=.72;
   // The circuit clears the convoy airspace, but authored red-diamond raids
   // still require good targeting. Never let the sweep replace interception.
   candidates.sort((a,b)=>Number(!!a.objective)-Number(!!b.objective)||a.z-b.z);
   for(const e of candidates.slice(0,6)){
    const hp=e.hp,armor=e.armor;
    const damage=e.objective?Math.min(16,e.hp-1):78;
    if(damage>0)this.hit(e,damage,{relay:true,pierce:true});
    if(e.hp!==hp||e.armor!==armor)hits.push(view(e));
   }
   this.awaken('relaySweep',2.50);
  }else{
   this.tactics.pullBursts++;
   charge=Math.min(100-this.charge,24);this.charge+=charge;this.tempo(9);
   const pack=candidates.filter(o=>!o.objective&&o.z<=71).sort((a,b)=>a.z-b.z).slice(0,5);
   // Draw in a replacement formation only when the lane is nearly empty,
   // so the follow-through is playable even after a quick clear.
   for(let i=pack.length;i<3;i++){
    const x=r.originSide*[.70,.28,-.68][i],z=51+i*5,hp=25+r.round*3;
    const e={type:'scout',x,base:x,z,hp,max:hp,uid:--this.relayUid,relayEscort:r.id};
    this.objs.push(e);pack.push(e);
   }
   r.left=r.max=relayShape.follow;
   r.follow={need:Math.min(3,Math.max(2,pack.length-1)),hits:0,left:r.left,max:r.max,done:false};
   if(pack.length<2){r.follow=null;r.left=r.max=.72;}
   pack.forEach((e,i)=>{
    e.relayMark=r.id;
    // Keep position over multiple ticks so ordinary lateral movement is not re-applied on top.
    e.relayPull={x:e.x,goal:cap(this.x+(i%2?.07:-.07),-.93,.93),zAim:Math.max(12,e.z-9),left:1.6};
    pulled.push(view(e));
   });
  }
  this.emit('relayBurst',{kind:r.kind,round:r.round,originSide:r.originSide,targetSide:r.targetSide,x:this.x,z:r.source.z,hits,pulled,charge,...values});
 }
 relayFollow(e,shot){
  const r=this.relay;
  if(!r?.follow||r.kind!=='pull'||r.follow.done||e.relayMark!==r.id||shot.auto!==true||this.x*r.targetSide<r.crossX)return;
  r.follow.hits++;
  this.emit('relayFollow',{hits:r.follow.hits,need:r.follow.need,round:r.round});
  if(r.follow.hits<r.follow.need)return;
  r.follow.done=true;r.left=Math.min(r.left,.92);this.tactics.relayFollows++;this.tempo(19);
  this.awaken('relayPull',2.65);
  this.emit('relayFinish',{hits:r.follow.hits,need:r.follow.need,x:e.x,z:e.z,tone:r.tone,round:r.round});
 }
 revealFork(){
  if(!this.tactical||this.forkUsed||this.boss||this.levelTime>=this.bossAt-8.75){this.forkPending=false;return false;}
  // Fold an existing gate into the fork rather than drawing one two-way choice over another.
  const gatesAhead=this.objs.filter(o=>o.type==='gate'&&!o.done&&o.z>0);
  const upcoming=gatesAhead.filter(o=>o.z>=23&&o.z<=58).sort((a,b)=>Math.abs(a.z-35)-Math.abs(b.z-35))[0];
  const forkDepth=upcoming?cap(upcoming.z,28,36):36;
  if(gatesAhead.some(o=>o!==upcoming&&Math.abs(o.z-forkDepth)<24)){this.forkPending=true;return false;}
  const salt=Math.imul((this.encounterSeed^(this.encounterSeed>>>16))>>>0,0x85ebca6b)>>>0;
  let variant=reprisals[(salt+this.stage+(this.contract?.zone||0))%reprisals.length];
  if(this.lastCounter===variant.id)variant=reprisals[(reprisals.indexOf(variant)+1)%reprisals.length];
  const sheltered=this.contract?.id==='toll';
  const safe={...gates[sheltered?4:3],name:'补给通道',label:sheltered?'+40% 电量':'+14 机体',detail:sheltered?'避开伏击 · 电量 +40%':'避开伏击 · 电量 +28%',fork:'safe',sheltered};
  const risky={...burn,name:'反扑：'+variant.name,label:'−18 机体',detail:'−28% 电量 · 全清回12并觉醒',energyCost:wager.charge,fork:'risk',variant};
  const fork=upcoming||{type:'gate',uid:++this.uid};fork.z=forkDepth;
  if(!upcoming)this.objs.push(fork);
  fork.opts=this.stage%2?[risky,safe]:[safe,risky];fork.fork=true;fork.variant=variant;
  this.fork=fork;this.forkUsed=true;this.forkPending=false;
  this.emit('fork',{variant});
  return true;
 }
 startCounter(variant){
  this.lastCounter=variant.id;
  const dir=this.x>=0?1:-1,k=this.stage,o={...variant,kind:variant.id,counter:true,leaks:0,remaining:0};
  const add=(type,x,z,hp,link=null,armor=0)=>{
   const e={type,x,base:x,z,hp,max:hp,uid:++this.uid,objective:o,link,armor,armorMax:armor};
   this.objs.push(e);o.remaining++;return e;
  };
  if(variant.id==='needle'){
   add('breach',dir*.76,51,43+12*k);
   add('breach',-dir*.78,56,46+12*k);
   add('breach',dir*.06,64,38+12*k);
   add('breach',-dir*.35,71,32+9*k);
  }else if(variant.id==='proxy'){
   const jam=add('jammer',dir*.69,47,52+16*k);
   add('breach',-dir*.68,55,49+13*k,jam);
   add('breach',dir*.12,58,33+8*k);
   add('breach',dir*.42,67,40+11*k);
  }else{
   add('bulwark',dir*.10,53,71+20*k,null,49+12*k);
   add('breach',-dir*.63,61,42+11*k);
   add('breach',dir*.74,65,43+11*k);
  }
  this.counter=o;this.emit('counter',o);
 }
 spawnGate(z=83){
  const pairs=[[0,1],[1,2],[3,0],[4,2],[1,5],[0,4],[2,3],[4,5]];
  const daily=this.mode==='daily';
  const pairIndex=this.pair===0?0:daily?Math.floor(this.rnd()*pairs.length):(this.pair+this.stage*2)%pairs.length;
  let row=pairs[pairIndex].slice();
  if(daily?this.rnd()>.5:this.pair%2)row.reverse();
  if(this.contract?.id==='toll')row=row.map(v=>v===3?6:v);
  if(this.tactical){
   const maxed=v=>v===0&&this.wing>=this.wingCap()||(v===1||v===5)&&this.power>=this.powerCap()||v===2&&this.rate>=2.54;
   row=row.map((v,i)=>maxed(v)?[4,this.contract?.id==='toll'?6:3,0,1,2,5].find(a=>a!==row[1-i]&&!maxed(a))??4:v);
   if(row[0]===row[1])row[1]=row[0]===4?(this.contract?.id==='toll'?6:3):4;
  }else{
   if(this.wing>=18)row=row.map(v=>v===0?(row.includes(1)?4:1):v);
   if(this.rate>=3.29)row=row.map(v=>v===2?(row.includes(1)?4:1):v);
  }
  this.objs.push({type:'gate',z,opts:row.map(i=>i===6?tempoGate:this.tactical&&i===5?burn:gates[i]),uid:++this.uid});
 }
 apply(opt){
  if(opt.fork){
   if(opt.fork==='safe'||!this.canAffordFork(opt)){
    const sheltered=this.contract?.id==='toll';
    const repair=sheltered?0:Math.min(14,this.hpMax-this.hp);
    const energy=Math.min(100-this.charge,sheltered?40:28);
    const reason=this.hp<=wager.hull?'hull':'charge';
    this.hp+=repair;this.charge+=energy;
    this.emit(opt.fork==='safe'?'forkSafe':'forkBlocked',{repair,energy,cost:wager.hull,chargeCost:wager.charge,reason});
   }else{
    this.hp-=wager.hull;this.charge-=wager.charge;
    if(this.wake)this.wake.left=Math.max(this.wake.left,1.62);
    this.startCounter(opt.variant);
   }
   return;
  }
  switch(opt.id){
   case'wing':this.wing=Math.min(this.wingCap(),this.wing+2);break;
   case'power':this.power*=1.28;break;
   case'rate':this.rate=Math.min(this.tactical?2.54:3.3,this.rate*1.22);break;
   case'shield':this.hp=Math.min(this.hpMax,this.hp+38);break;
   case'charge':this.charge=Math.min(100,this.charge+45);break;
   case'tempo':this.tempo(28);break;
   case'risk':this.power*=this.tactical?1.5:1.6;this.hp=Math.max(1,this.hp-(this.tactical?30:22));if(this.tactical)this.charge=Math.max(0,this.charge-burn.energyCost);break;
  }
  this.power=Math.min(this.powerCap(),this.power);
  if(this.tactical)this.tactics.gates++;
  this.score+=75;this.emit('gate',opt);
 }
 spawnWave(){
  const wave=Math.floor(this.levelTime/2.65);
  const shape=(wave+this.locale()+(this.mode==='daily'?Math.floor(this.rnd()*5):0))%5;
  const count=Math.min(12,(this.tactical?4:5)+Math.floor(this.stage/2)+(wave%4)),hp=16+this.stage*7;
  const drift=(this.rnd()-.5)*.10,echo=this.contract?.id==='echo';
  for(let i=0;i<count;i++){
   let column=(i%4)-1.5, x=column*.41, z=80+Math.floor(i/4)*10+(i%2?2:0), cls='scout';
   if(shape===1){x=column*.42+(wave%2?.22:-.22);z+=Math.abs(column)*4;}
   if(shape===2){x=i%2?.60:-.60;z=80+i*5;}
   if(shape===3){x=column*.48;z+=Math.abs(column)*7;}
   if((i===0&&wave>=2)||i===5&&this.stage>=1)cls=this.locale()===1?'dash':'tank';
   if(shape===4&&i%3===0)cls='dash';
   const max=hp*(cls==='tank'?3.4:cls==='dash'?.8:1);
   x=cap(x+drift,-.92,.92);
   this.objs.push({type:cls,x,z,hp:max,max,uid:++this.uid,base:x,...(echo?{echo:true}:null)});
  }
 }
 spawnOperation(kind){
  const stage=this.stage,seq=this.opIndex,dir=stage===0&&seq===1?1:this.rnd()>.5?1:-1;
  const objective={kind,remaining:0,leaks:0,...operations[kind]};
  const add=(type,x,z,hp,link=null,armor=0)=>{
   const e={type,x,z,hp,max:hp,base:x,uid:++this.uid,objective,link,armor,armorMax:armor};
   this.objs.push(e);objective.remaining++;return e;
  };
  if(kind==='cross'){
   add('breach',dir*.72,seq===1?58:65,38+20*stage);
   add('breach',-dir*.64,77,41+19*stage);
   if(stage===2||seq===3)add('breach',dir*.1,88,42+13*stage);
  }else if(kind==='wall'){
   const heavy=add('bulwark',dir*.64,57,75+26*stage,null,(48+17*stage)*(this.contract?.id==='iron'?1.65:1));
   add('breach',-dir*.60,81,44+18*stage);
   if(stage)add('breach',heavy.x+dir*.16,92,42+12*stage);
  }else if(kind==='triad'){
   const jam=add('jammer',dir*.72,52,100+32*stage);
   const twin=add('jammer',-dir*.68,57,90+31*stage);
   add('breach',-dir*.25,49,72+27*stage,jam);
   add('breach',dir*.22,57,76+28*stage,twin);
  }else {
   const jam=add('jammer',dir*.64,56,53+23*stage);
   add('breach',-dir*.66,76,49+20*stage,jam);
   if(this.contract?.id==='blackout'){
    const twin=add('jammer',-dir*.2,63,43+18*stage);
    add('breach',dir*.12,87,49+10*stage,twin);
   }else if(stage===2)add('breach',-dir*.21,89,48,jam);
  }
  this.objective=objective;this.emit('operation',objective);
 }
 finishTarget(e,leak){
  const o=e.objective;if(!o||e.resolved)return;e.resolved=true;
  if(leak){
   o.leaks++;if(!o.counter||this.redline)this.tactics.leaks++;
   if(this.redline&&this.tactics.leaks>=3)this.lossReason='红线：第三架目标越线';
   if(e.type==='jammer')this.charge=Math.max(0,this.charge-27);
   // Strategic breaches hurt the whole formation, irrespective of the current lane.
   this.damage(e.type==='bulwark'?29:e.type==='jammer'?17:21,true);
   this.emit('breach',e);
   if(this.lossReason&&this.phase==='run'){this.phase='lost';this.emit('lost',{});}
  }
  if(--o.remaining===0){
   if(o.counter){
    this.counter=null;
    if(o.leaks===0&&this.phase==='run'){
     const hp=this.hp;
     this.hp=Math.min(this.hpMax,this.hp+wager.refund);this.score+=260;
     this.awaken('counter',4.25);
     this.emit('counterWin',{kind:o.kind,repair:Math.ceil(this.hp-hp),x:e.x,z:e.z});
    }else if(this.phase==='run')this.emit('counterLost',{kind:o.kind});
    return;
   }
   if(o.leaks===0){
    this.tactics.cleared++;this.score+=350;
    this.energy(this.contract?.id==='blackout'?26:10);
    this.tempo(45);
    const repair=this.contract?.id==='redshift'?8:this.contract?.id==='toll'?14:0;
    if(repair)this.hp=Math.min(this.hpMax,this.hp+repair);
    this.emit('intercept',o);
   }
   if(this.objective===o)this.objective=null;
  }
 }
 spawnBoss(){
  const expert=this.tactical&&this.stage===2&&this.finaleId==='mirror';
  const max=expert?1240:this.tactical?725+this.stage*280:610+this.stage*540;
  const e={type:'boss',x:0,z:48,hp:max,max,name:expert?'零号回声':this.zone().boss,shield:expert?.85:1.65,uid:++this.uid,volley:expert?1.96:1.05,step:0,
             phase:0,age:0,phaseAge:0,pattern:expert?'选镜':'',open:expert?0:this.tactical?2.15:0,closed:false};
  if(expert){
   e.signature='mirror';
   e.mirror={act:'choose',branch:null,locked:true,readTime:1.35,breakTime:0,breakMax:0,sealIds:[],pairRetries:0,prime:0,requiredSide:0,trails:[],sampleIn:0,credited:new Set(),
    reflectReady:false,volleySize:0,hitInVolley:false,rallyAct:null,quietHint:6.0,issuedAct:null,huntResolved:false,finalResolved:false,huntWait:false,lastStand:false,
    protocol:this.mirrorProtocol,protocolName:mirrorProtocols[this.mirrorProtocol].name,railBeat:0,railPending:false,activeVolley:null,grazePaid:{}};
   this.bolts=[];this.gun=Math.max(this.gun,1.13);
  }else e.pattern=this.zone().move[0];
  this.boss=e;this.objs.push(e);this.emit('boss',e.name);
  if(expert){
   this.addMirrorSeal(e,-1,'choice');this.addMirrorSeal(e,1,'choice');
   this.mirrorCue(e,'选镜',e.mirror.protocolName+'。左镜短窗加一次折镜，右镜压力更大但开窗更长。');
  }
 }
 mirrorCue(e,title,tip,kind='mirrorCue'){
  const m=e.mirror;
  this.emit(kind,{act:m.act,branch:m.branch,title,tip,x:e.x,z:e.z});
 }
 addMirrorSeal(e,side,sealRole,restored=false){
  const m=e.mirror,left=side<0,first=sealRole==='choice';
  const max=first?82:108+(this.redline?10:0);
  const seal={type:'mirrorSeal',uid:++this.uid,x:side*(first?.67:.63),z:first?(left?31:37):(left?25:33),hp:restored?Math.ceil(max*.63):max,max,
   sealRole,side,tone:first?(left?'#91ffe2':'#ffbd83'):'#d4b3ff',
   name:first?(left?'避锋镜':'迎锋镜'):(left?'左连镜':'右连镜'),
   hint:first?(left?'单线 · 短开窗':'双线 · 长开窗'):'须在同一窗口内击破两块',
   phaseOffset:left?0:1.7};
  seal.base=seal.x;seal.depth=seal.z;
  m.sealIds.push(seal.uid);this.objs.push(seal);
  if(restored)this.emit('mirrorSeal',{...seal,reason:'restored',branch:m.branch});
  return seal;
 }
 breakMirrorSeal(seal){
  const e=this.boss,m=e?.mirror;
  if(!m||!m.locked||!m.sealIds.includes(seal.uid))return;
  m.sealIds=m.sealIds.filter(id=>id!==seal.uid);m.quietHint=6;
  const credit=seal.sealRole+':'+seal.side;
  if(!m.credited.has(credit)){m.credited.add(credit);this.score+=180;this.energy(7);this.tempo(12);}
  if(m.act==='choose'){
   m.branch=seal.side<0?'calm':'bold';
   m.reflectReady=m.branch==='calm';
   m.act='hunt';m.locked=false;m.issuedAct=null;m.railPending=false;m.railBeat=0;
   for(const o of this.objs)if(m.sealIds.includes(o.uid))o.hp=0;
   m.sealIds=[];
   for(const o of this.objs)if(o.type==='blast'&&o.source===e.uid)o.hp=0;
   e.closed=false;e.open=m.branch==='calm'?1.45:2.45;e.volley=Math.max(e.volley,e.open+.45);e.shield=0;e.phaseAge=0;
   e.pattern=m.protocol==='split'?(m.branch==='calm'?'避锋 · 分轨':'迎锋 · 分轨'):(m.branch==='calm'?'避锋 · 单线回声':'迎锋 · 双线回声');
   this.emit('mirrorSeal',{...seal,reason:'chosen',branch:m.branch});
   this.mirrorCue(e,e.pattern,m.protocol==='split'?mirrorProtocols.split.detail:
    m.branch==='calm'?'短窗但可挡一次回声，并反打露核。':'一次完整躲过多道回声，可触发觉醒和长露核。','mirrorShift');
   if(e.clutch&&!e.clutchUsed){e.clutch=false;e.clutchUsed=true;this.awaken('clutch',2.65);}
   return;
  }
  this.emit('mirrorSeal',{...seal,reason:'broken',branch:m.branch});
  if(m.sealIds.length>0){
   m.prime=seal.side;
   m.requiredSide=-seal.side;
   m.breakMax=4.15+Math.min(3,m.pairRetries)*.58;m.breakTime=m.breakMax;
   const other=this.objs.find(o=>m.sealIds.includes(o.uid));
   if(other)other.hp=Math.min(other.hp,Math.ceil(other.max*.87));
   this.mirrorCue(e,'连镜断裂','另一块镜在闪，快换边击破。');
   return;
  }
  m.breakTime=0;m.prime=0;m.requiredSide=0;m.act='final';m.issuedAct=null;m.railPending=false;m.railBeat=0;m.locked=false;e.shield=0;e.closed=false;
  for(const o of this.objs)if(o.type==='blast'&&o.source===e.uid)o.hp=0;
  e.open=m.branch==='calm'?1.58:2.72;e.volley=e.open+.50;e.phaseAge=0;e.step=0;
  e.pattern=m.protocol==='split'?(m.branch==='calm'?'避锋 · 两拍分轨':'迎锋 · 偏侧分轨'):(m.branch==='calm'?'避锋 · 回映':'迎锋 · 裂隙光栅');
  this.mirrorCue(e,'棱壳瓦解',m.protocol==='split'?'趁露核进攻，最后一轮仍要先居中、再转翼。':'连镜已毁。现在瞄准露核，留意最后的回声。','mirrorShift');
  if(e.clutch&&!e.clutchUsed){e.clutch=false;e.clutchUsed=true;this.awaken('clutch',2.65);}
 }
 enterMirrorPair(e){
  const m=e.mirror;
  m.act='pair';m.locked=true;m.issuedAct=null;m.sealIds=[];m.quietHint=6;m.railPending=false;m.railBeat=0;e.phase=1;e.phaseAge=0;e.open=0;e.closed=false;
  e.volley=1.24;e.step=0;e.rage=false;e.clutch=false;e.clutchUsed=false;
  e.pattern='连镜倒计时';e.relocate=this.x<=0?.55:-.55;e.shattered=true;
  for(const o of this.objs)if(o.type==='blast'&&o.source===e.uid)o.hp=0;
  this.addMirrorSeal(e,-1,'pair');this.addMirrorSeal(e,1,'pair');
  this.emit('phase',e);
  this.mirrorCue(e,'双镜连锁','先破一块，再在它复原前击破另一块。','mirrorShift');
 }
 tickMirror(e,dt){
  const m=e.mirror;
  m.readTime=Math.max(0,m.readTime-dt);
  if(m.locked&&(m.quietHint-=dt)<=0){
   m.quietHint=7.2;
   if(m.act==='choose')this.mirrorCue(e,'核心免伤','横移对准左镜或右镜，先把镜片打碎。');
   else if(!m.breakTime)this.mirrorCue(e,'核心免伤','先打任意一块紫镜，再换边打另一块。');
  }
  m.sampleIn-=dt;
  if(m.sampleIn<=0){
   m.sampleIn+=.09;m.trails.push(this.x);
   if(m.trails.length>24)m.trails.shift();
  }
  if(m.act==='pair'&&m.breakTime>0){
   m.breakTime=Math.max(0,m.breakTime-dt);
   if(m.breakTime===0&&m.prime){
    this.addMirrorSeal(e,m.prime,'pair',true);
    m.prime=0;m.requiredSide=0;m.pairRetries++;
    this.mirrorCue(e,'镜面复原','重新击破两块；下一次留给你更多转火时间。');
   }
  }
 }
 mirrorVolley(e){
  const m=e.mirror,bold=m.branch==='bold',sample=n=>m.trails[Math.max(0,m.trails.length-n)]??this.x;
  const recorded=cap(sample(12)*(m.act==='final'&&!bold&&e.step%3===2?-1:1),-.83,.83);
  m.hitInVolley=false;m.volleySize=0;m.issuedAct=m.act;m.railBeat=0;m.railPending=false;
  m.activeVolley=e.phase+':m'+e.step;
  const add=(x,width,delay=0,kind='echo')=>{
   this.addMirrorBlast(e,x,width,.80+delay,kind);
  };
  if(m.protocol==='split'&&(m.act==='hunt'||m.act==='final')){
   m.railPending=true;m.railBeat=1;
   add(-.695,bold?.329:.303,0,'rail-edge');add(.695,bold?.329:.303,0,'rail-edge');
   e.volley=bold?5.55:4.59;
   this.mirrorCue(e,'分轨 · 先居中','边缘先扫，移到中线；下一拍再换翼。');
  }else if(m.act==='final'&&bold&&e.step%2===0){
   const positions=[-.75,-.25,.25,.75];
   const nearest=positions.reduce((a,p,i)=>Math.abs(p-recorded)<Math.abs(positions[a]-recorded)?i:a,0);
   const safe=(nearest+(e.step%4===0?1:3))%4;
   for(let i=0;i<4;i++)if(i!==safe)add(positions[i],.203,0,'prism');
   e.volley=4.26;
  }else{
   add(recorded,m.act==='pair'?.205:bold?.231:.274);
   if(bold&&m.act!=='choose'||m.act==='pair'&&e.step%2===1){
    const ghost=cap(sample(18),-.82,.82);
    const counterpart=Math.abs(ghost-recorded)>.48?ghost:(recorded>=0?-.64:.64);
    add(counterpart,m.act==='pair'?.19:.23,.22);
   }
   e.volley=m.act==='choose'?3.05:m.act==='pair'?3.08:bold?4.12:3.13;
  }
  if(e.rage)e.volley-=.24;
  e.step++;e.open=0;e.closed=true;
  this.emit('warn',e);
 }
 addMirrorBlast(e,x,width,armed,kind){
  this.objs.push({type:'blast',uid:++this.uid,x,z:21,width,armed,windup:armed,hp:1,source:e.uid,volley:e.mirror.activeVolley,kind});
  e.mirror.volleySize++;
 }
 mirrorRailSecond(e){
  const m=e.mirror,bold=m.branch==='bold';
  m.railPending=false;m.railBeat=2;
  this.addMirrorBlast(e,0,bold?.39:.30,.80,'rail-center');
  if(m.act==='final'&&bold){
   const safe=e.step%2===1?1:-1;
   this.addMirrorBlast(e,-safe*.72,.30,.80,'rail-edge');
   this.mirrorCue(e,'分轨 · 转'+(safe>0?'右翼':'左翼'),'中线和一侧同步扫过，向'+(safe>0?'右':'左')+'转翼！');
  }else this.mirrorCue(e,'分轨 · 转翼','中线开始扫，换到任一侧外翼。');
  this.emit('warn',e);
 }
 mirrorImpact(blast){
  const e=this.boss,m=e?.mirror;
  if(!m||blast.source!==e.uid)return false;
  m.hitInVolley=true;
  if(m.locked||!m.reflectReady)return false;
  m.reflectReady=false;e.open=1.76;e.closed=false;e.volley=Math.max(e.volley,2.04);
  this.tempo(19);
  for(const o of this.objs)if(o.type==='blast'&&o.source===e.uid&&o.volley===blast.volley)o.hp=0;
  this.resolveMirrorEcho(e);
  this.mirrorCue(e,'折镜挡击','挡住这道回声，立刻反打露核。','mirrorPrize');
  this.emit('expose',e);
  return true;
 }
 resolveMirrorEcho(e){
  const m=e.mirror;
  if(!m||m.issuedAct!==m.act)return;
  if(m.act==='hunt')m.huntResolved=true;
  if(m.act==='final')m.finalResolved=true;
  m.issuedAct=null;m.railPending=false;m.railBeat=0;
 }
 mirrorSealAvailable(seal){
  const m=this.boss?.mirror;
  return !!m?.locked&&m.readTime<=0&&(!m.requiredSide||this.x*m.requiredSide>=.20&&seal.side===m.requiredSide);
 }
 // Warnings and collision checks use the same lane interval. Every volley leaves a safe route.
 volley(e){
  if(e.mirror){this.mirrorVolley(e);return;}
  const phase=e.phase,index=this.locale(),sign=Math.floor(e.step/(phase?2:1))%2===0?1:-1,aim=cap(this.x,-.83,.83);
  const add=(x,width,delay=0)=>{
   const armed=(phase?.72:.87)+delay;
   this.objs.push({type:'blast',uid:++this.uid,x,z:21,width,armed,windup:armed,hp:1,source:e.uid,volley:e.phase+':'+e.step});
  };
  if(index===0){
   add(aim,phase?.235:.20);
   if(phase)add(aim+(aim>0?-.57:.57),.16,.31);
  }else if(index===1){
   if(phase&&e.step%2){add(-.67,.34);add(.67,.34);}
   else{add(.48*sign,.5);if(phase)add(-.84*sign,.16,.16);}
  }else{
   const gap=e.step%3;
   if(phase){
    for(let i=0;i<4;i++)if(i!==[1,3,0,2][e.step%4])add(-.75+.5*i,.255);
   }else{
    for(let i=0;i<3;i++)if(i!==gap)add(-.66+.66*i,.335);
   }
  }
  e.step++;e.volley=this.tactical?(phase?2.77:3.08)-(e.rage?.51:0)-(this.contract?.id==='mirror'?.29:0):phase?2.1:2.55;
  if(this.tactical){e.open=0;e.closed=true;}
  this.emit('warn',e);
 }
 hit(e,n,shot={}){
  if(this.phase!=='run'||e.hp<=0||e.shield>0||e.type==='blast')return;
  if(e.type==='relayNode'){this.hitRelayNode(e,n,shot);return;}
  if(e.type==='mirrorSeal'){
   if(!this.mirrorSealAvailable(e)){e.guardFlash=.17;return;}
   e.hp=Math.max(0,e.hp-n);e.flash=.12;
   if(e.hp===0)this.breakMirrorSeal(e);else this.emit('hit',e);
   return;
  }
  if(e.mirror?.locked){e.guardFlash=.14;return;}
  if(this.tactical){
   if(e.link?.hp>0&&!e.link.resolved){
    e.guardFlash=.15;return;
   }
   if(e.armor>0){
    if(shot.pulse)e.armor=0;
    else {e.armor=Math.max(0,e.armor-n*(shot.pierce?1.8:.78));n*=shot.pierce?.79:.46;}
    if(e.armor===0){this.tactics.breaks++;this.tempo(this.contract?.id==='iron'?44:20);e.flash=.22;this.emit('break',e);}
   }
   if(e.type==='boss'){
    if(e.open<=0&&!shot.pulse)n*=e.mirror?(shot.finisher?.74:shot.awake?.57:shot.pierce?.53:.34):shot.finisher?.83:shot.awake?.68:shot.pierce?.63:.43;
    else if(e.open>0){if(!shot.pulse)n*=1.16;this.tactics.expose+=n;}
   }
  }
  // A hard phase break keeps even a fully upgraded build from skipping the second pattern.
  const phasePoint=e.mirror?.act==='hunt' ? .54 : .50;
  if(e.type==='boss'&&e.phase===0&&e.hp-n<=e.max*phasePoint){
   if(e.mirror){
    e.hp=e.max*phasePoint;e.flash=.10;
    if(e.mirror.huntResolved){this.enterMirrorPair(e);return;}
    if(!e.mirror.huntWait){
     e.mirror.huntWait=true;
     if(!e.closed)this.mirrorVolley(e);
     this.mirrorCue(e,e.mirror.protocol==='split'?'分轨未落':'回声未落',
      e.mirror.protocol==='split'?'先居中，再换翼；躲完两拍再破棱壳。':'闪开已追来的回声，再击破棱壳。');
    }
    return;
   }
   e.hp=e.max*.5;e.phase=1;e.shield=1.8;e.step=0;e.phaseAge=0;e.rage=false;e.pattern=this.zone().move[1];
   // Cross the deck at half health. A pilot parked on one lane must follow the exposed core.
   e.relocate=(this.x<=0?1:-1)*.67;
   for(const o of this.objs)if(o.type==='blast')o.hp=0;
   e.clutchUsed=false;e.clutch=false;e.shattered=!!(shot.finisher||shot.awake)||e.open>0;
   this.emit('phase',e);this.volley(e);return;
  }
  if(e.mirror?.act==='final'&&!e.mirror.finalResolved&&e.hp-n<=0){
   e.hp=1;e.flash=.15;
   if(!e.mirror.lastStand){
    e.mirror.lastStand=true;
    if(!e.closed)this.mirrorVolley(e);
    this.mirrorCue(e,e.mirror.protocol==='split'?'最后两拍':'最后一道回声',
     e.mirror.protocol==='split'?'先居中再转翼；也可用超载打断两拍。':'挡住、闪开或取消这道回声，就能结束战斗。','mirrorShift');
   }
   return;
  }
  if(e.type==='boss'&&e.relocate!==undefined&&Math.abs(this.x-e.relocate)<.54)delete e.relocate;
  e.hp-=n;e.flash=Math.max(e.flash||0,.08);this.energy(this.tactical?.19:.35);
  if(e.hp>0){this.emit('hit',e);return;}
  const counter=e.objective?.counter;
  e.points=counter?85:Math.round((e.type==='boss'?1800:e.type==='tank'?170:e.objective?215:90)*(1+Math.min(2.3,this.combo*.032)));
  this.score+=e.points;this.kills++;if(!counter)this.combo++;this.peak=Math.max(this.combo,this.peak);
  if(this.tactical)this.tempo(e.type==='boss'?0:counter?4:e.objective?12:4);
  const gain=e.type==='boss'?42:this.tactical?(counter?2:e.objective?7:3):4.7;
  this.energy(gain*(this.perks.overclock?1.3:1));this.emit('kill',e);this.finishTarget(e,false);
  if(e.relayMark)this.relayFollow(e,shot);
  if(this.perks.leech&&this.kills%6===0)this.hp=Math.min(this.hpMax,this.hp+12*this.perks.leech);
  if(e.type==='boss'){
   this.boss=null;this.bosses++;
   if(e.mirror)this.finaleResult={id:'mirror',branch:e.mirror.branch,protocol:e.mirror.protocol,pairRetries:e.mirror.pairRetries,seals:e.mirror.credited.size};
   for(const o of this.objs)if(o!==e&&o.type!=='gate')o.hp=0;
   if(this.sequence)this.finishSequence();
   if(this.rift)this.emit('riftClear',{id:this.contract.id,stage:this.stage});
   this.phase=(this.mode==='daily'||(this.tactical&&this.stage===2))?'won':'upgrade';
   this.emit(this.phase,{});
  }
 }
 damage(n,forced=false){
  if(this.phase!=='run'||!forced&&this.fx>0)return;this.hp=Math.max(0,this.hp-n);this.fx=.53;this.combo=0;
  this.emit('hurt',n);if(!this.hp){this.phase='lost';this.emit('lost',{});}
 }
 finisher(){
  if(!this.tactical||this.phase!=='run'||this.sequence||this.momentum<100||this.boss?.mirror?.readTime>0)return false;
  this.momentum=0;this.tactics.finishers++;
  if(this.tactics.firstFinisherAt===null)this.tactics.firstFinisherAt=this.time;
  const max=this.sidegrade==='relay'?8:this.sidegrade==='core'?4:6;
  this.sequence={left:max,max,hits:0,wait:.14,from:{x:this.x,z:0},seen:new Set(),lastSide:0,bossHits:0};
  this.emit('finisher',{x:this.x,z:0,max});
  return true;
 }
 finishSequence(){
  const s=this.sequence;if(!s)return;
  this.sequence=null;
  if(s.hits>=4){
   const bonus=150*s.hits,hp=this.hp;
   this.tactics.finishStreaks++;this.score+=bonus;
   this.hp=Math.min(this.hpMax,this.hp+(this.contract?.id==='toll'?19:9));
   this.emit('finisherCombo',{hits:s.hits,bonus,count:s.max,repair:Math.ceil(this.hp-hp)});
   this.awaken('chain',3.55);
   this.revealFork();
  }
 }
 runSequence(dt){
  const s=this.sequence;if(!s)return;
  s.wait-=dt;
  if(s.wait>0)return;
  // Reacquire across the split deck. Do not waste a jump on a shield-linked runner.
  let target=null,best=Infinity;
  const weave=this.sidegrade==='weave',wanted=weave?(s.lastSide?-s.lastSide:this.x>=0?1:-1):0;
  for(const e of this.objs){
   if(!(e.hp>0)||e.z>88||e.type==='blast'||e.type==='relayNode'||e.shield>0||e.mirror?.locked||e.link?.hp>0||s.seen.has(e.uid)||e.type==='mirrorSeal'&&!this.mirrorSealAvailable(e))continue;
   if(weave&&e.type==='boss'&&s.bossHits>=2)continue;
   const flankBonus=weave&&e.x*wanted>.12?63:0;
   const cost=(e.type==='boss'?-200:e.type==='mirrorSeal'?-64:e.type==='jammer'?-36:e.objective?-23:0)+e.z*.28+Math.abs(e.x-s.from.x)*22-flankBonus;
   if(cost<best){best=cost;target=e;}
  }
  if(!target){
   if(--s.left<=0)this.finishSequence();else s.wait=.20;
   return;
  }
  const shot=s.max-s.left+1, boss=target.type==='boss', before=target.hp;
  const core=this.sidegrade==='core',relay=this.sidegrade==='relay';
  const damage=boss?(core?140:relay?54:weave?64:83):target.armor>0?(core?238:relay?96:weave?132:150):(core?143:relay?108:weave?132:151);
  const from=s.from,to={x:target.x,z:target.z};
  if(!boss)s.seen.add(target.uid);
  else s.bossHits++;
  if(Math.abs(target.x)>.12)s.lastSide=Math.sign(target.x);
  s.from=to;s.hits++;s.left--;s.wait=.145;
  this.tactics.finisherHits++;
  if(boss)this.tactics.finisherBossDamage+=Math.min(target.phase===0?Math.max(0,before-target.max*(target.mirror ? .54 : .50)):before,damage*(target.open>0 ? 1.16 : target.mirror ? .74 : .83));
  this.emit('finisherHit',{a:from,b:to,shot,max:s.max,boss});
  this.hit(target,damage,{finisher:true,pierce:true});
  if(s.left<=0&&this.sequence===s)this.finishSequence();
 }
 pulse(){
  if(this.phase!=='run'||this.charge<99.99||this.boss?.mirror?.readTime>0)return false;
  const reactor=this.frame?.id==='reactor';
  this.charge=(this.perks.nova?20:reactor||this.perks.capacitor?24:0)+(this.contract?.id==='echo'?20:0);
  if(this.tactical)this.tactics.pulses++;
  this.emit('pulse',{});
  this.bolts=[];
  for(const o of this.objs)if(o.type==='blast')o.hp=0;
  // A wave may include a boss. Do not remove a new warning created by a phase break.
  const mirror=this.boss?.mirror,mirrorLocked=!!mirror?.locked;
  const seals=mirror?this.objs.filter(o=>o.type==='mirrorSeal'&&o.hp>0):[];
  const picked=mirrorLocked?seals.filter(s=>this.mirrorSealAvailable(s)).sort((a,b)=>Math.abs(a.x-this.x)-Math.abs(b.x-this.x))[0]:null;
  if(this.tactical&&this.boss&&this.boss.shield<=0&&!mirrorLocked){
   this.resolveMirrorEcho(this.boss);
   this.boss.open=2.45;this.boss.closed=false;
   this.boss.volley=mirror?cap(this.boss.volley,2.65,3.12):Math.max(1.35,this.boss.volley);
   this.emit('expose',this.boss);
  }
  for(const e of this.objs)if(e.hp>0&&e.type!=='blast'&&e.type!=='relayNode'&&e.z<83){
   if(mirrorLocked&&e.type==='boss'||e.type==='mirrorSeal'&&e!==picked)continue;
   if(this.tactical){
    const amp=1+(reactor?.40:0)+(this.perks.overclock?.50:0);
    this.hit(e,(e.type==='boss'?151:85)*amp,{pulse:true});
   }else this.hit(e,(e.type==='boss'?185:79)*(1+.65*(this.perks.nova||0)));
  }
  this.objs=this.objs.filter(o=>o.type==='gate'||o.hp>0);
  return true;
 }
 choices(){if(this.tactical)return doctrines[Math.min(1,this.stage)];const i=this.stage%3*2;return [cards[i],cards[(i+1)%6],cards[(i+3)%6]];}
 upgrade(id,routeId,finaleId){
  if(this.phase!=='upgrade'||!this.choices().some(c=>c.id===id))return false;
  const finale=finaleId===undefined?null:this.finaleChoices(routeId,id).find(c=>c.id===finaleId);
  if(finaleId!==undefined&&!finale)return false;
  if(this.rift){
   const next=this.routeChoices().find(c=>c.id===routeId);
   if(!next)return false;
   this.contract=next;this.riftPath.push(next.id);
  }
  if(finale){this.finaleId=finale.id;this.mirrorProtocol=finale.protocol||'echo';}
  this.perks[id]=(this.perks[id]||0)+1;
  if(id==='swarm')this.wing=Math.min(18,this.wing+3);
  if(id==='core'){this.hpMax+=35;this.hp=Math.min(this.hpMax,this.hp+40);}
  if(id==='rapid'){this.rate=Math.min(3.3,this.rate*1.2);this.power=Math.min(16,this.power*1.2);}
  if(id==='fork')this.primary*=.83;
  if(id==='bulwark'){this.hpMax+=30;this.hp+=38;this.circuit*=.78;}
  if(id==='overclock')this.primary*=.88;
  if(id==='stagger')this.rate*=.88;
  if(id==='swivel'){this.wing=Math.min(this.wingCap(),this.wing+2);this.rate=Math.min(2.54,this.rate*1.24);this.primary*=.88;}
  if(id==='capacitor'){this.hpMax-=20;this.hp=Math.min(this.hpMax,this.hp);}
  this.hp=Math.min(this.hpMax,this.hp+(this.redline?0:this.tactical?13:18));this.stage++;this.levelTime=0;this.waveAt=1.25;this.gateAt=4.7;
  this.opIndex=0;this.objective=null;this.focus=0;this.wake=null;this.fork=null;this.counter=null;this.forkUsed=false;this.forkPending=false;this.relay=null;
  this.objs=[];this.bolts=[];this.spawnGate(36);this.pair++;this.gun=0;this.phase='run';
  this.emit('zone',this.zone().name);return true;
 }
 tick(dt){
  if(this.phase!=='run')return;
  dt=cap(dt,0,.05);this.sim+=dt;this.levelTime+=dt;this.time+=dt;this.fx=Math.max(0,this.fx-dt);
  if(this.wake){
   this.wake.clutchLeft=Math.max(0,this.wake.clutchLeft-dt);
   if((this.wake.left-=dt)<=0){this.wake=null;this.emit('wakeEnd',{});}
  }
  const oldX=this.x;this.x+=(this.target-this.x)*(1-Math.exp(-23*dt));
  if(this.tactical)this.focus=cap(this.focus+(Math.abs(this.x-oldX)<.31*dt?dt*2.15:-dt*4.6),0,1);
  if(this.tactical)this.tickRelay(dt);
  const speed=this.boss?8.8:13+Math.min(4,this.stage*.65);
  this.d+=dt*speed;this.energy(dt*(this.contract?.id==='blackout'?0:this.tactical?1.34:.95));
  // A first-run player still sees a choice if their first chain is mistimed.
  if(this.tactical&&!this.forkUsed&&(this.forkPending||this.stage===0&&this.levelTime>=10.8))this.revealFork();
  if(this.tactical&&!this.boss){
   const op=this.contract?[
    (this.redline?[3.9,12.0,20.2,28.2]:[3.9,13.65,24.65])[this.opIndex],
    this.redline&&this.opIndex===3?'triad':this.contract.waves[this.opIndex]]:schedules[this.stage]?.[this.opIndex];
   if(op&&this.levelTime>=op[0]){this.opIndex++;this.spawnOperation(op[1]);}
  }
  if(!this.boss&&this.levelTime>=this.bossAt)this.spawnBoss();
  if(!this.boss&&this.levelTime>=this.waveAt&&this.levelTime<this.bossAt-1.2){this.spawnWave();this.waveAt+=2.65;}
  if(!this.boss&&this.levelTime>=this.gateAt&&this.levelTime<this.bossAt-6.75){
   this.spawnGate();this.gateAt+=6.05;this.pair++;
  }
  for(const e of this.objs){
   if(this.phase!=='run')return;
   if(e.flash>0)e.flash-=dt;if(e.guardFlash>0)e.guardFlash-=dt;
   if(e.type==='gate'){
    e.z-=speed*dt;
    if(e.z<=0){
     e.done=true;if(e.fork)this.fork=null;
     const opt=this.gateOption(e);if(opt)this.apply(opt);else{this.tactics.passes++;this.emit('pass',{});}
    }
    continue;
   }
   if(e.hp<=0)continue;
   if(e.type==='boss'){
    e.age+=dt;e.phaseAge+=dt;e.z=Math.max(e.mirror?35:23,e.z-12*dt);e.shield=Math.max(0,e.shield-dt);
    if(e.mirror)this.tickMirror(e,dt);
    if(this.tactical&&!e.mirror?.locked&&!e.rage&&e.phaseAge>(e.phase?9:11)){
     e.rage=true;this.emit('rage',e);
    }
    if(this.tactical&&e.closed&&!e.mirror?.locked&&!this.objs.some(o=>o.type==='blast'&&o.hp>0&&o.source===e.uid)){
     if(e.mirror?.railPending)this.mirrorRailSecond(e);
     else{
      this.resolveMirrorEcho(e);
      e.open=e.mirror?(e.mirror.branch==='bold'?2.42:1.32):1.7;e.closed=false;this.emit('expose',e);
      const m=e.mirror,clutch=e.clutch&&!e.clutchUsed;
      if(clutch){e.clutch=false;e.clutchUsed=true;this.awaken('clutch',2.65);}
      if(m?.branch==='bold'&&!m.hitInVolley&&m.volleySize>=2&&m.rallyAct!==m.act){
       m.rallyAct=m.act;if(!clutch)this.awaken('mirrorBold',2.50);
       this.tempo(16);
       this.mirrorCue(e,'双线无伤','把握长露核，觉醒反打。','mirrorPrize');
      }
     }
    }
    e.open=Math.max(0,e.open-dt);
    const w=e.age*(e.phase?1.19:.87);
    if(e.relocate!==undefined)e.x+=(e.relocate-e.x)*(1-Math.exp(-4.5*dt));
    else {
     const path=e.mirror?Math.sin(w)*.49+Math.sin(w*2.1)*.11:[Math.sin(w)*.56,Math.tanh(Math.sin(w*.85)*2.7)*.52,Math.sin(w)*.51+Math.sin(w*2.9)*.16][this.locale()];
     e.x+=(path-e.x)*(1-Math.exp(-6*dt));
    }
    e.volley-=dt;if(e.volley<=0)this.volley(e);
   }else if(e.type==='relayNode'){
    e.x=e.base+.018*Math.sin(this.levelTime*3.7+e.side);
    e.z=Math.max(23,e.z-dt*(e.receiver?2.2:1.7));
   }else if(e.type==='mirrorSeal'){
    e.x=e.base+.048*Math.sin(this.levelTime*2.9+e.phaseOffset);
    e.z=e.depth+1.5*Math.sin(this.levelTime*2.3+e.phaseOffset);
   }else if(e.type==='blast'){
    e.armed-=dt;if(e.armed<=0)e.z-=34*dt;
    if(e.z<=0){
     const diff=Math.abs(e.x-this.x)-e.width;
     if(diff<0){if(!this.mirrorImpact(e))this.damage((this.tactical?24:21)+this.locale()*3);}
     else if(diff<.105&&this.fx<=0&&this.boss&&this.boss.lastGraze!==e.volley&&
       !this.objs.some(o=>o.type==='blast'&&o!==e&&o.hp>0&&o.volley===e.volley&&Math.abs(o.x-this.x)<o.width)){
      this.boss.lastGraze=e.volley;
      if(this.tactical&&!this.boss.clutchUsed)this.boss.clutch=true;
      const m=this.boss.mirror;let points=125;
      if(m){
       const paid=m.grazePaid[m.act]||0;
       if(paid>=(m.locked?3:7))points=0;
       else m.grazePaid[m.act]=paid+1;
      }
      this.dodges++;this.score+=points;this.energy(8+(this.perks.capacitor?10:0));this.tempo(this.contract?.id==='mirror'?44:22);
      this.emit('graze',points?e:{...e,grazePoints:0});
     }
     e.hp=0;
    }
   }else if(e.objective){
    e.z-=dt*(speed+(e.type==='breach'?4:e.type==='jammer'?3:2))*(e.type==='breach'&&this.contract?.id==='redshift'?1.26:1);
    if(e.type==='breach')e.x=e.base+Math.sin(this.time*2.4+e.uid)*.07;
    if(e.z<=0){e.hp=0;this.finishTarget(e,true);}
   }else{
    e.z-=dt*(speed+(e.type==='dash'?11:5));
    if(e.type==='dash')e.x=cap(e.base+.16*Math.sin(this.time*5+e.uid),-.98,.98);
    if(e.echo&&e.z<=65&&e.z>=25){
     // Two visible lateral sweeps rather than a recolor or teleport.
     const arc=Math.cos((65-e.z)/40*Math.PI*2);
     e.x=cap(e.base*arc+(e.type==='dash'?.1*Math.sin(this.time*5+e.uid):0),-.95,.95);
    }
    if(e.relayPull){
     const p=e.relayPull;p.left-=dt;
     p.x+=(p.goal-p.x)*(1-Math.exp(-8*dt));
     e.x=p.x;e.base=p.x;
     if(e.z>p.zAim)e.z+=(p.zAim-e.z)*Math.min(.22,dt*6);
     if(p.left<=0)e.relayPull=null;
    }
    if(e.z<=0){if(Math.abs(e.x-this.x)<(e.type==='tank'?.28:.19))this.damage(e.type==='tank'?24:13);e.hp=0;}
   }
  }
  if(this.phase!=='run')return;
  this.runSequence(dt);
  if(this.phase!=='run')return;
  this.gun-=dt;
  if(this.gun<=0){
   const wake=this.wake;
   this.gun+=(wake?(wake.clutchLeft>0?.184:.208):.245)/this.rate;
   let n=Math.min(7,2+Math.floor(this.wing/2)),damage=(12.6+1.3*Math.max(0,this.wing-6))*this.power,spread=.115,pierce=false;
   let mode=null,reach=null;
   if(this.tactical){
    const f=this.frame.id;
    const band=Math.min(9,this.wing-1);
    if(f==='wing'||this.perks.swivel)spread=.143;
    if(f==='lance'){n=Math.min(4,1+Math.floor(this.wing/3));spread=.078;}
    pierce=f==='lance'&&this.focus>=.92||!!this.perks.stagger;
    damage=(23+band*2.8)*this.power*this.primary/n*(pierce?1.06:1);
    if(wake){
     mode=f;
     damage*=f==='lance'?1.25:1.13;
     if(f==='wing'){n=Math.min(8,n+2);spread=.147;}
     if(f==='lance'){pierce=true;spread=.062;}
     if(f==='reactor'){
      n=Math.min(7,n+1);spread=.108;
      reach=this.objs.filter(o=>o.hp>0&&!(o.shield>0)&&!o.mirror?.locked&&o.type!=='blast'&&o.type!=='relayNode'&&!(o.link?.hp>0)&&o.z<=83&&
       (o.type!=='mirrorSeal'||this.mirrorSealAvailable(o)));
     }
    }
   }
   for(let j=0;j<n;j++){
    const dx=(j-(n-1)/2)*spread;
    const x=cap(this.x+dx,-1.12,1.12);
    let drift=mode==='wing'?Math.sign(dx)*Math.pow(Math.abs(dx),.95)*.68:0,lock=null;
    if(reach){
     let best=.37;
     for(const o of reach){const c=Math.abs(o.x-x)+o.z*.0017;if(c<best){best=c;lock=o;}}
     if(lock)drift=cap((lock.x-x)*2.8,-.82,.82);
    }
    this.bolts.push({x,z:1.1,damage,pierce,seen:0,mode,drift,lock,hits:0,hitIDs:mode==='lance'?[]:null,
     ...(this.tactical&&this.stage===0?{origin:this.x,born:this.sim}:null)});
   }
   this.emit('fire',{x:this.x,wake:!!wake});
  }
  for(const b of this.bolts){
   if(b.dead||this.phase!=='run')continue;
   const prev=b.z,boltSpeed=b.mode==='lance'?119:b.mode==='wing'?92:88;b.z+=dt*boltSpeed;
   if(b.mode==='reactor'&&b.lock?.hp>0)b.drift=cap((b.lock.x-b.x)*4.8,-.92,.92);
   if(b.drift)b.x=cap(b.x+dt*b.drift,-1.14,1.14);
   let best=null,relayHit=null;
   for(const e of this.objs){
    if(e.type==='gate'||e.type==='blast'||e.hp<=0||e.uid===b.seen||b.hitIDs?.includes(e.uid)||e.z<prev-3||e.z>b.z+3)continue;
    if(e.type==='relayNode'){
     if(!b.relaySeen&&Math.abs(e.x-b.x)<.20&&this.relayCanTake(e,{auto:true,origin:b.origin,born:b.born}))relayHit=e;
     continue;
    }
    if(Math.abs(e.x-b.x)<(e.type==='boss'?.29:e.type==='relayNode'?.20:e.type==='tank'||e.type==='bulwark'||e.type==='mirrorSeal'?.19:.14)){
     if(e.mirror?.locked){e.guardFlash=.16;continue;}
     if(!best||e.z<best.z)best=e;
    }
   }
   // A support circuit couples to a passing shot, it never eats that shot.
   // This preserves ordinary enemy priorities even if the player does not opt in.
   if(relayHit&&(!best||relayHit.z<=best.z)){
    b.relaySeen=true;
    this.hitRelayNode(relayHit,b.damage,{auto:true,origin:b.origin,born:b.born});
   }
   if(best){
    const pierce=b.pierce,damage=b.damage;
    b.hits++;b.hitIDs?.push(best.uid);
    b.dead=!pierce||b.hits>=(b.mode==='lance'?3:2);
    if(!b.dead){b.seen=best.uid;b.damage*=.60;}
    this.hit(best,damage,{pierce,awake:!!b.mode,auto:true,origin:b.origin,born:b.born});
    if(this.perks.arc||this.perks.fork){
     const other=this.objs.find(e=>e!==best&&e.hp>0&&e.type!=='blast'&&e.type!=='relayNode'&&Math.abs(e.z-best.z)<10&&Math.abs(e.x-best.x)<.52);
     if(other){this.emit('arc',{a:best,b:other});this.hit(other,damage*(this.perks.fork?.52:Math.min(.85,.45*this.perks.arc)));}
    }
   }
  }
  this.objs=this.objs.filter(o=>!o.done&&(o.type==='gate'||o.hp>0));this.bolts=this.bolts.filter(b=>!b.dead&&b.z<99);
 }
}
const api={Run,gates,zones,cards,frames,rifts,upgrades,medals,mirrorMedals,finales,relayModes,riftChoices,riftMedals,cap,dailyPlan,route};if(typeof module!=='undefined')module.exports=api;else root.NEON=api;
})(typeof window==='undefined'?globalThis:window);

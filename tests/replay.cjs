'use strict';
// Offline stress test, not an estimate of playtime or retention.
// node tests/replay.cjs [rift|redline|campaign|rift-mirror|redline-mirror|campaign-mirror] [minimum active hours] [engine.cjs]
// Uses only steering, the two buttons and choices offered by the live Run.
// Time is read from Run.sim. Idle controls, paused ticks, and the additional
// determinism check do NOT count toward the active-hour target.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const { createHash } = require('node:crypto');
const [scenario = 'rift', hoursArg = '1', source = __dirname + '/../dist/engine.js'] = process.argv.slice(2);
const mirror = /-mirror$/.test(scenario),baseMode=scenario.replace(/-mirror$/,'');
const redline = baseMode==='redline', mode = redline ? 'rift' : baseMode;
const hours = Number(hoursArg), rift = mode === 'rift';
assert((rift || mode === 'campaign') && Number.isFinite(hours) && hours > 0);
const engine = require.resolve(require('node:path').resolve(source));
const hash = createHash('sha256').update(fs.readFileSync(engine)).digest('hex');
const { Run, frames, riftChoices, riftMedals, medals, upgrades, cap } = require(engine);
const hasSuper = typeof Run.prototype.finisher === 'function';
const policies = mirror ? ['calm','bold','calmNoSkills','boldNoSkills','naiveBoss'] : ['sweep','noButtons','rookie','regular','mash','expert',...(hasSuper?['noFinisher']:[]),'idle'];
const builds = {wing: ['fork', 'swivel'], lance: ['bulwark', 'stagger'], reactor: ['overclock', 'capacitor']};
const rewards = {
  wing: ['wing','rate','power','tempo','charge','shield','risk'],
  lance: ['power','rate','risk','wing','tempo','charge','shield'],
  reactor: ['charge','power','rate','wing','tempo','shield','risk'],
  hurt: ['shield','wing','charge','power','rate','tempo','risk']
};
function mix(x) {
  x = Math.imul(x ^ x >>> 16, 0x7feb352d);
  x = Math.imul(x ^ x >>> 15, 0x846ca68b);
  return (x ^ x >>> 16) >>> 0;
}
function fly(spec, policy, garage) {
  const {seed, frame, hz, mask, sidegrade, kit} = spec;
  const rookie = policy === 'rookie' || policy === 'noButtons', expert = mirror || policy === 'expert' || policy === 'noFinisher';
  const branchPreference=policy.startsWith('bold')?1:-1, noMirrorSkills=policy.endsWith('NoSkills');
  const latency = rookie ? .42 : expert ? .13 : .24;
  const dt = 1/hz, speed = rookie ? 2.65 : 4.25;
  let watch = 0, aim = -.5, prev = 0, samples = 0, ticks = 0;
  let firstReady = null, firstUse = null, combos = 0, hits = 0, starts = 0;
  let maxBurst = 0, phases = 0, cleared = 0, lastBoss = null;
  const recent = [], sectorTimes = [], ops = [], zones = [];
  let mirrorTelegraphs=0,mirrorPrizes=0,mirrorProtocol=null,railSecondCue=0;
  let abandoned=false,mirrorStarted=null, branchChosen=null, pairAt=null, finalAt=null, mirrorHits=0, mirrorRetries=0, mirrorBurst=0, mirrorSkill=0, peakObjects=0,peakBolts=0;
  function observe(event, data) {
    if (event === 'operation') ops.push(data.kind);
    if (event === 'boss') { zones.push(data); lastBoss = run.sim; if(run.boss?.signature==='mirror'){mirrorStarted=run.sim;mirrorProtocol=run.boss.mirror.protocol||'echo';} }
    if(event==='hurt'&&mirrorStarted!==null)mirrorHits++;
    if(event==='warn'&&run.boss?.mirror)mirrorTelegraphs++;
    if(event==='mirrorPrize')mirrorPrizes++;
    if(event==='mirrorCue'&&data.title.startsWith('分轨 · 转'))railSecondCue++;
    if(event==='mirrorShift'){
      branchChosen ??=data.branch;
      if(data.act==='pair')pairAt=run.sim;
      if(data.act==='final')finalAt=run.sim;
    }
    if(event==='mirrorSeal'&&data.reason==='restored')mirrorRetries++;
    if(event==='finisherCombo'&&mirrorStarted!==null)mirrorBurst++;
    if((event==='finisher'||event==='pulse')&&mirrorStarted!==null)mirrorSkill++;
    if (event === 'phase') phases++;
    if (event === 'kill') {
      while (recent.length && run.sim - recent[0] > 1) recent.shift();
      recent.push(run.sim);
      maxBurst = Math.max(maxBurst, recent.length);
      if (data.type === 'boss') sectorTimes.push(run.sim - lastBoss);
    }
    if (event === 'ready') firstReady ??= run.sim;
    if (event === 'finisher') { starts++; firstUse ??= run.sim; }
    if (event === 'finisherHit') hits++;
    if (event === 'finisherCombo') { assert(data.hits >= 4); combos++; }
    if (event === 'riftClear') cleared++;
  }
  const first = rift ? riftChoices(seed,0)[mask & 1].id : undefined;
  const run = new Run(mode, {}, observe, seed, 0, frame, {route:first, sidegrade, pressure:redline?'redline':'standard'});
  if (rift) { assert.equal(run.redline,redline); assert.equal(run.contract.id, first); assert.equal(run.sidegrade, sidegrade); }
  function react() {
    if (policy==='sweep') {
      // Sweep blindly and spam the buttons, without observing the field.
      aim = Math.floor(run.sim/.6)%2 ? -.8 : .8;
      if (hasSuper) run.finisher();
      run.pulse();
      return;
    }
    // Only inspect the visible objects, not the random stream or future waves.
    const warnings = [];
    let gate, priority, normal, incoming = 0, cost = Infinity;
    for (const o of run.objs) {
      if (o.type === 'gate') { if (o.z < (rookie ? 17 : 11)) gate = o; continue; }
      if (!(o.hp > 0) || o.z > 88) continue;
      if (o.type === 'blast') {
        if (o.z / 34 + Math.max(0,o.armed) < (rookie ? .55 : .77)) warnings.push(o);
      } else if (o.type !== 'boss') {
        incoming++;
        if (o.objective && !rookie) {
          if (o.link?.hp > 0) continue;
          const risk = o.z - (o.type === 'jammer' ? 17 : 0);
          if (risk < cost) { priority = o; cost = risk; }
        } else if (!normal || o.z < normal.z) normal = o;
      }
    }
    const boss = run.boss;
    const noise = mix(seed + ++samples)/4294967296 - .5;
    if (boss) {
      const lead = expert ? cap((boss.x-prev)*1.8,-.24,.24) : 0;
      let slot=null;
      if(boss.mirror?.locked&&policy!=='naiveBoss'){
        const front=run.objs.filter(o=>o.type==='mirrorSeal'&&o.hp>0);
        slot=boss.mirror.act==='choose'?front.find(o=>o.side===branchPreference):
          front.sort((a,b)=>a.hp+.32*(9*Math.abs(run.x-a.x))-(b.hp+.32*(9*Math.abs(run.x-b.x))))[0];
      }
      const desired=slot?.x??(boss.x+lead);
      let best = Infinity;
      for (let i=-12; i<=12; i++) {
        const x = .08*i;
        if (warnings.some(w => Math.abs(x-w.x) < w.width+.075)) continue;
        const diff = Math.abs(x-desired) + .055*Math.abs(run.x-x);
        if (diff < best) { best=diff; aim=x; }
      }
      prev = boss.x;
    } else if (gate && (!priority || priority.z > 12 || !expert)) {
      const rank = rewards[run.hp < run.hpMax*.71 ? 'hurt' : frame];
      const left = rookie ? noise<0 : rank.indexOf(gate.opts[0].id)<rank.indexOf(gate.opts[1].id);
      aim = left ? -.48 : .48;
    } else if (priority || normal) {
      aim = (priority || normal).x;
      if (expert && frame === 'lance') aim = Math.round(aim*10)/10;
    }
    aim = cap(aim + noise*(rookie?.28:expert?0:.09), -.99, .99);
    if (policy === 'mash') {
      if (hasSuper) run.finisher();
      run.pulse();
      return;
    }
    if (policy==='noButtons' || (rookie && noise < .2)) return;
    if (boss?.mirror && (noMirrorSkills || policy==='naiveBoss' || boss.mirror.act==='choose'))return;
    const core = boss && boss.shield<=0;
    if (run.momentum>=100 && policy!=='noFinisher') {
      const launch = expert ? (core && boss.hp>100 || !boss && incoming>=5 && run.levelTime<27)
                            : (core || !boss && incoming>=2);
      if (launch && run.finisher()) return;
    }
    if (run.charge>=99.99 && (!run.sequence || warnings.length)) {
      if (core || (!boss && (priority && priority.z<25 || !expert && incoming>=5 || run.hp<37))) run.pulse();
    }
  }
  while (run.phase!=='won' && run.phase!=='lost') {
    if (run.phase==='upgrade') {
      const t = run.sim;
      run.tick(dt);
      assert.equal(run.sim, t);
      const routes = rift ? run.routeChoices() : [];
      if (rift) {
        assert.equal(routes.length, 2);
        assert.notEqual(routes[0].id, routes[1].id);
        assert(routes.every(c => !run.riftPath.includes(c.id)));
      }
      const route = routes[(mask >>> (run.stage+1)) & 1]?.id;
      assert(run.choices().some(c=>c.id===kit[run.stage]));
      assert(run.upgrade(kit[run.stage],route,mirror&&run.stage===1?'mirror':undefined));
      if (rift) assert.equal(run.contract.id,route);
      prev = 0;
      watch = run.sim;
    }
    assert.equal(run.phase,'run');
    if (policy !== 'idle') {
      if (run.sim >= watch) { watch = run.sim + latency; react(); }
      run.target += cap(aim-run.target,-speed*dt,speed*dt);
    }
    if (run.phase !== 'run') continue; // a pulse may have killed a boss
    run.tick(dt);
    peakObjects=Math.max(peakObjects,run.objs.length);peakBolts=Math.max(peakBolts,run.bolts.length);
    ticks++;
    if(policy==='naiveBoss'&&mirrorStarted!==null&&run.sim-mirrorStarted>75&&run.phase==='run'){abandoned=true;break;}
    if (ticks > 360*hz) throw Error('combat watchdog: '+JSON.stringify({spec,policy,stage:run.stage,boss:run.boss?.hp}));
    if (!(run.hp>=0 && run.hp<=run.hpMax && run.charge>=0 && run.charge<=100 &&
         Number.isFinite(run.score+run.x+run.sim) && (!hasSuper || run.momentum>=0 && run.momentum<=100)))
      throw Error('invalid state: '+JSON.stringify({spec,policy,ticks}));
  }
  const won = run.phase==='won', t = run.tactics;
  assert.equal(won,run.bosses===3);
  assert.equal(run.hp===0 || Boolean(run.lossReason),!won&&!abandoned);
  if (redline) assert.equal(Boolean(run.lossReason),t.leaks>=3);
  assert.equal(sectorTimes.length,run.bosses);
  assert(Math.abs(run.sim-ticks*dt)<1e-6);
  if (won) { assert.equal(phases,3); assert.equal(ops.length,redline ? 12 : 9); }
  if (rift) { assert.equal(cleared,run.bosses); assert.equal(new Set(run.riftPath).size,run.stage+1); }
  if (hasSuper) {
    assert.deepEqual([starts,hits,combos,firstUse], [t.finishers,t.finisherHits,t.finishStreaks,t.firstFinisherAt]);
    if (policy==='noFinisher') assert.equal(starts,0);
  }
  const duration = run.sim;
  if(!abandoned){
    run.tick(dt);assert.equal(run.sim,duration);assert(!run.pulse());
    if (hasSuper) assert(!run.finisher());
  }
  return { ...spec, policy, won, redlineFailure:Boolean(run.lossReason), ticks, sec:duration, score:run.score, bosses:run.bosses,
    kills:run.kills, leaks:t.leaks, peak:run.peak, maxBurst, breaks:t.breaks, firstReady,
    firstUse, starts, hits, combos, pulses:t.pulses, bossDamage:t.finisherBossDamage||0,
    ops:ops.join('/'), zones:zones.join('/'), sectorTimes, path:run.riftPath||[],
    badges:rift ? riftMedals(run,garage).map(m=>m.id) : [],
    mirrorTelegraphs,mirrorPrizes,mirrorProtocol,railSecondCue,abandoned,mirrorStarted,branchChosen,pairAt,finalAt,mirrorRetries,mirrorHits,mirrorBurst,mirrorSkill,peakObjects,peakBolts };
}
const rows = [], garage = {badges:{},contracts:[]};
let activeSeconds = 0, rounds = 0;
while (activeSeconds < hours*3600-1e-6) {
  const i=rounds++, seed=mix(i+8121), frame=frames[i%frames.length].id;
  const hz=(mirror?[30,60,120,30,60,120,30,60]:[30,60,30,30,60,30,30,60])[i%8];
  // One shared garage. Only unlock a sidegrade after an actual expert victory.
  const available = rift ? upgrades.filter(u=>!u.badge || garage.badges[u.badge]) : [{id:'standard'}];
  const sidegrade = available[Math.floor(i/3)%available.length].id;
  const kit = i%4===3 ? [['fork','bulwark','overclock'][mix(i)%3],
                         ['stagger','swivel','capacitor'][mix(i+911)%3]] : builds[frame];
  const spec = {seed,frame,hz,mask:mix(seed)&7,sidegrade,kit};
  let expert;
  for (const policy of policies) {
    let row;
    try { row = fly(spec,policy,garage); }
    catch (e) { console.error({spec,policy}); throw e; }
    if (i<2) assert.deepEqual(fly(spec,policy,garage),row,'same inputs must replay exactly');
    rows.push(row);
    if (policy!=='idle') activeSeconds += row.sec;
    if (policy===(mirror?'calm':'expert')) expert=row;
  }
  if (rift && expert.won) {
    for (const badge of expert.badges) garage.badges[badge]=rounds;
    garage.contracts=[...new Set([...garage.contracts,...expert.path])];
  }
}
const round=x=>Number(x.toFixed(3));
const total=(a,k)=>a.reduce((s,v)=>s+v[k],0);
const median=a=>a.length ? round(a.slice().sort((x,y)=>x-y)[Math.floor(a.length/2)]) : null;
const p90=a=>a.length ? round(a.slice().sort((x,y)=>x-y)[Math.ceil(a.length*.9)-1]) : null;
const distinct=(a,fn)=>new Set(a.map(fn)).size;
const group=(a,fn,format)=>Object.fromEntries([...new Set(a.map(fn))].map(k=>[k,format(a.filter(v=>fn(v)===k))]));
function stats(a) {
  const wins = a.filter(v=>v.won);
  return {runs:a.length, wins:wins.length, redlineFailures:a.filter(v=>v.redlineFailure).length, winPct:round(100*wins.length/a.length),
    hours:round(total(a,'sec')/3600), medianSec:median(a.map(v=>v.sec)), medianScore:median(a.map(v=>v.score)),
    leaksPerRun:round(total(a,'leaks')/a.length), medianBestKillsIn1s:median(a.map(v=>v.maxBurst)),
    reachedSuper:a.filter(v=>v.firstUse!==null).length, medianFirstReady:median(a.map(v=>v.firstReady).filter(v=>v!==null)),
    medianFirstUse:median(a.map(v=>v.firstUse).filter(v=>v!==null)),
    p90FirstUse:p90(a.map(v=>v.firstUse).filter(v=>v!==null)),
    comboPctPerUse:total(a,'starts') ? round(100*total(a,'combos')/total(a,'starts')) : null,
    uses:total(a,'starts'), hits:total(a,'hits'), combos:total(a,'combos'), runsWithCombo:a.filter(v=>v.combos>0).length,
    diedInStage:group(a.filter(v=>!v.won),v=>v.bosses+1,b=>b.length),
    winsByFrame:group(a,v=>v.frame,b=>[b.filter(v=>v.won).length,b.length]),
    winsByModule:group(a,v=>v.sidegrade,b=>[b.filter(v=>v.won).length,b.length])};
}
const active=rows.filter(r=>r.policy!=='idle'), experts=rows.filter(r=>r.policy===(mirror?'calm':'expert'));
const wins=active.filter(r=>r.won);
const report={mode:scenario,engineSHA256:hash,rounds,activeRuns:active.length,activeHours:round(activeSeconds/3600),
  activeTicks:total(active,'ticks'),finisherUses:total(active,'starts'),comboTriggers:total(active,'combos'),activeByHz:group(active,r=>r.hz,a=>a.length),maxSec:round(Math.max(...active.map(r=>r.sec))),
  distinctOrderedPaths:rift?distinct(wins,r=>r.path.join('/')):null,
  distinctBossOrders:distinct(wins,r=>r.zones),distinctOperationSchedules:distinct(wins,r=>r.ops),
  firstEarnedByExpert:garage.badges,observedContracts:garage.contracts, byPolicy:group(rows,r=>r.policy,stats)};
if(mirror) {
  report.mirror=group(active,r=>r.policy,a=>{
    const duel=a.filter(r=>r.mirrorStarted!==null),wins=duel.filter(r=>r.won);
    return {duels:duel.length,wins:wins.length,abandonedAfter75s:duel.filter(r=>r.abandoned).length,branch:group(duel,r=>r.branchChosen??'none',r=>r.length),
      reachedDualSeal:duel.filter(r=>r.pairAt!==null).length,openedDualSeal:duel.filter(r=>r.finalAt!==null).length,
      duelsWithRetry:duel.filter(r=>r.mirrorRetries>0).length,restoreCount:total(duel,'mirrorRetries'),
      medianSuccessfulDuelSec:median(wins.map(r=>r.sec-r.mirrorStarted)),
      medianSuccessHuntSec:median(wins.map(r=>r.pairAt-r.mirrorStarted)),
      minSuccessfulDuelSec:wins.length?round(Math.min(...wins.map(r=>r.sec-r.mirrorStarted))):null,
      mirrorTelegraphs:total(duel,'mirrorTelegraphs'),minTelegraphsOnWin:wins.length?Math.min(...wins.map(r=>r.mirrorTelegraphs)):null,
      mirrorPrizes:total(duel,'mirrorPrizes'),firstNoResetBadgeRound:garage.badges.mirrorRelay??null,
      blowsReceived:total(duel,'mirrorHits'),abilityUses:total(duel,'mirrorSkill'),combos:total(duel,'mirrorBurst')};
  });
  report.mirrorProtocol=group(active.filter(r=>r.mirrorStarted!==null),r=>r.mirrorProtocol,a=>{
    const wins=a.filter(r=>r.won);
    return {duels:a.length,wins:wins.length,secondRailWarnings:total(a,'railSecondCue'),
     medianDuelSec:median(wins.map(r=>r.sec-r.mirrorStarted)),
     byPilot:group(a,r=>r.policy,x=>[x.filter(r=>r.won).length,x.length])};
  });
}
report.maxLiveObjects=Math.max(...active.map(r=>r.peakObjects));report.maxLiveBolts=Math.max(...active.map(r=>r.peakBolts));
if (hasSuper&&!mirror) {
  const control=rows.filter(r=>r.policy==='noFinisher');
  const pairs=experts.map((r,i)=>[r,control[i]]), both=pairs.filter(([a,b])=>a.won && b.won);
  report.matchedExpert={bothWon:both.length,onlyWith:pairs.filter(([a,b])=>a.won&&!b.won).length,
    onlyWithout:pairs.filter(([a,b])=>!a.won&&b.won).length,
    medianScoreDiffWhenBothWin:median(both.map(([a,b])=>a.score-b.score)),
    medianSecDiffWhenBothWin:median(both.map(([a,b])=>a.sec-b.sec))};
}
console.log(JSON.stringify(report,null,2));
assert(!rows.some(v=>v.policy==='idle' && v.won),'unexpected idle victory');
if (rounds>=150) {
  assert(frames.every(f=>experts.some(v=>v.frame===f.id && v.won)),'a chassis never won');
  if (rift&&!mirror) assert(medals.every(m=>(m.id==='redline'&&!redline)||garage.badges[m.id]),'an expert never earned one of the badges');
}

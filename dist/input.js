/* NEON BREACH / Inputs are scoped to the surface where each gesture began.
   This runs after game.js, sharing its state, keys, run and HUD. */
(() => {
  'use strict';
  const playable = () => state === 'run' && dialog.hidden && !document.hidden && run?.phase === 'run';
  const pad = new Map(), strokes = new Map(), queued = new Map(), feedback = new Map();
  const actions = ['pulse', 'finisher'];
  const padNodes = [$('left'), $('center'), $('right')];
  const say = txt => { $('controlStatus').textContent = txt; };
  const coarse = matchMedia('(any-pointer: coarse)');
  const drag = x => {
    if (!playable()) return;
    run.target = cap(x, -.99, .99);
  };
  function capture(el, e) {
    try { el.setPointerCapture(e.pointerId); } catch { /* pointer already canceled */ }
  }
  function finishPad(id) {
    const p = pad.get(id);
    if (!p) return;
    clearTimeout(p.timer);
    pad.delete(id);
    p.button.classList.remove('held');
  }
  function clearInputs() {
    keys.clear(); strokes.clear(); pointer = null;
    for (const id of pad.keys()) finishPad(id);
    for (const token of queued.values()) cancelAnimationFrame(token);
    queued.clear();
    for (const [id, token] of feedback) {
      clearTimeout(token);
      delete $(id).dataset.feedback;
    }
    feedback.clear();
  }
  function interrupt() {
    clearInputs();
    if (state === 'run') pause();
  }
  addEventListener('blur', interrupt);
  addEventListener('pagehide', interrupt);
  document.addEventListener('freeze', interrupt);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) interrupt();
    else if (state === 'menu') refreshDaily();
  });
  // A change of orientation, not a browser-bar resize, invalidates thumb positions.
  matchMedia('(orientation: portrait)').addEventListener?.('change', () => {
    if (coarse.matches || pointer || pad.size) interrupt();
  });
  new MutationObserver(clearInputs).observe(shell, { attributes: true, attributeFilter: ['data-state'] });

  // A contact that began on the field never activates a control on release.
  // Incremental deltas avoid dead travel when reversing direction at either edge.
  cv.addEventListener('pointerdown', e => {
    if (e.button !== 0 || pointer || !playable()) return;
    e.preventDefault();
    initAudio();
    pointer = { id: e.pointerId, x: e.clientX, y: e.clientY,
      at: performance.now(), moved: false, touch: e.pointerType !== 'mouse' };
    capture(cv, e);
    if (document.activeElement !== cv) cv.focus({preventScroll:true});
  });
  function move(e) {
    const p = pointer;
    if (!p || p.id !== e.pointerId || !playable()) return;
    const dx = e.clientX - p.x;
    if (!p.moved && Math.hypot(dx, e.clientY - p.y) < (p.touch ? 5 : 2)) return;
    p.moved = true;
    p.x = e.clientX;
    drag(run.target + dx / Math.max(80, half * .75));
  }
  cv.addEventListener('pointermove', move);
  cv.addEventListener('pointerup', e => {
    const p = pointer;
    if (!p || p.id !== e.pointerId) return;
    move(e);
    if (!p.moved && performance.now() - p.at < 280 && playable()) {
      const x = (e.clientX - cv.getBoundingClientRect().left - mid) / Math.max(80, half);
      drag(Math.abs(x) < .13 ? 0 : x);
    }
    pointer = null;
  });
  for (const type of ['pointercancel', 'lostpointercapture'])
    cv.addEventListener(type, e => { if (pointer?.id === e.pointerId) pointer = null; });

  // Touch shots fire on contact, including a second finger while steering.
  // Accept a near-ready tap for no more than 145 ms; never carry it over a pause.
  function tell(id, msg) {
    const b = $(id);
    clearTimeout(feedback.get(id));
    b.dataset.feedback = msg;
    feedback.set(id, setTimeout(() => {
      delete b.dataset.feedback; feedback.delete(id);
    }, 580));
  }
  function attempt(id) {
    if (!playable() || $(id).hidden) return;
    initAudio();
    const chain = id === 'finisher';
    if (chain && run.sequence) return;
    if (queued.has(id)) cancelAnimationFrame(queued.get(id));
    const deadline = performance.now() + 145, origin = run;
    function tryNow() {
      queued.delete(id);
      if (!playable() || run !== origin) return;
      if (origin.boss?.mirror?.readTime > 0) { tell(id, '镜核入场'); return; }
      if (performance.now() > deadline) { tell(id, '未蓄满'); return; }
      if (chain ? run.finisher() : run.pulse()) {
        delete $(id).dataset.feedback;
        hud(true);
        return;
      }
      if ((chain ? run.momentum : run.charge) >= 90) {
        queued.set(id, requestAnimationFrame(tryNow));
      } else tell(id, '未蓄满');
    }
    tryNow();
  }
  function bindPress(button, press) {
    button.addEventListener('pointerdown', e => {
      if (!playable() || e.button !== 0) return;
      e.preventDefault();
      capture(button, e);
      press(e);
    });
    // detail=0 is keyboard activation, switch/voice control or a programmatic click.
    button.onclick = e => { if (!e.detail && playable()) press(null); };
    button.addEventListener('contextmenu', e => e.preventDefault());
  }
  $('sound').addEventListener('click', e => {
    // A mouse mute should not steal the next Space from the pilot.
    if (e.detail && playable()) cv.focus({preventScroll:true});
  });
  for (const id of actions) {
    const b = $(id);
    bindPress(b, () => attempt(id));
    let ready = false;
    new MutationObserver(() => {
      const available = b.classList.contains('ready') && !b.hidden;
      if (available && !ready && playable()) {
        delete b.dataset.feedback;
        say(id === 'pulse' ? '超载就绪，空格释放' : '破阵就绪，按 F 释放');
      }
      ready = available;
    }).observe(b, {attributes:true, attributeFilter:['class','hidden']});
  }
  // Sliding one thumb across the pad retargets without a lift. Its capture
  // never transfers to the neighbouring skill tray or to the flight surface.
  function chooseLane(index, id) {
    const sign = index - 1, button = padNodes[index];
    for (const active of pad.keys()) finishPad(active);
    drag(sign * .56);
    if (id === undefined) return;
    button.classList.add('held');
    const timer = sign ? setTimeout(() => {
      if (playable() && pad.has(id)) drag(sign * .96);
    }, 205) : 0;
    pad.set(id, {button, timer});
  }
  padNodes.forEach((button, index) => {
    bindPress(button, e => chooseLane(index, e?.pointerId));
    button.addEventListener('pointermove', e => {
      const active = pad.get(e.pointerId);
      if (!active || !playable()) return;
      const first = padNodes[0].getBoundingClientRect();
      const last = padNodes[2].getBoundingClientRect();
      if (e.clientY < first.top - 15 || e.clientY > first.bottom + 15 ||
          e.clientX < first.left - 10 || e.clientX > last.right + 10) {
        finishPad(e.pointerId);
        return;
      }
      const index = cap(Math.floor((e.clientX - first.left) * 3 / (last.right - first.left)), 0, 2);
      if (active.button !== padNodes[index]) chooseLane(index, e.pointerId);
    });
    for (const type of ['pointercancel','lostpointercapture','pointerup'])
      button.addEventListener(type, e => finishPad(e.pointerId));
  });

  function focusable() {
    return [...modal.querySelectorAll('button:enabled,input:enabled,[tabindex="0"]')]
      .filter(el => el.getClientRects().length);
  }
  addEventListener('keydown', e => {
    if (e.defaultPrevented || e.isComposing || e.ctrlKey || e.altKey || e.metaKey) return;
    const code = e.code || e.key;
    if (code === 'Tab' && !dialog.hidden) {
      const items = focusable();
      const previous = e.shiftKey;
      const index = items.indexOf(document.activeElement);
      if (index < 0 || index === (previous ? 0 : items.length - 1)) {
        e.preventDefault();
        (previous ? items.at(-1) : items[0])?.focus();
      }
      return;
    }
    if (code === 'Escape' || (code === 'KeyP' && ['paused','run'].includes(state))) {
      e.preventDefault();
      if (e.repeat) return;
      if (state === 'run') interrupt();
      else if (state === 'paused') {
        if ($('doptions').classList.contains('confirmPause')) pausePanel();
        else { initAudio(); resume(); }
      } else if (state === 'menu' && !dialog.hidden) closeMenu();
      return;
    }
    if (!dialog.hidden) {
      // Never let a held Space/Enter choose a new card from another panel.
      if (e.repeat && ['Space','Enter','NumpadEnter'].includes(code)) e.preventDefault();
      return;
    }
    if (!playable()) return;
    if (['ArrowLeft','ArrowRight','KeyA','KeyD'].includes(code)) {
      e.preventDefault();
      if (!e.repeat) {
        keys.add(code);
        strokes.set(code, { at: run.sim, target: run.target });
      }
    } else if (code === 'KeyS' || code === 'ArrowDown') {
      e.preventDefault(); drag(0);
    } else if (code === 'KeyF' || code === 'Space') {
      if (code === 'Space' && document.activeElement?.tagName === 'BUTTON') return;
      e.preventDefault();
      if (!e.repeat) attempt(code === 'Space' ? 'pulse' : 'finisher');
    }
  });
  addEventListener('keyup', e => {
    const code = e.code || e.key;
    const stroke = strokes.get(code);
    strokes.delete(code);
    if (!keys.delete(code) || keys.size || !playable() || !stroke) return;
    // A very fast tap between consecutive frames still moves by one 60 Hz step.
    if (stroke.at === run.sim && stroke.target === run.target) {
      const sign = code === 'ArrowRight' || code === 'KeyD' ? 1 : -1;
      drag(run.target + sign * 4.25 / 60);
    }
  });

  // A scrolling modal should always reveal its title, including in short landscape.
  new MutationObserver(() => {
    modal.scrollTop = 0;
    if (!dialog.hidden) {
      const current = document.activeElement;
      if (current !== modal && current?.getBoundingClientRect().bottom > modal.getBoundingClientRect().bottom)
        modal.focus({preventScroll:true});
    }
  }).observe($('doptions'), {childList:true});
})();

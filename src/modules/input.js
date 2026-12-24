// Mairon — input: keyboard (layout-independent, uses e.code), mouse (pointer lock or drag) and touch.
// Touch controls live in hud.js (stick + buttons).
// Lineage: adapted from the author's dezhban input.js, rewritten for Mairon's actions.
const KEY = {
  KeyE: 'interact', KeyF: 'torch', KeyM: 'map', KeyT: 'time', KeyB: 'bag', KeyI: 'bag', KeyJ: 'journal',
  KeyQ: 'weapon', KeyG: 'army', KeyH: 'mount', KeyV: 'view', KeyR: 'sheathe',
};

export default {
  id: 'input', label: 'Preparing controls',
  init(ctx) {
    const k = new Set();
    const I = (ctx.input = { x: 0, y: 0, dx: 0, dy: 0, sprint: false, jump: false, sens: 1, touch: matchMedia('(pointer: coarse)').matches, locked: false });
    const cv = ctx.renderer.domElement, S = ctx.state, on = (t, e, f, o) => t.addEventListener(e, f, o);
    this.k = k; let drag = null;
    on(window, 'keydown', (e) => {
      if (e.code === 'Escape' && !S.paused && !I.locked) ctx.events.emit('ui:pause');
      if (S.paused) return;
      if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault();
      if (e.code === 'Space' && !e.repeat) I.jump = true;
      if (KEY[e.code] && !e.repeat) ctx.events.emit('action:' + KEY[e.code]);
      if (/^(Digit|Numpad)[1-9]$/.test(e.code)) ctx.events.emit('action:slot', +e.code.slice(-1));
    });
    on(window, 'keyup', (e) => k.delete(e.code));
    on(window, 'blur', () => { k.clear(); I.mouse = false; I.rmb = false; });
    const fail = () => { if (I.noLock || I.hadLock) return; I.noLock = true; ctx.events.emit('toast', 'Hold the mouse button and drag to look around'); };
    const lock = () => { if (I.touch || I.noLock) return; try { cv.requestPointerLock()?.catch?.(fail); } catch { fail(); } };
    on(document, 'pointerlockerror', fail);
    // own: the game itself released the lock; only Esc-releasing the lock should pause the game
    let own = false; const release = () => { own = true; document.exitPointerLock(); };
    on(document, 'pointerlockchange', () => {
      const was = I.locked; I.locked = document.pointerLockElement === cv;
      if (I.locked) { I.hadLock = true; if (I.free) release(); return; }
      if (!was) return; const mine = own; own = false;
      if (S.paused) return;
      if (!mine) ctx.events.emit('ui:pause'); else if (!I.free) lock();
    });
    // maps, journal and dialogue choices need a cursor; the lock comes back afterwards
    I.free = false;
    ctx.events.on('ui:cursor', (v) => { if (v) { I.free = true; if (I.locked) release(); } else if (I.free) { I.free = false; if (!S.paused && I.hadLock && !I.locked) lock(); } });
    ctx.events.on('ui:play', lock);
    ctx.events.on('ui:pause', () => { k.clear(); I.free = false; I.mouse = false; I.rmb = false; if (I.locked) release(); });
    on(cv, 'pointerdown', (e) => {
      if (S.paused) return;
      if (I.locked) { if (e.button === 0) I.mouse = true; if (e.button === 2) I.rmb = true; return; }
      if (I.free) return;
      if (e.pointerType === 'mouse') lock();
      this.tap = { t: performance.now(), x: e.clientX, y: e.clientY, first: !I.noLock && !I.touch };
      drag ??= { id: e.pointerId, x: e.clientX, y: e.clientY };
    });
    on(window, 'pointermove', (e) => {
      if (S.paused) return;
      if (I.locked) { I.dx += Math.max(-120, Math.min(120, e.movementX)); I.dy += Math.max(-120, Math.min(120, e.movementY)); }
      else if (drag?.id === e.pointerId) { const q = I.touch ? 2 : 1.7; I.dx += (e.clientX - drag.x) * q; I.dy += (e.clientY - drag.y) * q; drag.x = e.clientX; drag.y = e.clientY; }
    });
    for (const n of ['pointerup', 'pointercancel']) on(window, n, (e) => {
      I.mouse = false; I.rmb = false;
      if (drag?.id === e.pointerId) {
        drag = null; const q = this.tap;
        if (n === 'pointerup' && q && !q.first && performance.now() - q.t < 260 && Math.hypot(e.clientX - q.x, e.clientY - q.y) < 8) I.tap = true;
      }
    });
    on(cv, 'contextmenu', (e) => e.preventDefault());
    ctx.events.on('stick', (v) => { I.sx = v.x; I.sy = v.y; });
  },
  update(dt, ctx) {
    const I = ctx.input, k = this.k, h = (...c) => c.some((x) => k.has(x));
    // Keyboard/stick/touch set the axes only when they are actually used; otherwise whatever is already in
    // I.x / I.y stays (gamepad, autopilot, the command layer and headless tests all drive those directly).
    const kx = (h('KeyD', 'ArrowRight') ? 1 : 0) - (h('KeyA', 'ArrowLeft') ? 1 : 0), ky = (h('KeyW', 'ArrowUp') ? 1 : 0) - (h('KeyS', 'ArrowDown') ? 1 : 0);
    const sx = I.sx || 0, sy = I.sy || 0;
    if (kx || sx || I._ax) I.x = kx + sx;
    if (ky || sy || I._ay) I.y = ky + sy;
    I._ax = !!(kx || sx); I._ay = !!(ky || sy);
    // device-driven flags overwrite I.attack / I.block / I.sprint only when a device is actually used,
    // so the command layer, autopilot and headless tests can drive them directly (same rule as the axes).
    const devAttack = I.mouse || I.touchHit, devBlock = I.rmb || I.touchBlock || h('KeyC');
    if (devAttack || I._at) I.attack = !!devAttack;
    if (devBlock || I._bl) I.block = !!devBlock;
    I._at = !!devAttack; I._bl = !!devBlock;
    if (h('ShiftLeft', 'ShiftRight') || I.touchSprint || I._sp) I.sprint = h('ShiftLeft', 'ShiftRight') || !!I.touchSprint;
    I._sp = h('ShiftLeft', 'ShiftRight') || !!I.touchSprint;
    I.walk = h('AltLeft', 'AltRight');
    I.lmbPressed = false;
    if (I.tap) { I.tap = false; I.attackPressed = true; } else I.attackPressed = false;
  },
};

// Mairon — combat: directional swings from mouse movement, guard, parry → counter-thrust, stamina,
// weak points, and full hit feedback (owner's block 5 + block C decisions).
import * as THREE from 'three';
import { clamp, lerp, smooth } from '../core/math.js';
import { WEAPONS, WEAPON_ORDER, STAMINA, COMBAT, ZONES, ARMOUR, zoneAt } from '../config/items.js';
import { Stamina, applyArmour } from '../core/stamina.js';

export default {
  id: 'combat', label: 'The art of the sword',
  ready(ctx) {
    this.ctx = ctx; const S = ctx.state, E = ctx.events;
    S.hp = 100; S.maxHp = 100; S.armed = 'sword'; S.dir = 'right'; S.block = false; S.thrustReady = 0; S.dropped = false;
    this.stam = new Stamina();
    S.stamina = this.stam.v;
    this.swing = 0; this.swingDir = 'right'; this.hitDone = false; this.blockT = -1; this.parryT = -1; this.hurtFx = 0; this.hurtDir = 0; this.sinceHurt = 9;
    this.dx = 0; this.dy = 0; this.bufferDir = null; this.deadT = 0;
    ctx.services.combat = this;
    this._ui(ctx);
    E.on('action:weapon', () => this.cycleWeapon(ctx));
    E.on('action:sheathe', () => this.toggleDrop(ctx));
    E.on('player:teleport', () => { if (S.hp <= 0) { S.hp = S.maxHp; this.stam.reset(); S.dropped = false; this.deadT = 0; } });
    E.on('player:hurt', (o) => this.hurt(ctx, o));
    E.on('swing', (d) => this.playerSwing(ctx, d));
  },
  cycleWeapon(ctx) {
    const S = ctx.state; if (S.dropped || S.hp <= 0) return;
    const i = WEAPON_ORDER.indexOf(S.armed), next = WEAPON_ORDER[(i + 1) % WEAPON_ORDER.length];
    S.armed = next; ctx.events.emit('weapon', next); ctx.events.emit('toast', WEAPONS[next].name);
  },
  toggleDrop(ctx) { // R: drop / take up the weapon again (stamina rule)
    const S = ctx.state;
    if (S.dropped) { if (this.stam.rise()) { S.dropped = false; ctx.events.emit('toast', 'سلاح را برداشتی'); ctx.events.emit('weapon', S.armed); } else ctx.events.emit('toast', 'استامینای کافی برای برداشتن سلاح نیست'); }
  },
  /** Start a player swing. dir: 'left' | 'right' | 'up' | 'thrust' */
  playerSwing(ctx, dir) {
    const S = ctx.state, W = WEAPONS[S.armed]; if (S.paused || S.hp <= 0 || S.dropped || !W) return;
    if (this.swing > 0) return;
    const thrust = dir === 'thrust' || S.thrustReady > 0;
    const d = thrust ? 'thrust' : dir || 'right';
    const cost = thrust ? STAMINA.thrust : W.stam;
    if (!this.stam.spend(cost)) return this._dropWeapon(ctx);
    this.swing = (COMBAT.swingWindup + COMBAT.swingRecover) / W.speed; this.swingDir = d; this.hitDone = false; this.swingT = 0;
    S.thrustReady = 0; S.block = false;
    ctx.events.emit('swing:anim', { dir: d, dur: this.swing });
  },
  _dropWeapon(ctx) {
    const S = ctx.state; if (S.dropped) return;
    S.dropped = true; S.block = false; this.swing = 0;
    ctx.events.emit('weapon:dropped'); ctx.events.emit('toast', 'استامینا تمام شد — سلاح از دستت افتاد (کلید R)');
  },
  /** An enemy swings at the player. Called by the enemies module. */
  enemyStrike(orc, dmg, base) {
    const ctx = this.ctx, S = ctx.state, p = ctx.player;
    if (S.hp <= 0 || S.paused) return;
    const a = Math.atan2(-(orc.x - p.x), -(orc.z - p.z)), facing = Math.cos(a - p.yaw);
    if (S.block && facing > Math.cos(COMBAT.blockArc) && !S.dropped) {
      const perfect = this.blockT >= 0 && this.blockT < COMBAT.parryWindow;
      const W = WEAPONS[S.armed], cost = STAMINA.blockHit / (W?.block || 1);
      if (perfect) { // parry: no stamina loss on a perfect block, and a counter-thrust opens (owner's choice)
        S.thrustReady = COMBAT.thrustWindow; this.blockT = 99;
        ctx.events.emit('sfx', { id: 'parry' }); ctx.events.emit('toast', 'دفاع کامل — ضدحمله (کلیک چپ)');
        ctx.events.emit('block:parry');
        return;
      }
      this.stam.drain(cost);
      if (this.stam.empty) { this._dropWeapon(ctx); dmg *= 0.6; } // guard broken: some damage goes through
      else { dmg *= 0.15; ctx.events.emit('sfx', { id: 'parry' }); ctx.events.emit('block:hit'); }
    }
    this.hurt(ctx, { d: dmg, by: orc, zone: Math.random() < 0.25 ? ZONES.arm : ZONES.torso });
    void base;
  },
  hurt(ctx, { d, by, zone = ZONES.torso }) {
    const S = ctx.state; if (S.paused || S.hp <= 0) return;
    const armour = S.armour || ARMOUR.leather;
    const dmg = applyArmour(d, zone, armour);
    S.hp = Math.max(0, S.hp - dmg); this.hurtFx = 1; this.sinceHurt = 0;
    const p = ctx.player; this.hurtDir = by ? Math.atan2(-(by.x - p.x), -(by.z - p.z)) - p.yaw : 0;
    ctx.events.emit('sfx', { id: 'hurt' }); ctx.events.emit('hurt', dmg);
    if (S.hp <= 0) { this.deadT = 0.001; ctx.events.emit('player:died'); }
  },
  /** Resolve the hit frame of a player swing. */
  _resolve(ctx) {
    const S = ctx.state, p = ctx.player, W = WEAPONS[S.armed], E = ctx.events, EN = ctx.services.enemies;
    if (!EN || !W) return;
    const dir = new THREE.Vector3(); ctx.camera.getWorldDirection(dir);
    const range = W.reach + COMBAT.reachForgive;
    // aim height: where the camera ray meets the enemy tells us the zone (owner: weak points)
    const hit = EN.pick(ctx.camera.position, dir, range);
    if (!hit) { E.emit('sfx', { id: 'swing' }); return; }
    // is the target inside the swing arc?
    const to = new THREE.Vector3(hit.orc.x - p.x, 0, hit.orc.z - p.z).normalize(), fwd = new THREE.Vector3(-Math.sin(p.yaw), 0, -Math.cos(p.yaw));
    if (to.dot(fwd) < 0.35) { E.emit('sfx', { id: 'swing' }); return; }
    let base = W.dmg[this.swingDir] ?? W.dmg.right;
    if (this.swingDir === 'thrust') base *= 1.25; // counter-thrust hits harder
    if (hit.orc.state === 'block' && this.swingDir !== 'thrust' && this.swingDir !== 'up') { base *= 0.2; E.emit('sfx', { id: 'clang' }); E.emit('toast', 'دشمن دفاع کرد'); }
    const r = EN.damage(hit.orc, base, hit.zone, new THREE.Vector3(-Math.sin(p.yaw), 0, -Math.cos(p.yaw)));
    if (!r) return;
    E.emit('sfx', { id: 'hit' }); E.emit('hit:confirm', { dmg: r.dmg, weak: r.weak, zone: hit.zone.name, killed: r.killed });
    if (r.weak) E.emit('toast', `نقطهٔ ضعف! ${hit.zone.name} — ${Math.round(r.dmg)}`);
    if (r.killed) { E.emit('toast', `${hit.orc.name} کشته شد`); E.emit('enemy:killed', hit.orc); }
    else if (r.fled) E.emit('toast', `${hit.orc.name} پا به فرار گذاشت`);
  },
  update(dt, ctx) {
    const S = ctx.state, I = ctx.input, E = ctx.events, p = ctx.player;
    this.hurtFx = Math.max(0, this.hurtFx - dt * 0.8); this.sinceHurt += dt;
    if (S.paused) { this._hud(ctx); return; }
    // death and getting back up (owner: penalty and continue)
    if (S.hp <= 0) {
      this.deadT += dt;
      if (this.deadT > 3) { S.hp = S.maxHp * 0.6; this.stam.v = this.stam.max * 0.5; S.dropped = false; this.deadT = 0; ctx.events.emit('toast', 'به هوش آمدی — بخشی از نیرو از دست رفت'); E.emit('player:revive'); }
      this._hud(ctx); return;
    }
    // --- directional swings from mouse movement (owner: directional, like Mount & Blade)
    if (I.locked || I.touchHit) { this.dx += I.dx || 0; this.dy += I.dy || 0; }
    const ax = Math.abs(this.dx), ay = Math.abs(this.dy), TH = 42;
    if (ax > TH || ay > TH) {
      if (ax > ay) this.bufferDir = this.dx > 0 ? 'right' : 'left';
      else this.bufferDir = this.dy > 0 ? 'up' : 'up';
      this.dx *= 0.4; this.dy *= 0.4;
      if (this.blockT < 0) { S.dir = this.bufferDir; } // guarding direction follows the mouse too
    } else { this.dx *= Math.exp(-dt * 6); this.dy *= Math.exp(-dt * 6); }
    // --- guard
    const wantBlock = !!I.block && !S.dropped; // you can always raise your guard (it cancels a swing in progress)
    if (wantBlock && !S.block) { this.blockT = 0; S.block = true; this.swing = 0; E.emit('block:raise'); }
    else if (!wantBlock && S.block) { S.block = false; this.blockT = -1; }
    // holding a guard costs stamina every second (owner's block 5 decision) — but a freshly raised guard is free for the parry window
    if (S.block) { const prev = this.blockT; this.blockT += dt; if (prev >= COMBAT.parryWindow) { this.stam.drain(STAMINA.block * dt); if (this.stam.empty) this._dropWeapon(ctx); } }
    // --- attack
    if ((I.attackPressed || I.attack) && this.swing <= 0) {
      const thrust = S.thrustReady > 0;
      this.playerSwing(ctx, thrust ? 'thrust' : this.bufferDir || S.dir || 'right');
      this.bufferDir = null;
    }
    if (S.thrustReady > 0) S.thrustReady -= dt;
    // --- swing timing and hit frame
    if (this.swing > 0) {
      this.swing -= dt; this.swingT += dt;
      if (!this.hitDone && this.swingT >= COMBAT.swingWindup) { this.hitDone = true; this._resolve(ctx); }
    }
    // --- stamina regen (not while guarding, swinging or sprinting in a fight)
    const fighting = (ctx.services.enemies?.list || []).some((o) => !o.dead && o.alert > 0.3);
    const sprinting = I.sprint && (p.speed || 0) > 5;
    if (fighting && sprinting) this.stam.drain(STAMINA.sprint * dt);
    this.stam.update(dt, { regen: !S.block && this.swing <= 0 && !sprinting });
    if (S.dropped && this.stam.v >= STAMINA.riseCost && !I.block) { // stamina recovered: you can take the weapon up again
      if (this.autoRise !== false) { if (this.stam.rise()) { S.dropped = false; E.emit('weapon', S.armed); E.emit('toast', 'دوباره سلاح به دست گرفتی'); } }
    }
    S.stamina = this.stam.v;
    // slow regeneration of health out of combat
    if (!fighting && S.hp < S.maxHp && this.sinceHurt > 6) S.hp = Math.min(S.maxHp, S.hp + dt * 3);
    this._hud(ctx);
  },
  _ui(ctx) {
    // hit feedback overlay: blood vignette + direction marker + bars (owner chose "full")
    const d = document.createElement('style');
    d.textContent = `
      .cbars{position:absolute;left:50%;bottom:22px;transform:translateX(-50%);width:min(380px,56vw);display:flex;flex-direction:column;gap:4px;direction:rtl;background:rgba(8,10,6,.35);padding:8px 12px;border-radius:8px}
      .cbar{height:9px;border-radius:5px;background:rgba(0,0,0,.5);overflow:hidden;box-shadow:0 0 0 1px rgba(255,255,255,.12) inset}
      .cbar i{display:block;height:100%;width:100%;transition:width .12s}
      .cbar.hp i{background:linear-gradient(90deg,#8d1f13,#d3402c)}
      .cbar.st i{background:linear-gradient(90deg,#6a7a2a,#d8c25a)}
      .clab{font-size:12px;color:#e8dcc0;text-shadow:0 1px 2px #000;display:flex;justify-content:space-between;line-height:1.4}
      .churt{position:absolute;inset:0;pointer-events:none;z-index:1;opacity:0;background:radial-gradient(ellipse at center,rgba(0,0,0,0) 42%,rgba(150,12,6,.9) 100%);transition:opacity .1s}
      .cdead{position:absolute;left:0;right:0;top:34%;text-align:center;font-family:"Markazi Text",serif;font-size:56px;color:#d3402c;text-shadow:0 2px 20px #000;opacity:0;transition:opacity .6s}
      .chit{position:absolute;left:50%;top:50%;width:26px;height:26px;margin:-13px;border-radius:50%;border:2px solid #fff;opacity:0}
      .cinfo{position:absolute;left:50%;top:calc(50% + 40px);transform:translateX(-50%);font-size:15px;color:#f3e6c4;text-shadow:0 1px 3px #000;opacity:0;transition:opacity .3s;white-space:nowrap}`;
    document.head.append(d);
    const ui = document.getElementById('ui');
    const wrap = document.createElement('div'); wrap.className = 'hide-play';
    wrap.innerHTML = `<div class="churt"></div><div class="cdead">افتادی…</div><div class="chit"></div><div class="cinfo"></div>
      <div class="cbars"><div class="clab"><span>جان</span><span class="hpn"></span></div><div class="cbar hp"><i></i></div>
      <div class="clab"><span>استامینا</span><span class="stn"></span></div><div class="cbar st"><i></i></div></div>`;
    ui.append(wrap);
    const q = (s) => wrap.querySelector(s);
    this.el = { hurt: q('.churt'), dead: q('.cdead'), hit: q('.chit'), info: q('.cinfo'), hp: q('.cbar.hp i'), st: q('.cbar.st i'), hpn: q('.hpn'), stn: q('.stn') };
    ctx.events.on('hit:confirm', (o) => { const el = this.el.hit; el.style.borderColor = o.weak ? '#ffd479' : '#fff'; el.style.opacity = 1; clearTimeout(this.ht); this.ht = setTimeout(() => (el.style.opacity = 0), 160); this._info(`${o.zone} — ${Math.round(o.dmg)}`, o.weak); });
    ctx.events.on('block:parry', () => this._info('دفاع کامل — ضدحمله!', true));
    ctx.events.on('weapon:dropped', () => this._info('سلاح افتاد! (R)', true));
  },
  _info(text, strong) { const el = this.el.info; el.textContent = text; el.style.color = strong ? '#ffd479' : '#f3e6c4'; el.style.opacity = 1; clearTimeout(this.it); this.it = setTimeout(() => (el.style.opacity = 0), 1200); },
  _hud(ctx) {
    if (!this.el) return;
    const S = ctx.state, e = this.el;
    e.hurt.style.opacity = clamp(this.hurtFx).toFixed(2);
    e.dead.style.opacity = S.hp <= 0 ? 1 : 0;
    e.hp.style.width = `${clamp(S.hp / S.maxHp) * 100}%`;
    e.st.style.width = `${this.stam.ratio * 100}%`;
    e.st.style.filter = this.stam.ratio < 0.2 ? 'brightness(1.6)' : '';
    e.hpn.textContent = `${Math.ceil(S.hp)}`; e.stn.textContent = `${Math.round(this.stam.v)}`;
  },
};

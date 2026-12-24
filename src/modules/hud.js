// Mairon — minimal HUD for Block B: title / pause screen, control hints, toasts, clock, touch controls.
// The full configurable HUD (owner: "player-configurable") comes in its own block.
import { fa } from '../core/i18n.js';

const CSS = `
#ui{position:fixed;inset:0;pointer-events:none;font-family:Vazirmatn,system-ui,sans-serif;color:#f1e6c8;direction:rtl;user-select:none}
#ui *{box-sizing:border-box}
.scr{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:14px;background:radial-gradient(ellipse at center,rgba(12,16,10,.35),rgba(8,10,6,.82));pointer-events:auto;transition:opacity .5s;opacity:0;visibility:hidden}
.scr.on{opacity:1;visibility:visible}
.scr h1{font-family:"Markazi Text",Vazirmatn,serif;font-weight:700;font-size:min(15vw,132px);margin:0;color:#e2bd6a;text-shadow:0 4px 30px rgba(0,0,0,.7),0 0 2px #000;line-height:1}
.scr h1 small{display:block;font-family:Vazirmatn;font-size:18px;color:#cdbf98;font-weight:400;letter-spacing:.12em;direction:ltr;margin-top:6px}
.scr p{margin:0;color:#d6c9a6;font-size:17px;max-width:560px;text-align:center;line-height:1.9}
.scr .bar{width:260px;height:4px;background:rgba(255,255,255,.12);border-radius:4px;overflow:hidden}
.scr .bar i{display:block;height:100%;width:0;background:linear-gradient(90deg,#b88a3a,#f0d28a);transition:width .2s}
.scr button{pointer-events:auto;cursor:pointer;font-family:inherit;font-weight:700;font-size:20px;color:#1b1408;background:linear-gradient(#f0d28a,#c99a48);border:0;border-radius:4px;padding:12px 46px;box-shadow:0 6px 20px rgba(0,0,0,.5)}
.scr button:hover{filter:brightness(1.1)}
.keys{position:absolute;top:14px;left:16px;display:flex;gap:12px;flex-wrap:wrap;font-size:13px;color:#e9dfc3;background:rgba(10,12,8,.35);padding:6px 12px;border-radius:6px;max-width:min(560px,62vw);line-height:1.7}
#ui.is-touch .keys{display:none}
.keys b{color:#f0d28a;font-weight:700;margin-left:4px}
.hide-play{display:none}
#ui:not(.paused) .hide-play{display:revert}
#ui.paused .keys,#ui.paused .dot{display:none}
.clock{position:absolute;top:14px;right:18px;font-size:15px;color:#efe3c2;text-shadow:0 1px 3px #000;background:rgba(10,12,8,.35);padding:4px 12px;border-radius:4px}
.place{position:absolute;top:12%;left:0;right:0;text-align:center;font-family:"Markazi Text",serif;font-size:44px;color:#f3e6c4;text-shadow:0 2px 12px #000;opacity:0;transition:opacity 1.2s}
.place.on{opacity:1}
.toast{position:absolute;bottom:104px;left:50%;transform:translateX(-50%);background:rgba(12,14,9,.7);padding:8px 18px;border-radius:6px;font-size:16px;opacity:0;transition:opacity .4s;white-space:nowrap}
.toast.on{opacity:1}
.dot{position:absolute;left:50%;top:50%;width:5px;height:5px;margin:-2.5px;border-radius:50%;background:rgba(255,255,255,.8);box-shadow:0 0 2px #000}
.touch{display:none !important}
#ui.is-touch .touch{display:block !important}
.stick{position:absolute;bottom:26px;right:26px;width:130px;height:130px;border-radius:50%;background:rgba(255,255,255,.08);border:1px solid rgba(255,255,255,.25);pointer-events:auto;touch-action:none}
.stick i{position:absolute;left:50%;top:50%;width:54px;height:54px;margin:-27px;border-radius:50%;background:rgba(240,210,138,.55)}
.tb{position:absolute;bottom:18px;left:18px;display:grid;grid-template-columns:repeat(3,64px);gap:8px;direction:ltr}
.tb button{pointer-events:auto;touch-action:none;height:46px;border-radius:8px;border:1px solid rgba(255,255,255,.25);background:rgba(12,14,9,.55);color:#f1e6c8;font-family:inherit;font-size:14px}
`;

const HTML = `
  <div class="scr on"><h1>مایرون<small>MAIRON</small></h1><p class="sub">سرزمین روهان — عصر سوم</p><div class="bar"><i></i></div><button class="go" style="display:none">آغاز</button></div>
  <div class="clock hide-play"></div><div class="place"></div><div class="dot"></div><div class="toast"></div>
  <div class="keys"><span><b>W A S D</b>حرکت</span><span><b>Shift</b>دویدن</span><span><b>Space</b>پرش</span><span><b>V</b>اول/سوم‌شخص</span><span><b>کلیک چپ</b>ضربه (با حرکت ماوس جهت‌دار)</span><span><b>کلیک راست</b>دفاع</span><span><b>Q</b>سلاح</span><span><b>R</b>برداشتن سلاح</span><span><b>T</b>زمان</span><span><b>Esc</b>منو</span></div>
  <div class="touch hide-play"><div class="stick"><i></i></div><div class="tb"><button data-a="hit">ضربه</button><button data-a="jump">پرش</button><button data-a="view">دید</button><button data-a="sprint">دویدن</button><button data-a="time">زمان</button><button data-a="pause">منو</button></div></div>`;

export default {
  id: 'hud', label: 'Painting the interface',
  init(ctx) {
    const st = document.createElement('style'); st.textContent = CSS; document.head.append(st);
    const ui = document.createElement('div'); ui.id = 'ui'; ui.className = ctx.input?.touch ? 'paused is-touch' : 'paused'; ui.innerHTML = HTML;
    document.body.append(ui);
    const E = ctx.events;
    // every element is looked up by a local closure (nothing stored on the module object)
    const pick = (sel) => ui.querySelector(sel);
    this.el = { ui, scr: pick('.scr'), sub: pick('.sub'), bar: pick('.bar'), barI: pick('.bar i'), go: pick('.go'), clock: pick('.clock'), place: pick('.place'), toast: pick('.toast') };
    this.shown = false; this.first = true;
    this.el.go.onclick = () => this.play(ctx);
    E.on('ui:pause', () => this.pause(ctx));
    E.on('toast', (t) => this.toast(t));
    E.on('place', (t) => this.place(t));
    // touch controls: left stick to move, buttons on the left for actions
    const stick = pick('.stick'), knob = pick('.stick i'), tb = pick('.tb'); let sid = null;
    const mv = (e) => { const r = stick.getBoundingClientRect(), dx = (e.clientX - (r.left + r.width / 2)) / (r.width / 2), dy = (e.clientY - (r.top + r.height / 2)) / (r.height / 2), l = Math.max(1, Math.hypot(dx, dy)); knob.style.transform = `translate(${(dx / l) * 34}px,${(dy / l) * 34}px)`; E.emit('stick', { x: dx / l, y: -dy / l }); };
    stick.onpointerdown = (e) => { sid = e.pointerId; stick.setPointerCapture(sid); mv(e); };
    stick.onpointermove = (e) => { if (e.pointerId === sid) mv(e); };
    stick.onpointerup = stick.onpointercancel = () => { sid = null; knob.style.transform = ''; E.emit('stick', { x: 0, y: 0 }); };
    let sprint = false;
    tb.onpointerdown = (e) => {
      const a = e.target.dataset?.a; if (!a) return; e.preventDefault();
      if (a === 'hit') { ctx.input.touchHit = true; e.target.setPointerCapture?.(e.pointerId); }
      else if (a === 'jump') ctx.input.jump = true;
      else if (a === 'sprint') { sprint = !sprint; ctx.input.touchSprint = sprint; e.target.classList.toggle('on', sprint); }
      else E.emit(a === 'pause' ? 'ui:pause' : 'action:' + a);
    };
    tb.onpointerup = tb.onpointercancel = () => { ctx.input.touchHit = false; };
  },
  progress(k) { this.el.barI.style.width = `${Math.round(k * 100)}%`; this.el.sub.textContent = `در حال ساختن جهان… ${fa(Math.round(k * 100))}٪`; },
  ready(ctx) {
    this.el.bar.style.display = 'none'; this.el.go.style.display = '';
    if (!this.shown) { this.el.sub.textContent = 'سرزمین روهان — عصر سوم'; this.shown = true; }
    const qs = new URLSearchParams(location.search);
    if (qs.has('test') || qs.has('autoplay')) this.play(ctx, true);
  },
  play(ctx, quiet) { const S = ctx.state; S.paused = false; S.hold = false; this.el.ui.classList.remove('paused'); this.el.scr.classList.remove('on'); if (!quiet) ctx.events.emit('ui:play'); },
  pause(ctx) { const S = ctx.state; if (S.paused) return; S.paused = true; this.el.ui.classList.add('paused'); this.el.sub.textContent = 'مکث'; this.el.go.textContent = 'ادامه'; this.el.scr.classList.add('on'); },
  toast(t) { const el = this.el.toast; el.textContent = t; el.classList.add('on'); clearTimeout(this.tt); this.tt = setTimeout(() => el.classList.remove('on'), 2200); },
  place(t) { const el = this.el.place; el.textContent = t; el.classList.add('on'); clearTimeout(this.pt); this.pt = setTimeout(() => el.classList.remove('on'), 3200); },
  update(dt, ctx) {
    const S = ctx.state; if (S.paused) return;
    if ((this.t = (this.t || 0) - dt) <= 0) {
      this.t = 0.5; const h = S.hours | 0, m = Math.floor((S.hours % 1) * 60), night = S.night > 0.5;
      this.el.clock.textContent = `${night ? '🌙' : '☀️'} ${fa(String(h).padStart(2, '0') + ':' + String(m).padStart(2, '0'))}  ·  ${S.view === 'fp' ? 'اول‌شخص' : 'سوم‌شخص'}`;
    }
    if (this.first) { this.first = false; ctx.events.emit('place', ctx.layout.name); }
  },
};

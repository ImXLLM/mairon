// Mairon — stamina: the heart of the combat block (owner: harsh rules, medium numbers, zero = weapon falls).
// Pure logic, no rendering, so it can be tested headless.
import { STAMINA } from '../config/items.js';

export class Stamina {
  constructor(max = STAMINA.max) { this.max = max; this.v = max; this.delay = 0; this.empty = false; }
  get value() { return this.v; }
  get ratio() { return this.v / this.max; }
  /** Spend stamina. Returns false (and sets `empty`) if there is not enough. */
  spend(cost) {
    if (cost <= 0) return true;
    if (this.v < cost) { this.v = 0; this.empty = true; this.delay = STAMINA.regenDelay; return false; }
    this.v -= cost; this.delay = STAMINA.regenDelay;
    if (this.v <= STAMINA.dropAt) this.empty = true;
    return true;
  }
  /** Force a loss (a blow landing on your guard) — never "fails", just drains. */
  drain(cost) { this.v = Math.max(0, this.v - cost); this.delay = STAMINA.regenDelay; if (this.v <= STAMINA.dropAt) this.empty = true; return this.v; }
  update(dt, { regen = true, rate = STAMINA.regen } = {}) {
    if (this.delay > 0) { this.delay -= dt; return; }
    if (!regen) return;
    // after hitting zero (weapon dropped) you still recover, just slower — otherwise the weapon could never be taken up again
    this.v = Math.min(this.max, this.v + rate * dt * (this.empty ? 0.6 : 1));
  }
  /** Pick the weapon back up after it fell (owner: costs stamina). */
  rise() { if (this.v < STAMINA.riseCost) return false; this.v -= STAMINA.riseCost; this.empty = false; this.delay = STAMINA.regenDelay; return true; }
  reset() { this.v = this.max; this.empty = false; this.delay = 0; }
}

/** Damage after armour and zone rules. Unarmoured limb = double damage (owner's block 5 decision). */
export function applyArmour(base, zone, armour) {
  const cover = armour?.zones?.[zone.id] || 0;
  let dmg = base * zone.mult;
  if (zone.limb && cover <= 0) dmg *= 2; // weak point
  return dmg * (1 - cover);
}

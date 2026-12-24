// Mairon — weapons, armour and body zones (data only). Owner: "all the weapons of Rohan according to the books".
// Books (LotR) name for the Rohirrim: sword (often a long sword), spear, bow, axe; plus shield and mail.
export const WEAPONS = {
  sword: { id: 'sword', name: 'شمشیر (Sword)', nameEn: 'Sword', reach: 2.3, dmg: { left: 22, right: 26, up: 30, thrust: 34 }, stam: 8, speed: 1, block: 1, zone: 'edge' },
  spear: { id: 'spear', name: 'نیزه (Spear)', nameEn: 'Spear', reach: 3.4, dmg: { left: 18, right: 18, up: 26, thrust: 42 }, stam: 10, speed: 0.85, block: 0.8, zone: 'point' },
  axe:   { id: 'axe',   name: 'تبر (Axe)',     nameEn: 'Axe',   reach: 1.9, dmg: { left: 30, right: 34, up: 40, thrust: 20 }, stam: 11, speed: 0.8, block: 0.7, zone: 'edge' },
  bow:   { id: 'bow',   name: 'کمان (Bow)',    nameEn: 'Bow',   reach: 60, dmg: { thrust: 30 }, stam: 12, speed: 1, block: 0.3, zone: 'point' },
};
export const WEAPON_ORDER = ['sword', 'spear', 'axe', 'bow']; // Q cycles through these (bow aiming comes in the mounted-archery block)

// Body zones — owner chose 4: head, torso, right arm, left leg. Unarmoured limb = double damage (block 5 decision).
export const ZONES = {
  head:  { id: 'head',  name: 'سر (Head)',      y0: 1.45, y1: 1.8, mult: 1.6 },
  torso: { id: 'torso', name: 'تنه (Torso)',    y0: 0.85, y1: 1.45, mult: 1.0 },
  arm:   { id: 'arm',   name: 'دست راست (Arm)', y0: 0.95, y1: 1.4, mult: 1.0, limb: true },
  leg:   { id: 'leg',   name: 'پای چپ (Leg)',   y0: 0.0,  y1: 0.85, mult: 0.9, limb: true },
};
/** Where a hit lands on a standing body of height h, given the hit height relative to its feet and the side. */
export function zoneAt(relY, side) {
  if (relY > 1.45) return ZONES.head;
  if (relY > 0.85) return side > 0.15 ? ZONES.arm : ZONES.torso;
  return ZONES.leg;
}

// Armour: each zone may be armoured. Unarmoured limb takes double damage (owner's block 5 decision).
export const ARMOUR = {
  none:   { id: 'none',   name: 'بدون زره', zones: {} },
  leather:{ id: 'leather',name: 'چرمی',     zones: { torso: 0.25, arm: 0.1 } },
  mail:   { id: 'mail',   name: 'زره حلقه‌ای (Mail)', zones: { torso: 0.55, head: 0.35, arm: 0.3 } },
  orc:    { id: 'orc',    name: 'زره اوراک', zones: { torso: 0.3, head: 0.2 } },
};

export const STAMINA = {
  max: 100,
  regen: 22,          // per second when idle
  regenDelay: 0.7,    // seconds after spending before regen resumes
  swing: 8,           // owner: medium, ~12 swings from full
  block: 5,           // holding a block per second
  blockHit: 9,        // losing stamina when a blow lands on your guard
  sprint: 6,          // per second while sprinting in combat
  thrust: 12,
  guardBreak: 18,     // stamina cost when your guard is broken (weapon knocked aside)
  dropAt: 0,          // owner: zero stamina = weapon falls
  riseCost: 25,       // stamina to pick the weapon back up
};

export const COMBAT = {
  blockArc: 1.05,     // radians either side of facing that a guard covers (~120° total)
  parryWindow: 0.28,  // seconds after raising guard in which a block is a perfect parry
  thrustWindow: 0.9,  // after a successful block, a click within this window is a counter-thrust
  swingWindup: 0.14,  // seconds from click to the hit frame
  swingRecover: 0.26,
  knock: 1.6,         // metres of push on a hit
  reachForgive: 0.25, // extra reach so fair hits register
};

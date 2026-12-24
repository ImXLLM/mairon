// Mairon — V1 slice layout: the Eastfold of Rohan (data only; geometry is built by modules).
// Every name lives here (or in config/names.js) so the Tolkien layer stays swappable.
//
// Coordinates: x = east (+) / west (−), z = south (+) / north (−), metres. North is −z.
// The slice is 1.6 × 1.6 km (owner's choice: "small, 1–2 km").
import { Path, smooth } from '../core/math.js';

const SIZE = 1600, HALF = SIZE / 2;

const keep = { id: 'edras', kind: 'keep', name: 'Edras (آدراس)', x: -150, z: 60, y: 31, r1: 46, r2: 96 };
const villages = [
  { id: 'underharrow', kind: 'village', name: 'Underharrow (زیرتپه)', x: 96, z: 176, y: 15, r: 46 },
  { id: 'upbourn', kind: 'village', name: 'Upbourn (بالارود)', x: -6, z: -196, y: 15.5, r: 40 },
];
const outpost = { id: 'eastwatch', kind: 'outpost', name: 'East-watch (دیده‌بان خاوری)', x: 470, z: -90, y: 24, r: 22 };
const river = { x: 120, meander: 55, level: 8, fall: 0.0018, w: 11, depth: 1.6, valley: 150 };

// River functions are defined first so roads can cross the river exactly where it is (deterministic layout).
export const riverX = (z) => river.x + Math.sin(z * 0.0031 + 0.6) * river.meander + Math.sin(z * 0.0093 + 2.1) * river.meander * 0.28;
export const riverY = (z) => river.level + z * river.fall;
export const bridgeZ = -118; // where the north road crosses the Snowbourn
export const bridgeX = riverX(bridgeZ);
const roads = [
  // keep -> Underharrow -> east, past the outpost, towards the gap (Isengard front)
  new Path([[keep.x + 8, keep.y, keep.z + 62], [keep.x + 34, keep.y - 3, keep.z + 60], [-40, 22, 104], [0, 20, 120], [villages[0].x, villages[0].y, villages[0].z], [260, 14, 120], [400, 18, 10], [outpost.x - 22, outpost.y, outpost.z + 12], [HALF, 26, -120]], 3),
  // keep -> north across the river -> Upbourn
  new Path([[keep.x + 30, keep.y, keep.z - 26], [-104, 22, -62], [bridgeX - 16, riverY(bridgeZ) + 2.2, bridgeZ + 2], [bridgeX + 16, riverY(bridgeZ) + 2.2, bridgeZ - 2], [villages[1].x, villages[1].y, villages[1].z], [bridgeX + 20, 15, -300], [bridgeX + 10, 14, -HALF]], 3),
  // west road towards the mountain foothills
  new Path([[keep.x - 40, keep.y, keep.z + 6], [-290, 27, 70], [-420, 30, 30], [-520, 34, -40]], 3),
];
// bridge over the Snowbourn on the north road (found where the road crosses the river)
const bridge = (() => {
  const z = bridgeZ, x = bridgeX, y = riverY(z);
  return { x, z, y: y + 2.2, water: y, yaw: Math.PI / 2, len: river.w + 10 }; // spans across the river (river runs north-south)
})();

const sites = [keep, ...villages, outpost];

const spawn = { x: keep.x + 10, z: keep.z + 62, yaw: 0, pitch: 0.07 }; // on the south approach road; yaw 0 looks north (-z) at Edras on its hill
export const layout = {
  id: 'eastfold', name: 'Eastfold of Rohan (شرق روهان)', size: SIZE, half: HALF,
  // home = the hand-shaped part of the slice; streaming ground can take over beyond it later (Block: world scale)
  home: { x: 0, z: 0, half: HALF },
  spawn,
  keep, villages, outpost, sites, river, roads, bridges: [bridge],
  mountain: { from: -330, h: 150, steep: 2.4, span: 520 }, // western spur of Ered Nimrais (White Mountains)
  rise: { from: 300, to: 780, h: 26 },    // eastern rise towards the gap
  plains: { h: 9 },
  snow: { line: 112 }, // snow only on the high tops; the pine belt below stays green
  treeTarget: 4000, // owner: ~3-5 thousand trees in the V1 slice
  plainTrees: 0.03, // chance of a lone oak on the open grass (keeps the plains open but alive)
  forest: { th: 0.1 },
  regions: [
    { id: 'eastfold', name: 'Eastfold (دشت خاوری)', indoor: 1, test: () => true },
  ],
  /** Trodden / bare ground: roads, yards and fields (0..1) */
  dirtAt(x, z) {
    let d = 0;
    for (const r of roads) d = Math.max(d, 1 - smooth(1.6, 4.6, r.nearest(x, z).dist));
    d = Math.max(d, 0.9 * (1 - smooth(keep.r1 - 14, keep.r1 - 1, Math.hypot(x - keep.x, z - keep.z)))); // trodden yard inside the palisade
    for (const v of villages) d = Math.max(d, 0.8 * (1 - smooth(8, v.r * 0.7, Math.hypot(x - v.x, z - v.z))));
    for (const f of fields) { const dx = Math.abs(x - f.x) - f.w / 2, dz = Math.abs(z - f.z) - f.d / 2, e = Math.hypot(Math.max(dx, 0), Math.max(dz, 0)); d = Math.max(d, (f.crop ? 0.55 : 0.85) * (1 - smooth(-1.5, 3, e))); } // distance to the field rectangle (0 inside)
    return d;
  },
  /** True if a point is free for vegetation / props (not in a yard, road, river or building footprint) */
  isFree(x, z, m = 0) {
    for (const s of sites) if (Math.hypot(x - s.x, z - s.z) < (s.kind === 'keep' ? 64 : s.r * 0.72) + m) return false;
    if (Math.hypot(x - spawn.x, z - spawn.z) < 6 + m) return false;
    for (const r of roads) if (r.nearest(x, z).dist < 4 + m) return false;
    for (const f of fields) if (Math.abs(x - f.x) < f.w / 2 + m + 2 && Math.abs(z - f.z) < f.d / 2 + m + 2) return false; // outside every field
    if (Math.abs(x - river.x) < river.w * 0.5 + m + 4 && Math.abs(x - river.x) < 1e9) { const rx = river.x + Math.sin(z * 0.0031 + 0.6) * river.meander + Math.sin(z * 0.0093 + 2.1) * river.meander * 0.28; if (Math.abs(x - rx) < river.w * 0.5 + m + 3) return false; } // not in the riverbed
    return true;
  },
  wallZ: () => 1e9,
};

// farm fields around the villages (dirt / crops) — decided with the owner in the village block later
export const fields = [
  { x: 150, z: 250, w: 46, d: 30, crop: true }, { x: 40, z: 236, w: 34, d: 24, crop: false },
  { x: -70, z: -150, w: 40, d: 26, crop: true }, { x: 54, z: -150, w: 30, d: 22, crop: false },
];

// building plots (x, z, yaw, w, d, kind) — filled in by the keep/village modules, defined here as data
export const plots = { houses: [], halls: [], props: [] };

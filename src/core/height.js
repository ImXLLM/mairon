// Mairon — height model for the V1 Rohan slice. Pure math, no meshes.
//
// The slice is a ~1.6 × 1.6 km valley of the Mark:
//   west   : a spur of the White Mountains (rocky / snow)
//   middle : the Snowbourn (Snawburn) river valley with Edras on its keep-hill,
//            two villages and a border outpost on the eastern rise
//   east   : open plains rising to the gap — the direction of Isengard (V1 enemy front)
// Biomes: grass (Rohan green), forest, rock (mountain), snow (high), dirt (roads, fields, river banks).
import { clamp, lerp, smooth, noise2, fbm, ridged } from './math.js';

export function createHeightModel(L) {
  const keep = L.keep;

  // ---- Snowbourn river: runs north -> south, curving through the valley
  const riverX = (z) => L.river.x + Math.sin(z * 0.0031 + 0.6) * L.river.meander + Math.sin(z * 0.0093 + 2.1) * L.river.meander * 0.28;
  const riverDist = (x, z) => Math.abs(x - riverX(z));
  const riverY = (z) => L.river.level + z * L.river.fall; // gently falling south

  // ---- keep hill: a flat-topped knoll, steep sides (Edras sits on top)
  const hill = (x, z) => {
    const dx = x - keep.x, dz = z - keep.z;
    const d = Math.hypot(dx, dz * 1.08) + fbm(x * 0.05, z * 0.05, 3) * 2.2 * smooth(keep.r1, keep.r1 + 4, Math.hypot(dx, dz));
    const k = 1 - smooth(keep.r1, keep.r2, d);
    return { k, d };
  };

  // ---- western mountain spur (White Mountains, Ered Nimrais) rising towards -x
  const mountain = (x, z) => {
    // rises from `from` (foot hills) to full height `span` metres further west
    const span = L.mountain.span || 480;
    const t = smooth(L.mountain.from, L.mountain.from - span, x + fbm(x * 0.004, z * 0.004, 3) * 90);
    if (t <= 0) return 0;
    const ridge = ridged(x * 0.0035 + 7, z * 0.0035, 4);
    return Math.pow(t, 1 / (L.mountain.steep || 2)) * (L.mountain.h * (0.35 + ridge * 0.9) + fbm(x * 0.02, z * 0.02, 3) * 6);
  };

  // ---- eastern rise towards the gap (Isengard front) — low grassy hills
  const rise = (x, z) => {
    const t = smooth(L.rise.from, L.rise.to, x);
    return t * (L.rise.h * (0.6 + fbm(x * 0.0045 + 3, z * 0.0045, 3) * 0.6));
  };

  const orig = (x, z) => {
    // base rolling Rohan plains: long swells + gentle detail
    let h = 12 + fbm(x * 0.0022, z * 0.0022, 4) * L.plains.h + fbm(x * 0.012 + 5, z * 0.012, 3) * 1.3;
    h += mountain(x, z);
    h += rise(x, z);
    // river valley: carve down to the water level near the river, broad gentle sides
    const rd = riverDist(x, z), bank = L.river.w * 0.5;
    const valley = 1 - smooth(bank, L.river.valley, rd);
    h = lerp(h, Math.min(h, riverY(z) + 1.6 + Math.max(0, rd - bank) * 0.05), valley);
    if (rd < bank + 2.5) h = Math.min(h, riverY(z) - L.river.depth + (rd / (bank + 2.5)) ** 2 * L.river.depth);
    // road cuts: a road bed sits close to the drawn road (so the dirt follows the ground and bridges meet it)
    for (const r of L.roads) {
      const q = r.nearest(x, z);
      if (q.dist < 9) h = lerp(q.y - 0.05, h, smooth(2.6, 9, q.dist));
    }
    // village knolls: flatten gentle pads
    for (const v of L.villages) {
      const r = Math.hypot(x - v.x, z - v.z);
      if (r < v.r + 14) h = lerp(v.y, h, smooth(v.r, v.r + 14, r));
    }
    // border outpost rise: a small mound with a flat top
    { const o = L.outpost, r = Math.hypot(x - o.x, z - o.z); if (r < o.r + 12) h = lerp(o.y, h, smooth(o.r, o.r + 12, r)); }
    // keep hill last so it wins over everything
    const H = hill(x, z);
    if (H.k > 0) h = lerp(h, keep.y, Math.pow(H.k, 0.85));
    return h;
  };

  const height = orig;

  /** Biome weights at a point: {grass, forest, rock, snow, dirt} — used by terrain colouring and vegetation. */
  const forestField = (x, z) => fbm(x * 0.0035 + 11, z * 0.0035 - 4, 3) + fbm(x * 0.02, z * 0.02, 2) * 0.25;
  const biome = (x, z, h) => {
    const m = mountain(x, z);
    let rock = clamp(smooth(L.mountain.h * 0.55, L.mountain.h * 0.85, m) + (1 - smooth(0.42, 0.72, slope(x, z))) * smooth(14, 34, m));
    let snow = smooth(L.snow.line, L.snow.line + 16, h + noise2(x * 0.03, z * 0.03) * 8) * (1 - smooth(0.62, 0.9, slope(x, z)));
    // forest belts: noise-driven patches on the valley sides, the Firr Wood in the north
    const ff = forestField(x, z);
    const wood = smooth(L.forest.th - 0.12, L.forest.th + 0.12, ff) * (1 - smooth(L.mountain.h * 0.25, L.mountain.h * 0.45, m));
    let forest = wood * (1 - rock) * (1 - snow);
    // dirt: river banks, and trodden ground around sites and roads is added by the layout's dirt field
    const bank = 1 - smooth(L.river.w * 0.5 + 0.8, L.river.w * 0.5 + 4.5, riverDist(x, z));
    let dirt = bank;
    const siteD = L.dirtAt ? L.dirtAt(x, z) : 0;
    dirt = Math.max(dirt, siteD);
    if (H_keep(x, z) < keep.r1 + 1) dirt = Math.max(dirt, 0.35 * (1 - smooth(keep.r1 - 6, keep.r1 + 1, H_keep(x, z))));
    dirt *= (1 - rock) * (1 - snow);
    const grass = clamp(1 - rock - snow) * (1 - forest * 0.85); // never negative, so the snow/rock caps keep a green tint in the shader
    return { grass, forest, rock, snow, dirt };
  };
  const H_keep = (x, z) => Math.hypot(x - keep.x, (z - keep.z) * 1.08);
  const slope = (x, z) => {
    const e = 1.5;
    return Math.hypot(orig(x + e, z) - orig(x - e, z), orig(x, z + e) - orig(x, z - e)) / (2 * e);
  };

  return { orig, height, biome, slope, riverX, riverDist, riverY, forestField, mountain, rise };
}

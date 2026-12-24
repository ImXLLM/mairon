// Shared world service. Modules talk to each other through this (and the EventBus).
export class World {
  constructor(collision, layout) {
    this.collision = collision; this.layout = layout;
    this.fires = [];          // torches and campfires -> fires module
    this.resources = [];      // resource nodes (wood, stone) -> economy / gathering
    this.markers = [];        // map & compass markers {id, name, x, z, type}
    this.interactables = [];  // things that react to E -> interact module
    this.sites = [];          // settlements, keeps, outposts  {id, name, kind, x, z, r}
    this._height = () => 0;
  }
  setHeightProvider(fn) { this._height = fn; }
  heightAt(x, z) { return this._height(x, z); }
  slopeAt(x, z, e = 0.8) {
    const h = this._height;
    return Math.hypot(h(x + e, z) - h(x - e, z), h(x, z + e) - h(x, z - e)) / (2 * e);
  }
  /** Standable height below `from` (terrain or structure) */
  groundAt(x, z, from = 1e9) { return this.collision.floorAt(x, z, from, this.heightAt(x, z)); }
  addFire(f) { const o = { size: 1, color: 0xff9a42, power: 1, flame: true, ...f }; this.fires.push(o); return o; }
  addResource(r) { this.resources.push(r); return r; }
  addInteractable(i) { this.interactables.push(i); return i; }
  addSite(s) { this.sites.push(s); this.markers.push({ id: s.id, name: s.name, x: s.x, z: s.z, type: s.kind }); return s; }
  regionAt(x, y, z) {
    for (const r of this.layout.regions) if (r.test(x, y, z)) return r;
    return null;
  }
}

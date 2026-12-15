// Level world: parses an ASCII map into a cell grid, builds merged geometry, and answers
// collision, line-of-sight and pathfinding queries for the player and the enemy.
import * as THREE from 'three';
import { Buckets, buildGroupMesh } from './geo.js';
import { mat, materials } from './materials.js';
import { buildProp, buildInstanced } from './props.js';
import { labelAtlas } from './textures.js';

import { F } from './flags.js';
export { F };
export const MARKERS = '0123456789acefghijkmnqrstuvwxyz@M';
const PROP_FLAGS = {
  B: F.SOLID | F.LOW | F.PROP, b: F.SOLID | F.LOW | F.PROP, C: F.SOLID | F.OPAQUE | F.PROP | F.TALL,
  T: F.SOLID | F.LOW | F.PROP, K: F.SOLID | F.OPAQUE | F.PROP | F.TALL, S: F.SOLID | F.LOW | F.PROP,
  H: F.SOLID | F.PROP, A: F.SOLID | F.OPAQUE | F.PROP | F.TALL, J: F.SOLID | F.LOW | F.PROP,
  R: F.SOLID | F.OPAQUE | F.PROP | F.TALL, Q: F.SOLID | F.LOW | F.PROP, p: F.SOLID | F.PROP,
  G: F.SOLID | F.LOW | F.PROP, O: F.SOLID | F.OPAQUE | F.PROP | F.TALL, o: F.SOLID | F.PROP | F.TALL,
  Y: F.SOLID | F.OPAQUE | F.PROP | F.TALL, '=': F.SOLID | F.LOW | F.PROP,
};
const GROUPED = new Set(['B', 'b', 'T', 'S', 'Q', 'J', 'A', 'G', '=']);
const DOOR_CHARS = 'DdLEZ';
const DIRS4 = [[1, 0], [-1, 0], [0, 1], [0, -1]];
const FLOOR_SCALE = { tilePattern: 1, kitchenFloor: 1, wood: 2, stoneFloor: 2, concrete: 4 };
const WALL_VSCALE = { plaster: 3.2, stone: 2, kitchenTile: 2, concreteWall: 3 };

class Heap {
  constructor() { this.a = []; this.f = []; }
  push(i, f) {
    const a = this.a, ff = this.f; a.push(i); ff.push(f);
    let n = a.length - 1;
    while (n > 0) {
      const p = (n - 1) >> 1;
      if (ff[p] <= ff[n]) break;
      [a[p], a[n]] = [a[n], a[p]]; [ff[p], ff[n]] = [ff[n], ff[p]]; n = p;
    }
  }
  pop() {
    const a = this.a, ff = this.f, top = a[0];
    const li = a.pop(), lf = ff.pop();
    if (a.length) {
      a[0] = li; ff[0] = lf;
      let n = 0;
      for (;;) {
        const l = n * 2 + 1, r = l + 1;
        let m = n;
        if (l < a.length && ff[l] < ff[m]) m = l;
        if (r < a.length && ff[r] < ff[m]) m = r;
        if (m === n) break;
        [a[m], a[n]] = [a[n], a[m]]; [ff[m], ff[n]] = [ff[n], ff[m]]; n = m;
      }
    }
    return top;
  }
  get size() { return this.a.length; }
}

export class World {
  constructor(game, def, rng) {
    this.game = game;
    this.def = def;
    this.rng = rng || Math.random;
    this.group = new THREE.Group();
    this.group.name = 'world';
    const rows = typeof def.map === 'function' ? def.map(this.rng) : def.map;
    this.rows = rows;
    this.H = rows.length;
    this.W = Math.max(...rows.map((r) => r.length));
    const N = this.W * this.H;
    this.cells = new Array(N);
    this.flags = new Uint16Array(N);
    this.markers = {};
    this.doors = [];
    this.doorAt = new Map();
    this.hides = [];
    this.interactables = [];
    this.pots = [];
    this.windows = [];
    this.updaters = [];
    this.dynamic = [];
    this.zones = def.zones || [];
    this.zoneIdx = new Int16Array(N).fill(-1);
    this.instanced = { shelves: [], gaps: [], racks: [], coats: [], hats: [] };
    this.parse();
    if (def.prebuild) def.prebuild(this, game);
    this.build();
  }

  // ---------- grid basics ----------
  idx(x, z) { return z * this.W + x; }
  inb(x, z) { return x >= 0 && z >= 0 && x < this.W && z < this.H; }
  ch(x, z) { return this.inb(x, z) ? this.cells[this.idx(x, z)] : ' '; }
  fl(x, z) { return this.inb(x, z) ? this.flags[this.idx(x, z)] : F.SOLID | F.OPAQUE | F.VOID; }
  zone(x, z) {
    const zi = this.inb(x, z) ? this.zoneIdx[this.idx(x, z)] : -1;
    const d = this.def;
    const base = { floor: d.floor || 'wood', wall: d.wall || 'plaster', ceil: d.ceil || 3.2, outdoor: false };
    return zi >= 0 ? { ...base, ...this.zones[zi] } : base;
  }
  isWallish(x, z) { return (this.fl(x, z) & (F.WALL | F.VOID)) !== 0 || this.ch(x, z) === 'N'; }
  isOpen(x, z) { return (this.fl(x, z) & (F.WALL | F.VOID)) === 0; }
  marker(c) { const m = this.markers[c]; return m ? m[0] : null; }
  markerAll(c) { return this.markers[c] || []; }
  center(x, z) { return new THREE.Vector3(x + 0.5, 0, z + 0.5); }

  parse() {
    const { W, H, rows } = this;
    for (let z = 0; z < H; z++) {
      for (let x = 0; x < W; x++) {
        const c = rows[z][x] || ' ';
        const i = this.idx(x, z);
        this.cells[i] = c;
        let f = 0;
        if (c === '#') f = F.WALL | F.SOLID | F.OPAQUE;
        else if (c === 'W') f = F.WALL | F.SOLID | F.OPAQUE | F.WINDOW;
        else if (c === ' ') f = F.VOID | F.SOLID | F.OPAQUE;
        else if (c === '.' || c === 'X') f = F.WALK | (c === 'X' ? F.EXIT : 0);
        else if (c === ',') f = F.WALK | F.WATER;
        else if (MARKERS.includes(c)) { f = F.WALK; (this.markers[c] = this.markers[c] || []).push({ x, z }); }
        else if (DOOR_CHARS.includes(c)) f = F.DOOR | F.WALK;
        else if (c === 'N') f = F.SOLID | F.OPAQUE;
        else if (PROP_FLAGS[c] !== undefined) f = PROP_FLAGS[c];
        else f = F.WALK;
        this.flags[i] = f;
        for (let k = this.zones.length - 1; k >= 0; k--) {
          const zn = this.zones[k];
          if (x >= zn.x0 && x <= zn.x1 && z >= zn.z0 && z <= zn.z1) { this.zoneIdx[i] = k; break; }
        }
      }
    }
    // markers on wet floors become wet if most neighbours are wet
    for (const list of Object.values(this.markers)) for (const m of list) {
      let wet = 0, dry = 0;
      for (const [dx, dz] of DIRS4) { const f = this.fl(m.x + dx, m.z + dz); if (f & F.WATER) wet++; else if (f & F.WALK) dry++; }
      if (wet > dry) this.flags[this.idx(m.x, m.z)] |= F.WATER;
    }
    this.baseFlags = this.flags.slice();
  }

  // ---------- geometry ----------
  build() {
    const b = new Buckets(true);
    this.buckets = b;
    const { W, H } = this;
    const occl = (x, z) => (this.fl(x, z) & (F.WALL | F.VOID | F.TALL)) !== 0 || this.ch(x, z) === 'N';
    const corner = (x, z) => { // AO at grid corner
      let n = 0;
      if (occl(x - 1, z - 1)) n++; if (occl(x, z - 1)) n++; if (occl(x - 1, z)) n++; if (occl(x, z)) n++;
      return 1 - Math.min(3, n) * 0.16;
    };
    for (let z = 0; z < H; z++) for (let x = 0; x < W; x++) {
      const f = this.fl(x, z);
      if (f & (F.WALL | F.VOID)) {
        if (f & F.WALL) this.buildWallFaces(b, x, z);
        continue;
      }
      const zn = this.zone(x, z);
      const fk = (f & F.WATER) ? 'concrete' : zn.floor;
      const s = FLOOR_SCALE[fk] || 2;
      const c = [corner(x, z + 1), corner(x + 1, z + 1), corner(x + 1, z), corner(x, z)];
      b.quad('floor_' + fk, [[x, 0, z + 1], [x + 1, 0, z + 1], [x + 1, 0, z], [x, 0, z]], [0, 1, 0],
        [[x / s, (z + 1) / s], [(x + 1) / s, (z + 1) / s], [(x + 1) / s, z / s], [x / s, z / s]], c);
      if (f & F.WATER) {
        b.quad('water', [[x, 0.035, z + 1], [x + 1, 0.035, z + 1], [x + 1, 0.035, z], [x, 0.035, z]], [0, 1, 0],
          [[x / 2, (z + 1) / 2], [(x + 1) / 2, (z + 1) / 2], [(x + 1) / 2, z / 2], [x / 2, z / 2]]);
      }
      if (!zn.outdoor) {
        const h = zn.ceil;
        const cc = [c[3] * 0.8, c[2] * 0.8, c[1] * 0.8, c[0] * 0.8];
        b.quad('ceil', [[x, h, z], [x + 1, h, z], [x + 1, h, z + 1], [x, h, z + 1]], [0, -1, 0],
          [[x / 2, z / 2], [(x + 1) / 2, z / 2], [(x + 1) / 2, (z + 1) / 2], [x / 2, (z + 1) / 2]], cc);
        // step between differing ceilings
        for (const [dx, dz] of [[1, 0], [0, 1]]) {
          if (!this.isOpen(x + dx, z + dz)) continue;
          const zn2 = this.zone(x + dx, z + dz);
          if (zn2.outdoor || zn2.ceil === h) continue;
          const lo = Math.min(h, zn2.ceil), hi = Math.max(h, zn2.ceil);
          const nSign = h < zn2.ceil ? 1 : -1; // face looks into the taller side... from lower side's top
          this.wallQuad(b, 'wall_' + zn.wall, x + 0.5 + dx * 0.5, z + 0.5 + dz * 0.5, dx * -nSign, dz * -nSign, lo, hi, zn.wall);
        }
      }
    }
    // props
    const seen = new Uint8Array(W * H);
    for (let z = 0; z < H; z++) for (let x = 0; x < W; x++) {
      const i = this.idx(x, z), c = this.cells[i];
      if (seen[i]) continue;
      if (DOOR_CHARS.includes(c)) { seen[i] = 1; this.makeDoor(b, x, z, c); continue; }
      if (c === 'N') { seen[i] = 1; this.makeNameDoor(b, x, z); continue; }
      if (PROP_FLAGS[c] === undefined) continue;
      const cells = [];
      if (GROUPED.has(c)) {
        const st = [[x, z]]; seen[i] = 1;
        while (st.length) {
          const [cx, cz] = st.pop(); cells.push([cx, cz]);
          for (const [dx, dz] of DIRS4) {
            const nx = cx + dx, nz = cz + dz;
            if (this.ch(nx, nz) === c && !seen[this.idx(nx, nz)]) { seen[this.idx(nx, nz)] = 1; st.push([nx, nz]); }
          }
        }
      } else { seen[i] = 1; cells.push([x, z]); }
      let minx = 1e9, maxx = -1e9, minz = 1e9, maxz = -1e9;
      for (const [cx, cz] of cells) { minx = Math.min(minx, cx); maxx = Math.max(maxx, cx); minz = Math.min(minz, cz); maxz = Math.max(maxz, cz); }
      buildProp(this, b, { ch: c, cells, minx, maxx, minz, maxz, cx: (minx + maxx + 1) / 2, cz: (minz + maxz + 1) / 2 });
    }
    this.buildLabels(b);
    const meshes = b.build(materials, { noShadow: new Set(['ceil', 'water', 'moon', 'window', 'floor_tilePattern', 'floor_wood', 'floor_stoneFloor', 'floor_kitchenFloor', 'floor_concrete']), noReceive: new Set(['moon', 'window']) });
    for (const m of meshes) this.group.add(m);
    this.staticMeshes = meshes;
    for (const m of buildInstanced(this)) this.group.add(m);
  }

  // A wall quad split into 3 strips for cheap ambient occlusion. Centre (fx,fz) on the face, normal (nx,nz).
  wallQuad(b, key, fx, fz, nx, nz, y0, y1, wallType, u0 = -0.5, u1 = 0.5) {
    const rx = nz, rz = -nx;
    const vs = WALL_VSCALE[wallType] || 2;
    const ax = fx + rx * u0, az = fz + rz * u0, bx = fx + rx * u1, bz = fz + rz * u1;
    const ua = (ax * rx + az * rz) / 2, ub = (bx * rx + bz * rz) / 2;
    const hs = [y0, Math.min(y1, y0 + 0.4), Math.max(y0 + 0.4, y1 - 0.4), y1];
    const cs = [y0 < 0.01 ? 0.52 : 0.9, 0.92, 0.92, 0.7];
    for (let s = 0; s < 3; s++) {
      const ya = hs[s], yb = hs[s + 1];
      if (yb - ya < 0.001) continue;
      b.quad(key, [[ax, ya, az], [bx, ya, bz], [bx, yb, bz], [ax, yb, az]], [nx, 0, nz],
        [[ua, ya / vs], [ub, ya / vs], [ub, yb / vs], [ua, yb / vs]], [cs[s], cs[s], cs[s + 1], cs[s + 1]]);
    }
  }

  buildWallFaces(b, x, z) {
    const isWin = (this.fl(x, z) & F.WINDOW) !== 0;
    for (const [dx, dz] of DIRS4) {
      const nx = x + dx, nz = z + dz;
      if (!this.isOpen(nx, nz) || this.ch(nx, nz) === 'N') continue;
      const zn = this.zone(nx, nz);
      const h = zn.outdoor ? (zn.wallH || 7) : zn.ceil;
      const key = 'wall_' + zn.wall;
      const fx = x + 0.5 + dx * 0.5, fz = z + 0.5 + dz * 0.5;
      const nfl = this.fl(nx, nz);
      if (isWin && !(nfl & F.DOOR)) this.buildWindow(b, key, fx, fz, dx, dz, h, zn, nx, nz);
      else this.wallQuad(b, key, fx, fz, dx, dz, 0, h, zn.wall);
    }
  }

  buildWindow(b, key, fx, fz, nx, nz, h, zn, cellX, cellZ) {
    const y0 = 0.95, y1 = Math.min(h - 0.35, 2.75), w0 = -0.36, w1 = 0.36, depth = 0.2;
    const rx = nz, rz = -nx;
    this.wallQuad(b, key, fx, fz, nx, nz, 0, y0, zn.wall);
    this.wallQuad(b, key, fx, fz, nx, nz, y1, h, zn.wall);
    this.wallQuad(b, key, fx, fz, nx, nz, y0, y1, zn.wall, -0.5, w0);
    this.wallQuad(b, key, fx, fz, nx, nz, y0, y1, zn.wall, w1, 0.5);
    const gx = fx - nx * depth, gz = fz - nz * depth;
    // glass
    const P = (u, y, d = depth) => [fx - nx * d + rx * u, y, fz - nz * d + rz * u];
    b.quad('window', [P(w0, y0), P(w1, y0), P(w1, y1), P(w0, y1)], [nx, 0, nz], [[0, 0], [1, 0], [1, 1], [0, 1]]);
    // reveals
    const rc = 0.75;
    b.quad(key, [P(w0, y0, 0), P(w1, y0, 0), P(w1, y0, depth), P(w0, y0, depth)], [0, 1, 0], [[0, 0], [0.4, 0], [0.4, 0.1], [0, 0.1]], [rc, rc, rc, rc]);
    b.quad(key, [P(w0, y1, depth), P(w1, y1, depth), P(w1, y1, 0), P(w0, y1, 0)], [0, -1, 0], [[0, 0], [0.4, 0], [0.4, 0.1], [0, 0.1]], [0.6, 0.6, 0.6, 0.6]);
    b.quad(key, [P(w0, y0, depth), P(w0, y0, 0), P(w0, y1, 0), P(w0, y1, depth)], [rx, 0, rz], [[0, 0], [0.1, 0], [0.1, 0.9], [0, 0.9]], [rc, rc, rc, rc]);
    b.quad(key, [P(w1, y0, 0), P(w1, y0, depth), P(w1, y1, depth), P(w1, y1, 0)], [-rx, 0, -rz], [[0, 0], [0.1, 0], [0.1, 0.9], [0, 0.9]], [rc, rc, rc, rc]);
    // sill
    b.box('furn', fx + nx * 0.03, y0 - 0.03, fz + nz * 0.03, Math.abs(rx) * 0.86 + Math.abs(nx) * 0.1, 0.05, Math.abs(rz) * 0.86 + Math.abs(nz) * 0.1, { color: 0.7 });
    // moonlight patch on the floor
    if (!zn.outdoor) {
      const L = 2.6, yy = 0.012;
      const Q = (u, d) => [fx + nx * d + rx * u, yy, fz + nz * d + rz * u];
      if (this.isOpen(cellX, cellZ)) {
        b.quad('moon', [Q(-0.55, L), Q(0.55, L), Q(0.4, 0.02), Q(-0.4, 0.02)], [0, 1, 0], [[0, 0], [1, 0], [1, 1], [0, 1]]);
        // make winding face up regardless of direction
      }
    }
    this.windows.push({ x: gx, z: gz, nx, nz, y: (y0 + y1) / 2 });
  }

  // ---------- doors ----------
  makeDoor(b, x, z, c) {
    const axis = this.isWallish(x - 1, z) && this.isWallish(x + 1, z) ? 'x' : 'z';
    const zn = this.zone(x, z);
    const h = zn.outdoor ? 3.2 : zn.ceil;
    const style = (this.def.doorStyle && this.def.doorStyle[c]) || (c === 'Z' ? 'metal' : 'wood');
    // lintel above the door
    if (style !== 'gate') {
      const key = 'wall_' + zn.wall;
      if (axis === 'x') { this.wallQuad(b, key, x + 0.5, z + 1, 0, 1, 2.25, h, zn.wall); this.wallQuad(b, key, x + 0.5, z, 0, -1, 2.25, h, zn.wall); b.quad(key, [[x, 2.25, z], [x + 1, 2.25, z], [x + 1, 2.25, z + 1], [x, 2.25, z + 1]], [0, -1, 0], [[0, 0], [0.5, 0], [0.5, 0.5], [0, 0.5]], [0.6, 0.6, 0.6, 0.6]); }
      else { this.wallQuad(b, key, x + 1, z + 0.5, 1, 0, 2.25, h, zn.wall); this.wallQuad(b, key, x, z + 0.5, -1, 0, 2.25, h, zn.wall); b.quad(key, [[x, 2.25, z], [x + 1, 2.25, z], [x + 1, 2.25, z + 1], [x, 2.25, z + 1]], [0, -1, 0], [[0, 0], [0.5, 0], [0.5, 0.5], [0, 0.5]], [0.6, 0.6, 0.6, 0.6]); }
    }
    // which side does it swing into? the side with more open space
    const space = (sx, sz) => { let n = 0; for (let i = -1; i <= 1; i++) for (let j = 1; j <= 3; j++) { const xx = axis === 'x' ? x + i : x + sx * j, zz = axis === 'x' ? z + sz * j : z + i; if (this.isOpen(xx, zz)) n++; } return n; };
    let s;
    if (axis === 'x') s = space(0, 1) >= space(0, -1) ? 1 : -1; else s = space(1, 0) >= space(-1, 0) ? 1 : -1;
    const pivot = new THREE.Group();
    let closedYaw, openYaw;
    if (axis === 'x') { pivot.position.set(x + 0.03, 0, z + 0.5); closedYaw = 0; openYaw = s > 0 ? -Math.PI / 2 * 0.94 : Math.PI / 2 * 0.94; }
    else { pivot.position.set(x + 0.5, 0, z + 0.03); closedYaw = -Math.PI / 2; openYaw = s > 0 ? 0.06 : -Math.PI + 0.06; }
    const leaf = buildGroupMesh((bb) => {
      if (style === 'gate') {
        for (let i = 0; i < 9; i++) bb.box('iron', 0.06 + i * 0.11, 1.15, 0, 0.025, 2.3, 0.025);
        bb.box('iron', 0.47, 0.1, 0, 0.94, 0.05, 0.04); bb.box('iron', 0.47, 2.2, 0, 0.94, 0.05, 0.04); bb.box('iron', 0.47, 1.2, 0, 0.94, 0.04, 0.04);
        bb.box('iron', 0.85, 1.15, 0.04, 0.12, 0.18, 0.05, { color: 0.6 });
        return;
      }
      const key = style === 'metal' ? 'metal' : 'door';
      if (style === 'metal') bb.box(key, 0.48, 1.08, 0, 0.94, 2.16, 0.09, { color: 0.85 });
      else {
        bb.quad(key, [[0.02, 0.01, 0.025], [0.96, 0.01, 0.025], [0.96, 2.18, 0.025], [0.02, 2.18, 0.025]], [0, 0, 1], [[0, 0], [1, 0], [1, 1], [0, 1]]);
        bb.quad(key, [[0.96, 0.01, -0.025], [0.02, 0.01, -0.025], [0.02, 2.18, -0.025], [0.96, 2.18, -0.025]], [0, 0, -1], [[0, 0], [1, 0], [1, 1], [0, 1]]);
        bb.box('furn', 0.49, 1.095, 0, 0.94, 2.17, 0.05, { skip: { pz: 1, nz: 1 }, color: 0.6 });
      }
      bb.box('metal', 0.86, 1.0, 0.06, 0.1, 0.025, 0.025, { color: 0.5 });
      bb.box('metal', 0.86, 1.0, -0.06, 0.1, 0.025, 0.025, { color: 0.5 });
      bb.box('metal', 0.86, 1.0, 0, 0.025, 0.025, 0.14, { color: 0.5 });
    }, materials);
    leaf.matrixAutoUpdate = true;
    leaf.castShadow = true; leaf.receiveShadow = true;
    pivot.add(leaf);
    const open = c === 'd';
    pivot.rotation.y = open ? openYaw : closedYaw;
    this.group.add(pivot);
    const locked = c === 'L' || c === 'E';
    const door = {
      x, z, i: this.idx(x, z), ch: c, axis, side: s, style, pivot, leaf, closedYaw, openYaw,
      open, t: open ? 1 : 0, target: open ? 1 : 0, speed: 1.6, locked, lockMsg: c === 'E' ? 'Locked.' : 'Locked.',
      label: null, onTryLocked: null, onOpen: null, heavy: c === 'Z',
    };
    this.doors.push(door);
    this.doorAt.set(door.i, door);
    this.updateDoorFlags(door);
    this.interactables.push({
      id: 'door' + x + '_' + z, kind: 'door', door,
      pos: new THREE.Vector3(x + 0.5, 1.1, z + 0.5), radius: 0.75,
      label: () => (door.locked ? (door.lockedLabel || 'Locked') : door.target > 0.5 ? 'Close' : 'Open'),
      use: (g) => this.useDoor(door, g),
    });
  }

  makeNameDoor(b, x, z) {
    // decorative locked door; faces the open side
    const axis = this.isWallish(x - 1, z) && this.isWallish(x + 1, z) ? 'x' : 'z';
    const zn = this.zone(x, z);
    let nx = 0, nz = 0;
    for (const [dx, dz] of DIRS4) if (this.isOpen(x + dx, z + dz) && this.ch(x + dx, z + dz) !== 'N') { nx = dx; nz = dz; }
    const fx = x + 0.5 + nx * 0.5, fz = z + 0.5 + nz * 0.5, rx = nz, rz = -nx;
    const d = 0.12;
    const P = (u, y) => [fx - nx * d + rx * u, y, fz - nz * d + rz * u];
    b.quad('door', [P(-0.47, 0), P(0.47, 0), P(0.47, 2.2), P(-0.47, 2.2)], [nx, 0, nz], [[0, 0], [1, 0], [1, 1], [0, 1]]);
    this.wallQuad(b, 'wall_' + zn.wall, fx, fz, nx, nz, 2.2, zn.ceil, zn.wall);
    // reveals
    const Q = (u, y, dd) => [fx - nx * dd + rx * u, y, fz - nz * dd + rz * u];
    const key = 'wall_' + zn.wall;
    b.quad(key, [Q(-0.5, 0, d), Q(-0.5, 0, 0), Q(-0.5, 2.2, 0), Q(-0.5, 2.2, d)], [rx, 0, rz], [[0, 0], [0.1, 0], [0.1, 1], [0, 1]], [0.6, 0.6, 0.6, 0.6]);
    b.quad(key, [Q(0.5, 0, 0), Q(0.5, 0, d), Q(0.5, 2.2, d), Q(0.5, 2.2, 0)], [-rx, 0, -rz], [[0, 0], [0.1, 0], [0.1, 1], [0, 1]], [0.6, 0.6, 0.6, 0.6]);
    b.quad(key, [Q(-0.5, 2.2, d), Q(0.5, 2.2, d), Q(0.5, 2.2, 0), Q(-0.5, 2.2, 0)], [0, -1, 0], [[0, 0], [0.5, 0], [0.5, 0.1], [0, 0.1]], [0.5, 0.5, 0.5, 0.5]);
    const hp = P(0.36, 1.0);
    b.box('metal', hp[0] + nx * 0.04, 1.0, hp[2] + nz * 0.04, 0.06 + Math.abs(nx) * 0.04, 0.03, 0.06 + Math.abs(nz) * 0.04, { color: 0.5 });
    (this.nameDoors = this.nameDoors || []).push({ x, z, nx, nz, fx: fx - nx * d, fz: fz - nz * d, rx, rz });
    this.interactables.push({
      id: 'ndoor' + x + '_' + z, kind: 'namedoor',
      pos: new THREE.Vector3(fx, 1.1, fz), radius: 0.7,
      label: () => 'Try the door',
      use: (g) => { g.audio && g.audio.play('rattle', { pos: [fx, 1, fz], vol: 0.5 }); g.noise(fx, fz, 4, 'door'); g.ui.say('Locked. Your name is on the door.'); },
    });
  }

  // Labels: door plates and notices share one atlas so they cost a single draw call.
  addLabel(spec) { (this.labelSpecs = this.labelSpecs || []).push(spec); }
  buildLabels(b) {
    const specs = this.labelSpecs || [];
    // Name doors get a plate with the player's name.
    for (const nd of this.nameDoors || []) specs.push({ kind: 'plate', text: this.game.playerName(), fx: nd.fx + nd.nx * 0.005, fz: nd.fz + nd.nz * 0.005, nx: nd.nx, nz: nd.nz, y: 1.62, w: 0.3, h: 0.1 });
    if (!specs.length) return;
    const uniq = [...new Set(specs.map((s) => s.kind + '|' + s.text))];
    const atlas = labelAtlas(uniq, 256, 96, (g, lab, w, h) => {
      const [kind, text] = lab.split('|');
      if (kind === 'plate') {
        g.fillStyle = '#b89a5a'; g.fillRect(0, 0, w, h);
        g.strokeStyle = '#5a4520'; g.lineWidth = 6; g.strokeRect(4, 4, w - 8, h - 8);
        g.fillStyle = '#2a1e0c'; g.font = 'bold 40px Georgia, serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
        g.fillText(text, w / 2, h / 2 + 2, w - 24);
      } else {
        g.fillStyle = '#cdc4aa'; g.fillRect(0, 0, w, h);
        g.fillStyle = '#2a2620'; g.font = 'bold 15px sans-serif'; g.textAlign = 'center';
        g.fillText(text, w / 2, 20, w - 20);
        g.fillStyle = 'rgba(40,36,30,0.55)';
        for (let i = 0; i < 5; i++) g.fillRect(24, 34 + i * 11, (w - 48) * (0.6 + ((i * 37) % 10) / 25), 3);
      }
    });
    const key = '__labels';
    this.labelMaterial = new THREE.MeshLambertMaterial({ map: atlas.texture, vertexColors: true });
    const lb = new Buckets(false);
    for (const s of specs) {
      const ui = uniq.indexOf(s.kind + '|' + s.text);
      const [u0, v0, u1, v1] = atlas.uv(ui);
      const rx = s.nz, rz = -s.nx, hw = s.w / 2, hh = s.h / 2;
      const P = (u, y) => [s.fx + rx * u, y, s.fz + rz * u];
      lb.quad(key, [P(-hw, s.y - hh), P(hw, s.y - hh), P(hw, s.y + hh), P(-hw, s.y + hh)], [s.nx, 0, s.nz], [[u0, v0], [u1, v0], [u1, v1], [u0, v1]]);
    }
    for (const m of lb.build({ [key]: this.labelMaterial })) { m.castShadow = false; this.group.add(m); }
  }

  updateDoorFlags(door) {
    const i = door.i;
    let f = this.flags[i] & ~(F.SOLID | F.OPAQUE | F.WALK);
    if (door.t < 0.55) f |= F.SOLID;
    if (door.t < 0.55 && door.style !== 'gate') f |= F.OPAQUE;
    if (!door.locked) f |= F.WALK;
    this.flags[i] = f;
  }

  setDoor(door, open, opts = {}) {
    if (door.locked && open && !opts.force) return false;
    if (!open && this.game && this.game.isBlockingDoor && this.game.isBlockingDoor(door)) return false;
    if ((door.target > 0.5) === open) return true;
    door.target = open ? 1 : 0;
    door.speed = opts.speed || (door.heavy ? 0.9 : 1.6);
    const g = this.game;
    if (g && g.audio && !opts.silent) {
      const p = [door.x + 0.5, 1.1, door.z + 0.5];
      if (door.style === 'gate') g.audio.play('gate', { pos: p, vol: 0.9 });
      else if (open) g.audio.play(door.heavy ? 'heavyDoor' : 'doorOpen', { pos: p, vol: opts.slam ? 1 : 0.7, rate: opts.slam ? 1.4 : 1 });
      else g.audio.play(door.heavy ? 'heavyDoor' : 'doorClose', { pos: p, vol: opts.slam ? 1.2 : 0.8, rate: opts.slam ? 1.2 : 1 });
    }
    if (g && opts.by === 'player') g.noise(door.x + 0.5, door.z + 0.5, opts.slam ? 12 : (door.heavy ? 9 : 5), 'door');
    if (open && door.onOpen) door.onOpen(door, opts);
    return true;
  }

  useDoor(door, g) {
    if (door.locked) {
      if (door.onTryLocked && door.onTryLocked(door, g)) return;
      g.audio && g.audio.play('rattle', { pos: [door.x + 0.5, 1, door.z + 0.5], vol: 0.6 });
      g.noise(door.x + 0.5, door.z + 0.5, 4, 'door');
      g.ui.say(door.lockMsg);
      return;
    }
    const wantOpen = door.target < 0.5;
    if (!this.setDoor(door, wantOpen, { by: 'player' })) g.ui.say('Something is in the way.');
  }

  unlockDoor(door) { door.locked = false; this.updateDoorFlags(door); }
  doorNear(x, z) { return this.doorAt.get(this.idx(Math.floor(x), Math.floor(z))); }

  // ---------- update ----------
  update(dt) {
    for (const d of this.doors) {
      if (d.t !== d.target) {
        const s = d.speed * dt;
        d.t = d.target > d.t ? Math.min(d.target, d.t + s) : Math.max(d.target, d.t - s);
        const k = d.t * d.t * (3 - 2 * d.t);
        d.pivot.rotation.y = d.closedYaw + (d.openYaw - d.closedYaw) * k;
        this.updateDoorFlags(d);
      }
    }
    for (const u of this.updaters) u(dt);
  }

  // ---------- collision ----------
  boxes(x, z, out) {
    const f = this.fl(x, z);
    if (!(f & F.SOLID)) return out;
    const c = this.ch(x, z);
    if (f & F.DOOR) {
      const d = this.doorAt.get(this.idx(x, z));
      if (d) {
        if (d.axis === 'x') out.push(x, z + 0.42, x + 1, z + 0.58); else out.push(x + 0.42, z, x + 0.58, z + 1);
        return out;
      }
    }
    const box = this.propBox && this.propBox.get(this.idx(x, z));
    if (box) { out.push(box[0], box[1], box[2], box[3]); return out; }
    if (c === 'H') { out.push(x + 0.25, z + 0.25, x + 0.75, z + 0.75); return out; }
    if (c === 'p') { out.push(x + 0.18, z + 0.18, x + 0.82, z + 0.82); return out; }
    out.push(x, z, x + 1, z + 1);
    return out;
  }

  // Push a circle out of solid cells. Returns list of hit cell indices (for pots).
  collide(pos, r, hits) {
    const bx = [];
    for (let iter = 0; iter < 3; iter++) {
      let moved = false;
      const x0 = Math.floor(pos.x - r - 0.01), x1 = Math.floor(pos.x + r + 0.01);
      const z0 = Math.floor(pos.z - r - 0.01), z1 = Math.floor(pos.z + r + 0.01);
      for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) {
        bx.length = 0;
        this.boxes(x, z, bx);
        for (let k = 0; k < bx.length; k += 4) {
          const cx = Math.max(bx[k], Math.min(pos.x, bx[k + 2]));
          const cz = Math.max(bx[k + 1], Math.min(pos.z, bx[k + 3]));
          let dx = pos.x - cx, dz = pos.z - cz;
          const d2 = dx * dx + dz * dz;
          if (d2 < r * r) {
            if (hits) hits.push(this.idx(x, z));
            if (d2 < 1e-8) {
              // centre inside box: push out along shortest axis
              const l = pos.x - bx[k], rr = bx[k + 2] - pos.x, t = pos.z - bx[k + 1], bt = bx[k + 3] - pos.z;
              const m = Math.min(l, rr, t, bt);
              if (m === l) pos.x = bx[k] - r; else if (m === rr) pos.x = bx[k + 2] + r; else if (m === t) pos.z = bx[k + 1] - r; else pos.z = bx[k + 3] + r;
            } else {
              const d = Math.sqrt(d2), push = r - d;
              pos.x += (dx / d) * push; pos.z += (dz / d) * push;
            }
            moved = true;
          }
        }
      }
      if (!moved) break;
    }
  }
  pointSolid(x, z) {
    const cx = Math.floor(x), cz = Math.floor(z);
    const bx = this.boxes(cx, cz, []);
    for (let k = 0; k < bx.length; k += 4) if (x >= bx[k] && x <= bx[k + 2] && z >= bx[k + 1] && z <= bx[k + 3]) return true;
    return false;
  }

  // ---------- sight ----------
  // Grid DDA. lowNear: if set {x,z,r}, LOW cells within r of that point also block (crouching behind cover).
  los(x0, z0, x1, z1, lowNear) {
    let cx = Math.floor(x0), cz = Math.floor(z0);
    const tx = Math.floor(x1), tz = Math.floor(z1);
    const dx = x1 - x0, dz = z1 - z0;
    const sx = dx > 0 ? 1 : -1, sz = dz > 0 ? 1 : -1;
    const tdx = dx !== 0 ? Math.abs(1 / dx) : 1e9, tdz = dz !== 0 ? Math.abs(1 / dz) : 1e9;
    let tmx = dx !== 0 ? (dx > 0 ? (cx + 1 - x0) : (x0 - cx)) * tdx : 1e9;
    let tmz = dz !== 0 ? (dz > 0 ? (cz + 1 - z0) : (z0 - cz)) * tdz : 1e9;
    let n = 0;
    while ((cx !== tx || cz !== tz) && n++ < 400) {
      if (tmx < tmz) { tmx += tdx; cx += sx; } else { tmz += tdz; cz += sz; }
      if (cx === tx && cz === tz) break;
      const f = this.fl(cx, cz);
      if (f & F.OPAQUE) return false;
      if (lowNear && (f & F.LOW)) {
        const ddx = cx + 0.5 - lowNear.x, ddz = cz + 0.5 - lowNear.z;
        if (ddx * ddx + ddz * ddz < lowNear.r * lowNear.r) return false;
      }
    }
    return true;
  }

  // ---------- pathfinding ----------
  walkable(i, forEnemy = true) {
    const f = this.flags[i];
    if (!(f & F.WALK)) return false;
    if (forEnemy && (f & F.EXIT) && this.def.enemyAvoidExit) return false;
    return true;
  }
  findPath(sx, sz, tx, tz, maxIter = 6000) {
    const W = this.W;
    let s = this.idx(Math.floor(sx), Math.floor(sz));
    let t = this.idx(Math.floor(tx), Math.floor(tz));
    if (!this.walkable(s)) { const n = this.nearestWalkable(sx, sz); if (!n) return null; s = this.idx(n.x, n.z); }
    if (!this.walkable(t)) { const n = this.nearestWalkable(tx, tz); if (!n) return null; t = this.idx(n.x, n.z); }
    if (s === t) return [t];
    const N = this.W * this.H;
    if (!this._g || this._g.length !== N) { this._g = new Float32Array(N); this._from = new Int32Array(N); this._stamp = new Uint32Array(N); this._closed = new Uint32Array(N); this._run = 0; }
    const g = this._g, from = this._from, stamp = this._stamp, closed = this._closed;
    const run = ++this._run;
    const txc = t % W, tzc = (t / W) | 0;
    const hfn = (i) => { const dx = Math.abs((i % W) - txc), dz = Math.abs(((i / W) | 0) - tzc); return dx + dz + (Math.SQRT2 - 2) * Math.min(dx, dz); };
    const heap = new Heap();
    g[s] = 0; stamp[s] = run; from[s] = -1;
    heap.push(s, hfn(s));
    let it = 0;
    while (heap.size && it++ < maxIter) {
      const cur = heap.pop();
      if (closed[cur] === run) continue;
      closed[cur] = run;
      if (cur === t) break;
      const cx = cur % W, cz = (cur / W) | 0;
      for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) {
        if (!dx && !dz) continue;
        const nx = cx + dx, nz = cz + dz;
        if (!this.inb(nx, nz)) continue;
        const ni = nz * W + nx;
        if (!this.walkable(ni) || closed[ni] === run) continue;
        if (dx && dz) { // no corner cutting
          if (!this.walkable(cz * W + nx) || !this.walkable(nz * W + cx)) continue;
          if (this.flags[ni] & F.DOOR) continue;
          if ((this.flags[cur] & F.DOOR)) continue;
        }
        let cost = dx && dz ? Math.SQRT2 : 1;
        if (this.flags[ni] & F.DOOR) cost += 0.6;
        if (this.flags[ni] & F.WATER) cost += 0.2;
        const ng = g[cur] + cost;
        if (stamp[ni] !== run || ng < g[ni]) {
          stamp[ni] = run; g[ni] = ng; from[ni] = cur;
          heap.push(ni, ng + hfn(ni));
        }
      }
    }
    if (closed[t] !== run) return null;
    const path = [];
    for (let c = t; c !== -1; c = from[c]) { path.push(c); if (c === s) break; }
    path.reverse();
    return path;
  }
  nearestWalkable(x, z, maxR = 6) {
    const cx = Math.floor(x), cz = Math.floor(z);
    let best = null, bd = 1e9;
    for (let r = 0; r <= maxR; r++) {
      for (let dz = -r; dz <= r; dz++) for (let dx = -r; dx <= r; dx++) {
        if (Math.max(Math.abs(dx), Math.abs(dz)) !== r) continue;
        const nx = cx + dx, nz = cz + dz;
        if (!this.inb(nx, nz) || !this.walkable(this.idx(nx, nz))) continue;
        const d = Math.hypot(nx + 0.5 - x, nz + 0.5 - z);
        if (d < bd) { bd = d; best = { x: nx, z: nz }; }
      }
      if (best) return best;
    }
    return null;
  }
  // BFS reachability flood (used by checks and the shelf rearranger)
  reachable(sx, sz, passLocked = false) {
    const W = this.W, N = W * this.H;
    const seen = new Uint8Array(N);
    const s = this.idx(Math.floor(sx), Math.floor(sz));
    const q = [s]; seen[s] = 1;
    while (q.length) {
      const c = q.pop();
      const cx = c % W, cz = (c / W) | 0;
      for (const [dx, dz] of DIRS4) {
        const nx = cx + dx, nz = cz + dz;
        if (!this.inb(nx, nz)) continue;
        const ni = this.idx(nx, nz);
        if (seen[ni]) continue;
        const f = this.flags[ni];
        const ok = (f & F.WALK) || (passLocked && (f & F.DOOR));
        if (!ok) continue;
        seen[ni] = 1; q.push(ni);
      }
    }
    return seen;
  }
  randomWalkableNear(x, z, r, rng = Math.random) {
    for (let k = 0; k < 40; k++) {
      const nx = Math.floor(x + (rng() * 2 - 1) * r), nz = Math.floor(z + (rng() * 2 - 1) * r);
      if (this.inb(nx, nz) && this.walkable(this.idx(nx, nz)) && !(this.flags[this.idx(nx, nz)] & F.DOOR)) return { x: nx, z: nz };
    }
    return this.nearestWalkable(x, z);
  }

  addInteractable(it) { this.interactables.push(it); return it; }
  removeInteractable(it) { const i = this.interactables.indexOf(it); if (i >= 0) this.interactables.splice(i, 1); }

  dispose() {
    this.group.traverse((o) => {
      if (o.isMesh || o.isInstancedMesh || o.isPoints || o.isLineSegments) {
        if (o.geometry && !o.geometry.userData.shared) o.geometry.dispose();
      }
    });
    if (this.labelMaterial) { this.labelMaterial.map.dispose(); this.labelMaterial.dispose(); }
    if (this.group.parent) this.group.parent.remove(this.group);
  }
}

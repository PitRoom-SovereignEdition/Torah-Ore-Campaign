// Furniture and fittings. Static parts go into the merged buckets; moving parts
// (closet doors, curtains, sleepers, generator) become small separate meshes.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { buildGroupMesh } from './geo.js';
import { mat, materials } from './materials.js';
import { F } from './flags.js';

const DIRS4 = [[1, 0], [-1, 0], [0, 1], [0, -1]];
const _m = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _e = new THREE.Euler();
const _p = new THREE.Vector3();
const _s = new THREE.Vector3();
const unitBox = new THREE.BoxGeometry(1, 1, 1);
const unitCyl = new THREE.CylinderGeometry(1, 1, 1, 10);

function M(x, y, z, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) {
  _e.set(rx, ry, rz);
  _q.setFromEuler(_e);
  return _m.compose(_p.set(x, y, z), _q, _s.set(sx, sy, sz)).clone();
}
// Local frame helper: origin (ox,oz), yaw ry. Returns world coords of local (x,z).
function frame(ox, oz, ry) {
  const c = Math.cos(ry), s = Math.sin(ry);
  return (x, z) => [ox + x * c + z * s, oz - x * s + z * c];
}
const yawOf = (dx, dz) => Math.atan2(dx, dz); // yaw that maps local +z to direction (dx,dz)

function wallDir(w, x, z) {
  for (const [dx, dz] of DIRS4) if (w.isWallish(x + dx, z + dz)) return [dx, dz];
  return [0, -1];
}
function openDir(w, x, z, prefer) {
  let best = null;
  for (const [dx, dz] of DIRS4) {
    const f = w.fl(x + dx, z + dz);
    if ((f & F.WALK) && !(f & F.DOOR)) { if (!best) best = [dx, dz]; if (prefer && dx === prefer[0] && dz === prefer[1]) return [dx, dz]; }
  }
  return best || [0, 1];
}

export function buildProp(w, b, g) {
  switch (g.ch) {
    case 'B': case 'b': return bed(w, b, g);
    case 'C': return closet(w, b, g);
    case 'T': return table(w, b, g, true);
    case '=': return desk(w, b, g);
    case 'K': return curtain(w, b, g);
    case 'S': return bench(w, b, g);
    case 'H': return shtender(w, b, g);
    case 'A': return aron(w, b, g);
    case 'J': return bimah(w, b, g);
    case 'R': return coatRack(w, b, g);
    case 'Q': return counter(w, b, g);
    case 'p': return pots(w, b, g);
    case 'G': return generator(w, b, g);
    case 'O': case 'o': case 'Y': return shelfCell(w, g);
    default: return null;
  }
}

function registerHide(w, spot) {
  spot.id = spot.type + w.hides.length;
  w.hides.push(spot);
  const labels = { bed: 'Hide under the bed', closet: 'Hide in the closet', curtain: 'Hide behind the curtain', table: 'Hide under the table' };
  w.interactables.push({
    id: spot.id, kind: 'hide', spot,
    pos: new THREE.Vector3(spot.x, spot.type === 'bed' || spot.type === 'table' ? 0.5 : 1.2, spot.z), radius: spot.type === 'bed' ? 0.95 : 0.7,
    label: (gm) => (spot.disabled ? null : labels[spot.type]),
    use: (gm) => gm.player.enterHide(spot),
  });
  return spot;
}

// ---------------------------------------------------------------- bed
function bed(w, b, g) {
  const alongX = g.maxx - g.minx > g.maxz - g.minz;
  const len = alongX ? g.maxx - g.minx + 1 : g.maxz - g.minz + 1;
  // head end against a wall if possible
  let head = -1;
  if (alongX) { if (w.isWallish(g.maxx + 1, g.minz) && !w.isWallish(g.minx - 1, g.minz)) head = 1; }
  else if (w.isWallish(g.minx, g.maxz + 1) && !w.isWallish(g.minx, g.minz - 1)) head = 1;
  const ry = alongX ? Math.PI / 2 : 0;
  const P = frame(g.cx, g.cz, ry);
  const L = len - 0.12, hl = L / 2;
  const put = (key, x, y, z, sx, sy, sz, o = {}) => { const [wx, wz] = P(x, z); b.box(key, wx, y, wz, sx, sy, sz, { rotY: ry, ...o }); };
  for (const sx of [-0.42, 0.42]) for (const sz of [-hl + 0.03, hl - 0.03]) put('iron', sx, 0.24, sz, 0.035, 0.48, 0.035);
  for (const sx of [-0.43, 0.43]) put('iron', sx, 0.43, 0, 0.03, 0.05, L);
  const hz = head * (hl - 0.02), fz = -head * (hl - 0.02);
  put('iron', 0, 0.98, hz, 0.88, 0.035, 0.035); put('iron', 0, 0.72, fz, 0.88, 0.035, 0.035);
  for (let i = 0; i < 5; i++) { put('iron', -0.32 + i * 0.16, 0.72, hz, 0.02, 0.5, 0.02); put('iron', -0.32 + i * 0.16, 0.58, fz, 0.02, 0.26, 0.02); }
  for (const sx of [-0.42, 0.42]) { put('iron', sx, 0.74, hz, 0.035, 0.5, 0.035); put('iron', sx, 0.61, fz, 0.035, 0.26, 0.035); }
  put('mattress', 0, 0.53, 0, 0.84, 0.16, L - 0.06);
  put('linen', 0, 0.65, hz - head * 0.22, 0.6, 0.09, 0.34);
  const sleeper = g.ch === 'b';
  if (!sleeper) {
    put('blanket', 0, 0.635, -head * 0.2, 0.9, 0.05, L - 0.5, { uvs: 1 });
    for (const sx of [-0.455, 0.455]) put('blanket', sx, 0.5, -head * 0.2, 0.02, 0.27, L - 0.5, { color: 0.8 });
  } else {
    for (const sx of [-0.455, 0.455]) put('blanket', sx, 0.5, -head * 0.15, 0.02, 0.27, L - 0.4, { color: 0.8 });
  }
  w.propBox = w.propBox || new Map();
  for (const [cx, cz] of g.cells) w.propBox.set(w.idx(cx, cz), alongX ? [cx, g.minz + 0.06, cx + 1, g.minz + 0.94] : [g.minx + 0.06, cz, g.minx + 0.94, cz + 1]);
  // side cells for entering / checking
  const fronts = [];
  for (const [cx, cz] of g.cells) for (const [dx, dz] of alongX ? [[0, 1], [0, -1]] : [[1, 0], [-1, 0]]) {
    const f = w.fl(cx + dx, cz + dz);
    if ((f & F.WALK) && !(f & F.DOOR)) fronts.push({ x: cx + dx, z: cz + dz });
  }
  const spot = registerHide(w, { type: 'bed', cells: g.cells, x: g.cx, z: g.cz, fronts, alongX, head, sleeperBed: sleeper });
  if (sleeper) {
    const s = makeSleeper(w, g, ry, head, L);
    s.spot = spot;
    spot.sleeper = s;
  }
  return spot;
}

function makeSleeper(w, g, ry, head, L) {
  const grp = new THREE.Group();
  grp.position.set(g.cx, 0, g.cz);
  grp.rotation.y = ry;
  const lump = new THREE.Mesh(new THREE.SphereGeometry(1, 12, 8), mat('blanket'));
  lump.geometry.setAttribute('color', new THREE.Float32BufferAttribute(new Array(lump.geometry.attributes.position.count * 3).fill(1), 3));
  lump.scale.set(0.42, 0.16, L * 0.42);
  lump.position.set(0, 0.62, -head * 0.12);
  const headM = new THREE.Mesh(new THREE.SphereGeometry(0.1, 10, 8), mat('hair'));
  headM.geometry.setAttribute('color', new THREE.Float32BufferAttribute(new Array(headM.geometry.attributes.position.count * 3).fill(1), 3));
  headM.position.set(0.04, 0.74, head * (L / 2 - 0.26));
  lump.castShadow = headM.castShadow = true;
  lump.receiveShadow = headM.receiveShadow = true;
  grp.add(lump, headM);
  w.group.add(grp);
  grp.updateMatrixWorld(true);
  const s = { group: grp, lump, head: headM, x: g.cx, z: g.cz, headPos: new THREE.Vector3(), disturb: 0, state: 'sleep', phase: Math.random() * 6, fake: false, baseLen: L * 0.42, headSign: head, L };
  headM.getWorldPosition(s.headPos);
  (w.sleepers = w.sleepers || []).push(s);
  return s;
}

// ---------------------------------------------------------------- closet
function closet(w, b, g) {
  const [x, z] = g.cells[0];
  const back = wallDir(w, x, z);
  const front = openDir(w, x, z, [-back[0], -back[1]]);
  const ry = yawOf(front[0], front[1]);
  const cx = x + 0.5 - front[0] * 0.17, cz = z + 0.5 - front[1] * 0.17;
  const P = frame(cx, cz, ry);
  const put = (key, lx, y, lz, sx, sy, sz, o = {}) => { const [wx, wz] = P(lx, lz); b.box(key, wx, y, wz, sx, sy, sz, { rotY: ry, ...o }); };
  put('furn', 0, 1.03, -0.3, 0.94, 2.06, 0.03);
  put('furn', -0.46, 1.03, 0, 0.03, 2.06, 0.62);
  put('furn', 0.46, 1.03, 0, 0.03, 2.06, 0.62);
  put('furn', 0, 2.07, 0, 0.98, 0.05, 0.66);
  put('furn', 0, 0.04, 0, 0.94, 0.08, 0.62, { color: 0.6 });
  put('iron', 0, 1.85, -0.05, 0.86, 0.02, 0.02);
  // door (hinged on its left edge)
  const pivot = new THREE.Group();
  const [hx, hz] = P(-0.45, 0.31);
  pivot.position.set(hx, 0, hz);
  pivot.rotation.y = ry;
  const leaf = buildGroupMesh((bb) => {
    bb.box('furn', 0.03, 1.03, 0, 0.06, 1.98, 0.03);
    bb.box('furn', 0.87, 1.03, 0, 0.06, 1.98, 0.03);
    bb.box('furn', 0.45, 0.08, 0, 0.9, 0.12, 0.03);
    bb.box('furn', 0.45, 1.98, 0, 0.9, 0.1, 0.03);
    bb.box('furn', 0.45, 1.0, 0, 0.9, 0.06, 0.03);
    for (let i = 0; i < 9; i++) {
      bb.box('furn', 0.45, 1.12 + i * 0.09, 0, 0.78, 0.035, 0.03, { color: 0.85 });
      bb.box('furn', 0.45, 0.2 + i * 0.087, 0, 0.78, 0.035, 0.03, { color: 0.85 });
    }
    bb.box('metal', 0.8, 1.05, 0.03, 0.03, 0.1, 0.03, { color: 0.5 });
  }, materials);
  leaf.matrixAutoUpdate = true;
  leaf.castShadow = true;
  pivot.add(leaf);
  w.group.add(pivot);
  w.propBox = w.propBox || new Map();
  w.propBox.set(w.idx(x, z), [x + 0.03, z + 0.03, x + 0.97, z + 0.97]);
  const spot = registerHide(w, {
    type: 'closet', cells: g.cells, x: cx, z: cz, fronts: [{ x: x + front[0], z: z + front[1] }], front, ry,
    door: pivot, doorBase: ry, doorT: 0,
  });
  spot.setDoor = (t) => { spot.doorT = t; pivot.rotation.y = ry + t * 1.7; };
  return spot;
}

// ---------------------------------------------------------------- curtain
function curtain(w, b, g) {
  const [x, z] = g.cells[0];
  let win = null;
  for (const [dx, dz] of DIRS4) if (w.fl(x + dx, z + dz) & F.WINDOW) win = [dx, dz];
  if (!win) win = wallDir(w, x, z);
  const front = [-win[0], -win[1]];
  const ry = yawOf(front[0], front[1]);
  const zn = w.zone(x, z);
  const h = Math.min(zn.ceil - 0.15, 3.0);
  const cx = x + 0.5 + front[0] * 0.32, cz = z + 0.5 + front[1] * 0.32;
  const grp = new THREE.Group();
  grp.position.set(cx, 0, cz);
  grp.rotation.y = ry;
  const panels = [];
  for (const side of [-1, 1]) {
    const geo = new THREE.PlaneGeometry(0.52, h, 10, 1);
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) pos.setZ(i, Math.sin(pos.getX(i) * 36) * 0.035);
    geo.computeVertexNormals();
    geo.setAttribute('color', new THREE.Float32BufferAttribute(new Array(pos.count * 3).fill(1), 3));
    const m = new THREE.Mesh(geo, mat('curtain'));
    m.position.set(side * 0.255, h / 2, 0);
    m.castShadow = true; m.receiveShadow = true;
    grp.add(m);
    panels.push(m);
  }
  const rod = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.03, 0.03), mat('iron'));
  rod.geometry.setAttribute('color', new THREE.Float32BufferAttribute(new Array(rod.geometry.attributes.position.count * 3).fill(1), 3));
  rod.position.set(0, h + 0.02, 0);
  grp.add(rod);
  w.group.add(grp);
  const spot = registerHide(w, { type: 'curtain', cells: g.cells, x: x + 0.5, z: z + 0.5, fronts: [{ x: x + front[0], z: z + front[1] }], front, ry, panels });
  spot.setOpen = (t) => { panels[0].position.x = -0.255 - t * 0.25; panels[1].position.x = 0.255 + t * 0.25; panels[0].scale.x = panels[1].scale.x = 1 - t * 0.55; };
  spot.bulge = (k) => { for (const p of panels) p.position.z = k * 0.06; };
  return spot;
}

// ---------------------------------------------------------------- tables & desks
function table(w, b, g, hide) {
  const x0 = g.minx + 0.04, x1 = g.maxx + 0.96, z0 = g.minz + 0.04, z1 = g.maxz + 0.96;
  const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
  b.box('furn', cx, 0.75, cz, x1 - x0, 0.05, z1 - z0, { uvs: 1 });
  for (const [lx, lz] of [[x0 + 0.05, z0 + 0.05], [x1 - 0.05, z0 + 0.05], [x0 + 0.05, z1 - 0.05], [x1 - 0.05, z1 - 0.05]]) b.box('furn', lx, 0.37, lz, 0.06, 0.74, 0.06, { color: 0.7 });
  // a few closed seforim resting on the table (scenery only)
  const r = w.rng;
  const nBooks = Math.floor(r() * 3);
  for (let i = 0; i < nBooks; i++) {
    const bx = x0 + 0.2 + r() * (x1 - x0 - 0.4), bz = z0 + 0.2 + r() * (z1 - z0 - 0.4);
    b.box('dark', bx, 0.79, bz, 0.22, 0.04, 0.3, { rotY: r() * 3, color: [0.6 + r() * 0.5, 0.2, 0.15] });
  }
  w.propBox = w.propBox || new Map();
  for (const [x, z] of g.cells) w.propBox.set(w.idx(x, z), [Math.max(x, x0), Math.max(z, z0), Math.min(x + 1, x1), Math.min(z + 1, z1)]);
  if (!hide) return null;
  const fronts = [];
  for (const [x, z] of g.cells) for (const [dx, dz] of DIRS4) {
    const f = w.fl(x + dx, z + dz);
    if ((f & F.WALK) && !(f & F.DOOR)) fronts.push({ x: x + dx, z: z + dz });
  }
  return registerHide(w, { type: 'table', cells: g.cells, x: cx, z: cz, fronts });
}
function desk(w, b, g) {
  const x0 = g.minx + 0.03, x1 = g.maxx + 0.97, z0 = g.minz + 0.08, z1 = g.maxz + 0.92;
  const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
  b.box('furn', cx, 0.77, cz, x1 - x0, 0.05, z1 - z0);
  b.box('furn', x0 + 0.25, 0.38, cz, 0.45, 0.74, z1 - z0 - 0.06, { color: 0.8 });
  b.box('furn', x1 - 0.25, 0.38, cz, 0.45, 0.74, z1 - z0 - 0.06, { color: 0.8 });
  w.propBox = w.propBox || new Map();
  for (const [x, z] of g.cells) w.propBox.set(w.idx(x, z), [x, z0, x + 1, z1]);
}

// ---------------------------------------------------------------- beis medrash furniture
function bench(w, b, g) {
  const alongX = g.maxx - g.minx >= g.maxz - g.minz;
  const x0 = g.minx + 0.05, x1 = g.maxx + 0.95, z0 = g.minz + 0.05, z1 = g.maxz + 0.95;
  const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
  if (alongX) {
    b.box('furn', cx, 0.45, cz, x1 - x0, 0.05, 0.36);
    for (const lx of [x0 + 0.08, x1 - 0.08]) b.box('furn', lx, 0.22, cz, 0.05, 0.44, 0.3, { color: 0.7 });
  } else {
    b.box('furn', cx, 0.45, cz, 0.36, 0.05, z1 - z0);
    for (const lz of [z0 + 0.08, z1 - 0.08]) b.box('furn', cx, 0.22, lz, 0.3, 0.44, 0.05, { color: 0.7 });
  }
  w.propBox = w.propBox || new Map();
  for (const [x, z] of g.cells) w.propBox.set(w.idx(x, z), alongX ? [x, cz - 0.2, x + 1, cz + 0.2] : [cx - 0.2, z, cx + 0.2, z + 1]);
}
function shtender(w, b, g) {
  const [x, z] = g.cells[0];
  const r = w.rng;
  const ry = Math.floor(r() * 4) * Math.PI / 2 + (r() - 0.5) * 0.3;
  const cx = x + 0.5, cz = z + 0.5;
  const P = frame(cx, cz, ry);
  b.box('furn', cx, 0.03, cz, 0.42, 0.06, 0.36, { rotY: ry });
  b.box('furn', cx, 0.52, cz, 0.08, 0.98, 0.08, { rotY: ry, color: 0.8 });
  b.geom('furn', unitBox, M(cx, 1.07, cz, 0, ry, 0).multiply(M(0, 0, 0, -0.38, 0, 0, 0.52, 0.04, 0.4)));
  b.geom('furn', unitBox, M(cx, 1.07, cz, 0, ry, 0).multiply(M(0, 0.0, 0.2, 0, 0, 0, 0.52, 0.1, 0.04)), 0.8);
  // a closed sefer resting on it
  b.geom('dark', unitBox, M(cx, 1.11, cz, 0, ry, 0).multiply(M(0, 0, 0, -0.38, 0, 0, 0.24, 0.04, 0.3)), [0.9, 0.25, 0.2]);
}
function aron(w, b, g) {
  const back = wallDir(w, g.minx, g.minz);
  const x0 = g.minx + 0.05, x1 = g.maxx + 0.95, z0 = g.minz + 0.05, z1 = g.maxz + 0.95;
  const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
  const alongX = back[1] !== 0;
  const W = alongX ? x1 - x0 : z1 - z0;
  b.box('furn', cx, 1.6, cz, alongX ? W : 0.8, 3.2, alongX ? 0.8 : W);
  b.box('furn', cx, 3.3, cz, alongX ? W + 0.2 : 0.95, 0.2, alongX ? 0.95 : W + 0.2, { color: 0.8 });
  const fx = cx - back[0] * 0.42, fz = cz - back[1] * 0.42;
  b.box('paroches', fx, 1.55, fz, alongX ? W * 0.8 : 0.03, 2.6, alongX ? 0.03 : W * 0.8);
  b.box('paroches', fx - back[0] * 0.01, 2.75, fz - back[1] * 0.01, alongX ? W * 0.82 : 0.03, 0.22, alongX ? 0.03 : W * 0.82, { color: [1.6, 1.3, 0.6] });
  // steps
  b.box('furn', cx - back[0] * 0.7, 0.08, cz - back[1] * 0.7, alongX ? W : 0.5, 0.16, alongX ? 0.5 : W, { color: 0.7 });
}
function bimah(w, b, g) {
  const x0 = g.minx + 0.05, x1 = g.maxx + 0.95, z0 = g.minz + 0.05, z1 = g.maxz + 0.95;
  const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
  b.box('furn', cx, 0.17, cz, x1 - x0, 0.34, z1 - z0);
  const posts = [];
  for (let x = x0; x <= x1 + 0.01; x += 0.5) { posts.push([x, z0]); posts.push([x, z1]); }
  for (let z = z0 + 0.5; z < z1 - 0.01; z += 0.5) { posts.push([x0, z]); posts.push([x1, z]); }
  for (const [px, pz] of posts) b.box('furn', px, 0.75, pz, 0.05, 0.82, 0.05, { color: 0.8 });
  b.box('furn', cx, 1.17, z0, x1 - x0, 0.06, 0.08); b.box('furn', cx, 1.17, z1, x1 - x0, 0.06, 0.08);
  b.box('furn', x0, 1.17, cz, 0.08, 0.06, z1 - z0); b.box('furn', x1, 1.17, cz, 0.08, 0.06, z1 - z0);
  b.geom('furn', unitBox, M(cx, 1.15, cz, -0.25, 0, 0, 1.3, 0.06, 0.8));
  b.box('furn', cx, 0.75, cz, 1.2, 0.8, 0.6, { color: 0.75 });
}
function coatRack(w, b, g) {
  const [x, z] = g.cells[0];
  const back = wallDir(w, x, z);
  const front = [-back[0], -back[1]];
  const ry = yawOf(front[0], front[1]);
  const cx = x + 0.5 - front[0] * 0.33, cz = z + 0.5 - front[1] * 0.33;
  b.box('furn', cx, 1.9, cz, Math.abs(front[1]) * 1 + Math.abs(front[0]) * 0.06, 0.06, Math.abs(front[0]) * 1 + Math.abs(front[1]) * 0.06, { color: 0.75 });
  b.box('furn', cx, 2.12, cz - 0 , Math.abs(front[1]) * 1 + Math.abs(front[0]) * 0.3, 0.03, Math.abs(front[0]) * 1 + Math.abs(front[1]) * 0.3, { color: 0.7 });
  const r = w.rng;
  const coats = [];
  for (const off of [-0.25, 0.25]) {
    if (r() < 0.12) continue;
    const ox = cx + front[1] * off + front[0] * 0.12, oz = cz - front[0] * off + front[1] * 0.12;
    const m = M(ox, 1.88, oz, (r() - 0.5) * 0.05, ry + (r() - 0.5) * 0.4, (r() - 0.5) * 0.06);
    w.instanced.coats.push(m);
    const hm = M(cx + front[1] * off + front[0] * 0.05, 2.14, cz - front[0] * off + front[1] * 0.05, 0, r() * 6, 0);
    w.instanced.hats.push(hm);
    coats.push({ x: ox, z: oz, ry, matrix: m, hat: hm });
  }
  (w.coatSpots = w.coatSpots || []).push({ x, z, cx, cz, front, ry, coats });
  w.propBox = w.propBox || new Map();
  const bx = back[0] !== 0 ? (back[0] > 0 ? [x + 0.45, z, x + 1, z + 1] : [x, z, x + 0.55, z + 1]) : (back[1] > 0 ? [x, z + 0.45, x + 1, z + 1] : [x, z, x + 1, z + 0.55]);
  w.propBox.set(w.idx(x, z), bx);
}

// ---------------------------------------------------------------- kitchen / basement
function counter(w, b, g) {
  const x0 = g.minx + 0.03, x1 = g.maxx + 0.97, z0 = g.minz + 0.03, z1 = g.maxz + 0.97;
  const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
  b.box('furn', cx, 0.44, cz, x1 - x0 - 0.04, 0.88, z1 - z0 - 0.04, { color: 0.75 });
  b.box('metal', cx, 0.9, cz, x1 - x0 + 0.03, 0.05, z1 - z0 + 0.03, { color: 0.9 });
  if (w.def.counterStyle === 'sinks') {
    for (const [x, z] of g.cells) {
      const back = wallDir(w, x, z);
      b.box('metal', x + 0.5, 0.88, z + 0.5, 0.45, 0.04, 0.35, { color: 0.4 });
      b.box('metal', x + 0.5 + back[0] * 0.3, 1.08, z + 0.5 + back[1] * 0.3, 0.04, 0.3, 0.04, { color: 0.7 });
      b.box('metal', x + 0.5 + back[0] * 0.22, 1.2, z + 0.5 + back[1] * 0.22, 0.04 + Math.abs(back[0]) * 0.14, 0.03, 0.04 + Math.abs(back[1]) * 0.14, { color: 0.7 });
    }
  } else {
    const r = w.rng;
    for (const [x, z] of g.cells) if (r() < 0.35) {
      const px = x + 0.3 + r() * 0.4, pz = z + 0.3 + r() * 0.4;
      b.geom('metal', unitCyl, M(px, 1.0, pz, 0, 0, 0, 0.16, 0.18, 0.16), 0.85);
    }
  }
}
function pots(w, b, g) {
  const [x, z] = g.cells[0];
  const r = w.rng;
  const n = 2 + Math.floor(r() * 2);
  for (let i = 0; i < n; i++) {
    const rad = 0.16 + r() * 0.08, hh = 0.16 + r() * 0.14;
    const px = x + 0.5 + (r() - 0.5) * 0.25, pz = z + 0.5 + (r() - 0.5) * 0.25;
    b.geom('metal', unitCyl, M(px, hh / 2 + (i > 1 ? 0.3 : 0), pz, (r() - 0.5) * 0.2, 0, (r() - 0.5) * 0.2, rad, hh, rad), 0.8 + r() * 0.3);
    b.box('metal', px + rad, hh * 0.8, pz, 0.12, 0.02, 0.03, { color: 0.6 });
  }
  w.pots.push({ x, z, i: w.idx(x, z), last: -10 });
}
function generator(w, b, g) {
  const x0 = g.minx, x1 = g.maxx + 1, z0 = g.minz, z1 = g.maxz + 1;
  const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
  const grp = buildGroupMesh((bb) => {
    bb.box('green', 0, 0.12, 0, 1.7, 0.24, 1.1, { color: 0.6 });
    bb.box('green', -0.25, 0.65, 0, 1.0, 0.8, 0.9);
    bb.box('iron', 0.5, 0.55, 0, 0.5, 0.6, 0.7);
    for (let i = 0; i < 6; i++) bb.box('iron', -0.25, 0.62 + i * 0.1, 0.46, 0.9, 0.03, 0.03);
    bb.box('green', -0.2, 1.2, 0, 0.8, 0.3, 0.6, { color: 0.9 });
    bb.box('metal', 0.05, 1.37, 0.1, 0.1, 0.06, 0.1, { color: 0.6 });
    bb.box('iron', 0.62, 0.95, 0.3, 0.2, 0.24, 0.1, { color: 1.4 });
    bb.box('iron', -0.7, 0.9, -0.3, 0.08, 1.2, 0.08);
  }, materials);
  grp.position.set(cx, 0, cz);
  grp.matrixAutoUpdate = true;
  grp.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; o.matrixAutoUpdate = true; } });
  w.group.add(grp);
  w.generator = { x: cx, z: cz, mesh: grp, cells: g.cells };
  const ch = w.zone(g.minx, g.minz).ceil;
  b.geom('iron', unitCyl, M(cx - 0.7, (1.5 + ch) / 2, cz - 0.3, 0, 0, 0, 0.06, ch - 1.5, 0.06));
}

// ---------------------------------------------------------------- shelves (instanced)
function shelfCell(w, g) {
  const [x, z] = g.cells[0];
  const list = g.ch === 'O' ? w.instanced.shelves : g.ch === 'o' ? w.instanced.gaps : w.instanced.racks;
  list.push({ x, z });
}

let coatGeo = null, hatGeo = null;
function getCoatGeo() {
  if (coatGeo) return coatGeo;
  const pts = [[0.001, -1.28], [0.25, -1.26], [0.23, -0.9], [0.19, -0.55], [0.205, -0.3], [0.22, -0.12], [0.16, -0.03], [0.05, 0.0], [0.001, 0.01]].map(([r, y]) => new THREE.Vector2(r, y));
  const g = new THREE.LatheGeometry(pts, 10);
  g.scale(1, 1, 0.42);
  g.setAttribute('color', new THREE.Float32BufferAttribute(new Array(g.attributes.position.count * 3).fill(1), 3));
  g.userData.shared = true;
  coatGeo = g;
  return g;
}
function getHatGeo() {
  if (hatGeo) return hatGeo;
  const crown = new THREE.CylinderGeometry(0.1, 0.11, 0.14, 12); crown.translate(0, 0.08, 0);
  const brim = new THREE.CylinderGeometry(0.19, 0.19, 0.012, 16);
  const g = mergeGeometries([crown.toNonIndexed(), brim.toNonIndexed()]);
  g.setAttribute('color', new THREE.Float32BufferAttribute(new Array(g.attributes.position.count * 3).fill(1), 3));
  g.userData.shared = true;
  hatGeo = g;
  return g;
}
export { getCoatGeo, getHatGeo };

function shelfGeo(h, sideKey) {
  const geo = new THREE.BoxGeometry(1, h, 1);
  const uv = geo.attributes.uv;
  // BoxGeometry face order: px, nx, py, ny, pz, nz; 4 verts each. Scale v on side faces to metres.
  for (const f of [0, 1, 4, 5]) for (let k = 0; k < 4; k++) uv.setY(f * 4 + k, uv.getY(f * 4 + k) * h);
  geo.translate(0, h / 2, 0);
  geo.setAttribute('color', new THREE.Float32BufferAttribute(new Array(geo.attributes.position.count * 3).fill(1), 3));
  geo.userData.shared = false;
  return geo;
}

export function buildInstanced(w) {
  const out = [];
  const zH = (x, z) => Math.min(2.75, w.zone(x, z).ceil - 0.3);
  const spare = w.def.shelfSpare || 0;
  const mk = (list, key, name) => {
    if (!list.length && !(name === 'shelves' && spare)) return null;
    const h = list.length ? zH(list[0].x, list[0].z) : 2.7;
    const geo = shelfGeo(h);
    const m = new THREE.InstancedMesh(geo, [mat(key), mat(key), mat('furn'), mat('furn'), mat(key), mat(key)], list.length + (name === 'shelves' || name === 'gaps' ? spare : 0));
    const index = new Map();
    list.forEach((c, i) => { m.setMatrixAt(i, M(c.x + 0.5, 0, c.z + 0.5, 0, 0, 0, 0.98, 1, 0.98)); index.set(w.idx(c.x, c.z), i); });
    const zero = new THREE.Matrix4().makeScale(0, 0, 0);
    for (let i = list.length; i < m.count; i++) m.setMatrixAt(i, zero);
    m.instanceMatrix.needsUpdate = true;
    m.castShadow = true; m.receiveShadow = true;
    m.computeBoundingSphere();
    m.userData = { index, free: [...Array(m.count - list.length).keys()].map((k) => k + list.length), name };
    w.shelfMeshes = w.shelfMeshes || {};
    w.shelfMeshes[name] = m;
    return m;
  };
  const a = mk(w.instanced.shelves, 'books', 'shelves');
  const b = mk(w.instanced.gaps, 'booksGap', 'gaps');
  const c = mk(w.instanced.racks, 'boxes', 'racks');
  for (const m of [a, b, c]) if (m) out.push(m);
  if (w.instanced.coats.length) {
    const cm = new THREE.InstancedMesh(getCoatGeo(), mat('coat'), w.instanced.coats.length);
    w.instanced.coats.forEach((mm, i) => cm.setMatrixAt(i, mm));
    cm.castShadow = true; cm.receiveShadow = true;
    cm.computeBoundingSphere();
    w.coatMesh = cm;
    out.push(cm);
    const hm = new THREE.InstancedMesh(getHatGeo(), mat('coat'), w.instanced.hats.length);
    w.instanced.hats.forEach((mm, i) => hm.setMatrixAt(i, mm));
    hm.castShadow = true;
    hm.computeBoundingSphere();
    w.hatMesh = hm;
    out.push(hm);
  }
  return out;
}

// Toggle a shelf cell on/off at runtime (used by the rearranging otzar).
export function setShelf(w, x, z, on, kind = 'shelves') {
  const i = w.idx(x, z);
  const m = w.shelfMeshes && w.shelfMeshes[kind];
  if (!m) return false;
  const idx = m.userData.index;
  if (on) {
    if (idx.has(i)) return true;
    const slot = m.userData.free.pop();
    if (slot === undefined) return false;
    m.setMatrixAt(slot, M(x + 0.5, 0, z + 0.5, 0, 0, 0, 0.98, 1, 0.98));
    idx.set(i, slot);
    w.cells[i] = kind === 'gaps' ? 'o' : 'O';
    w.flags[i] = kind === 'gaps' ? (F.SOLID | F.PROP | F.TALL) : (F.SOLID | F.OPAQUE | F.PROP | F.TALL);
  } else {
    if (!idx.has(i)) return true;
    const slot = idx.get(i);
    m.setMatrixAt(slot, new THREE.Matrix4().makeScale(0, 0, 0));
    idx.delete(i);
    m.userData.free.push(slot);
    w.cells[i] = '.';
    w.flags[i] = F.WALK;
  }
  m.instanceMatrix.needsUpdate = true;
  return true;
}

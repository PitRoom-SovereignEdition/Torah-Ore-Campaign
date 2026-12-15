// Geometry accumulation: primitives are appended into buckets keyed by material and
// spatial chunk, then merged into a few large meshes (few draw calls, frustum-cullable chunks).
import * as THREE from 'three';

const CHUNK = 16;
const _v = new THREE.Vector3();
const _n = new THREE.Vector3();
const _m3 = new THREE.Matrix3();

export class Buckets {
  constructor(chunked = true) { this.map = new Map(); this.chunked = chunked; }
  _b(key, x, z) {
    const k = this.chunked ? key + '|' + Math.floor(x / CHUNK) + ',' + Math.floor(z / CHUNK) : key;
    let b = this.map.get(k);
    if (!b) { b = { key, pos: [], nor: [], uv: [], col: [], idx: [] }; this.map.set(k, b); }
    return b;
  }
  // p: 4 corners [x,y,z] in CCW order seen from the front, uvs 4 [u,v], c: 4 colours (number brightness or [r,g,b])
  quad(key, p, n, uv, c) {
    const cx = (p[0][0] + p[2][0]) / 2, cz = (p[0][2] + p[2][2]) / 2;
    const b = this._b(key, cx, cz);
    const base = b.pos.length / 3;
    for (let i = 0; i < 4; i++) {
      b.pos.push(p[i][0], p[i][1], p[i][2]);
      b.nor.push(n[0], n[1], n[2]);
      b.uv.push(uv[i][0], uv[i][1]);
      const ci = c ? c[i] : 1;
      if (typeof ci === 'number') b.col.push(ci, ci, ci); else b.col.push(ci[0], ci[1], ci[2]);
    }
    b.idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
  }
  // Axis-aligned (optionally Y-rotated) box. o: {rotY, uvs (texture metres per unit), color, skip: {top,bottom,...}}
  box(key, cx, cy, cz, sx, sy, sz, o = {}) {
    const hx = sx / 2, hy = sy / 2, hz = sz / 2;
    const ry = o.rotY || 0, cs = Math.cos(ry), sn = Math.sin(ry);
    const us = o.uvs || 1;
    const col = o.color !== undefined ? o.color : 1;
    const T = (x, y, z) => [cx + x * cs + z * sn, cy + y, cz - x * sn + z * cs];
    const N = (x, y, z) => [x * cs + z * sn, y, -x * sn + z * cs];
    const sk = o.skip || {};
    const faces = [
      ['px', [hx, -hy, hz], [hx, -hy, -hz], [hx, hy, -hz], [hx, hy, hz], [1, 0, 0], sz, sy],
      ['nx', [-hx, -hy, -hz], [-hx, -hy, hz], [-hx, hy, hz], [-hx, hy, -hz], [-1, 0, 0], sz, sy],
      ['pz', [-hx, -hy, hz], [hx, -hy, hz], [hx, hy, hz], [-hx, hy, hz], [0, 0, 1], sx, sy],
      ['nz', [hx, -hy, -hz], [-hx, -hy, -hz], [-hx, hy, -hz], [hx, hy, -hz], [0, 0, -1], sx, sy],
      ['py', [-hx, hy, hz], [hx, hy, hz], [hx, hy, -hz], [-hx, hy, -hz], [0, 1, 0], sx, sz],
      ['ny', [-hx, -hy, -hz], [hx, -hy, -hz], [hx, -hy, hz], [-hx, -hy, hz], [0, -1, 0], sx, sz],
    ];
    for (const [name, a, b, c, d, n, w, h] of faces) {
      if (sk[name]) continue;
      const k = o.keys && o.keys[name] ? o.keys[name] : key;
      const fc = Array.isArray(col) || typeof col === 'number' ? col : 1;
      const shade = name === 'ny' ? 0.6 : 1;
      const cc = typeof fc === 'number' ? fc * shade : [fc[0] * shade, fc[1] * shade, fc[2] * shade];
      this.quad(k, [T(...a), T(...b), T(...c), T(...d)], N(...n),
        [[0, 0], [w / us, 0], [w / us, h / us], [0, h / us]], [cc, cc, cc, cc]);
    }
  }
  // Append an arbitrary BufferGeometry transformed by matrix.
  geom(key, g, matrix, color = 1, uvScale = 1) {
    const pos = g.attributes.position, nor = g.attributes.normal, uv = g.attributes.uv;
    _v.set(0, 0, 0).applyMatrix4(matrix);
    const b = this._b(key, _v.x, _v.z);
    const base = b.pos.length / 3;
    _m3.getNormalMatrix(matrix);
    for (let i = 0; i < pos.count; i++) {
      _v.fromBufferAttribute(pos, i).applyMatrix4(matrix);
      b.pos.push(_v.x, _v.y, _v.z);
      if (nor) { _n.fromBufferAttribute(nor, i).applyMatrix3(_m3).normalize(); b.nor.push(_n.x, _n.y, _n.z); } else b.nor.push(0, 1, 0);
      if (uv) b.uv.push(uv.getX(i) * uvScale, uv.getY(i) * uvScale); else b.uv.push(0, 0);
      if (typeof color === 'number') b.col.push(color, color, color); else b.col.push(color[0], color[1], color[2]);
    }
    if (g.index) for (let i = 0; i < g.index.count; i++) b.idx.push(base + g.index.getX(i));
    else for (let i = 0; i < pos.count; i++) b.idx.push(base + i);
  }
  build(materials, opts = {}) {
    const meshes = [];
    for (const b of this.map.values()) {
      if (!b.idx.length) continue;
      const mat = materials[b.key];
      if (!mat) { console.warn('missing material', b.key); continue; }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(b.pos, 3));
      g.setAttribute('normal', new THREE.Float32BufferAttribute(b.nor, 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute(b.uv, 2));
      g.setAttribute('color', new THREE.Float32BufferAttribute(b.col, 3));
      g.setIndex(b.pos.length / 3 > 65535 ? new THREE.Uint32BufferAttribute(b.idx, 1) : new THREE.Uint16BufferAttribute(b.idx, 1));
      g.computeBoundingSphere();
      g.computeBoundingBox();
      const m = new THREE.Mesh(g, mat);
      m.matrixAutoUpdate = false;
      m.updateMatrix();
      const noShadow = opts.noShadow && opts.noShadow.has(b.key);
      m.castShadow = !noShadow && !mat.transparent;
      m.receiveShadow = !(opts.noReceive && opts.noReceive.has(b.key));
      m.userData.bucket = b.key;
      meshes.push(m);
    }
    return meshes;
  }
}

// Single-mesh builder from buckets without chunking (for doors and small dynamic objects).
export function buildGroupMesh(fn, materials) {
  const b = new Buckets(false);
  fn(b);
  const meshes = b.build(materials);
  if (meshes.length === 1) return meshes[0];
  const grp = new THREE.Group();
  for (const m of meshes) { m.matrixAutoUpdate = true; grp.add(m); }
  return grp;
}

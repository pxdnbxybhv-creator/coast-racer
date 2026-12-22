// Shared context: renderer handle, uniforms, asset loading, geometry helpers.
import * as THREE from 'three/webgpu';
import * as T from 'three/tsl';
export { THREE, T };
const { step, uniform, vec2, vec3, vec4, float, texture, mix, smoothstep, clamp, max, positionWorld, cameraPosition, Fn, exp, cameraViewMatrix } = T;

export const G = { renderer: null, scene: null, camera: null, tex: {}, bin: {}, json: {}, q: null, mode: 'sunset', backend: '', hdr: false };
export const MODES = {
  sunset: { ch: 0, az: 146, el: 7.4, E: [12.3666, 7.0100, 2.6873], sky: 1, exp: .90, lamp: 1.0, fog: 1 / 5200, night: 0, env: 1.15, wet: .78, name: '黄昏' },
  day: { ch: 1, az: 62, el: 46, E: [18.3930, 16.4595, 13.7743], sky: 1, exp: .50, lamp: 0, fog: 1 / 11000, night: 0, env: 1.0, wet: .30, name: '晴日' },
  night: { ch: 2, az: 118, el: 34, E: [.30, .42, .62], sky: .017, exp: 2.1, lamp: 1, fog: 1 / 7000, night: 1, env: 1.25, wet: 1.0, name: '夜雨初歇' }
};
export const U = {
  time: uniform(0), sunDir: uniform(new THREE.Vector3(0, 1, 0)), sunCol: uniform(new THREE.Vector3(1, 1, 1)), skyScale: uniform(1), night: uniform(0), lamp: uniform(1), wet: uniform(.7),
  fog: uniform(1 / 6000), visCh: uniform(new THREE.Vector3(1, 0, 0)), prevVP: uniform(new THREE.Matrix4()), curVP: uniform(new THREE.Matrix4()), carPos: uniform(new THREE.Vector3()), wind: uniform(1), ssr: uniform(1), exposure: uniform(1),
  carGround: uniform(0), carDir: uniform(new THREE.Vector3(1, 0, 0)), head: uniform(0), brake: uniform(0), carS: uniform(0), carV: uniform(0), lineOn: uniform(0), nitro: uniform(new THREE.Vector3()), cab: uniform(new THREE.Vector3())
};
export const HW = 1536; // half world size (m)

let done = 0, total = 1; export const progress = { cb: null };
async function bytes(url, size) {
  const r = await fetch(url); if (!r.ok) throw new Error(url + ' ' + r.status);
  if (!r.body) { const b = await r.arrayBuffer(); done += b.byteLength; progress.cb?.(done, total); return b; }
  const rd = r.body.getReader(), parts = []; let n = 0;
  for (;;) { const { done: d, value } = await rd.read(); if (d) break; parts.push(value); n += value.length; done += value.length; progress.cb?.(done, total); }
  const out = new Uint8Array(n); let o = 0; for (const p of parts) { out.set(p, o); o += p.length; } return out.buffer;
}
async function bitmap(buf, type) {
  const blob = new Blob([buf], { type });
  try { return await createImageBitmap(blob, { colorSpaceConversion: 'none', premultiplyAlpha: 'none' }); }
  catch (e) { const i = new Image(); i.src = URL.createObjectURL(blob); await i.decode(); return i; }
}
const MIME = { webp: 'image/webp', jpg: 'image/jpeg', png: 'image/png' };
export async function loadTex(name, file, o = {}) {
  const img = await bitmap(await bytes('assets/' + file), MIME[file.split('.').pop()]);
  const t = new THREE.Texture(img); t.flipY = false; t.colorSpace = o.srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  t.wrapS = t.wrapT = o.clamp ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping; if (o.wrapS) t.wrapS = o.wrapS;
  t.generateMipmaps = o.mip !== false; t.minFilter = o.mip === false ? THREE.LinearFilter : THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.anisotropy = o.aniso ?? 4; t.needsUpdate = true;
  return G.tex[name] = t;
}
// push to the GPU now and drop the decoded copy to keep memory low on tablets
export function upload(t) { const im = t.image; if (!im || !im.width || t.freed) return; G.renderer.initTexture(t); t.source.data = { width: im.width, height: im.height }; im.close?.(); t.freed = true; }
// binary data ships as gzip + base64 inside JSON, a type every viewer of the page can load
export async function loadBin(name, file) {
  const s = atob(JSON.parse(new TextDecoder().decode(await bytes('assets/' + file.replace('.bin', '.pack.json')))).gz); const u = new Uint8Array(s.length); for (let i = 0; i < u.length; i++) u[i] = s.charCodeAt(i);
  return G.bin[name] = await new Response(new Blob([u]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
}
export const loadJson = async (name, file) => G.json[name] = JSON.parse(new TextDecoder().decode(await bytes('assets/' + file)));
export function setTotal(n) { total = n; }

// half <-> float helpers
export function f2h(v) { return THREE.DataUtils.toHalfFloat(Math.max(-65000, Math.min(65000, v))); }

// ---------- height field on the CPU ----------
let H = null;
export function initHeight() {
  const u = new Uint16Array(G.bin.height); H = new Float32Array(u.length); for (let i = 0; i < u.length; i++) H[i] = u[i] / 65535 * 500 - 30;
  const h = new Uint16Array(u.length); for (let i = 0; i < u.length; i++) h[i] = f2h(H[i]);
  const t = new THREE.DataTexture(h, 1024, 1024, THREE.RedFormat, THREE.HalfFloatType); t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; G.tex.height = t;
}
export function heightAt(x, z) {
  let u = (x + HW) / 3 - .5, v = (z + HW) / 3 - .5; u = Math.min(1022.99, Math.max(0, u)); v = Math.min(1022.99, Math.max(0, v)); const i = u | 0, j = v | 0; u -= i; v -= j; const k = j * 1024 + i;
  return (H[k] * (1 - u) + H[k + 1] * u) * (1 - v) + (H[k + 1024] * (1 - u) + H[k + 1025] * u) * v;
}

// ---------- shared shading nodes ----------
export const worldUV = p => p.xz.add(HW).div(HW * 2);
export const n2v = n => cameraViewMatrix.mul(vec4(n, 0)).xyz.normalize();
const inMap = p => step(p.x.abs(), HW - 4).mul(step(p.z.abs(), HW - 4));
export const under = p => smoothstep(1.6, 4.2, texture(G.tex.height, worldUV(p)).level(0).r.sub(p.y)).mul(inMap(p));
// baked sun visibility of the relief (soft, long range); 0 below ground (tunnel)
export const sunVis = p => { const c = texture(G.tex.sunvis, worldUV(p)).level(0).rgb; return mix(float(1), c.dot(U.visCh), inMap(p)).mul(under(p).oneMinus()); };
export const worldAO = p => { const a = texture(G.tex.terrainN, worldUV(p)).level(0).b; return mix(float(1), a, inMap(p).mul(.75)).mul(under(p).mul(.965).oneMinus()); };

export function geo(attrs, index) {
  const g = new THREE.BufferGeometry(); for (const k in attrs) { const [arr, n, norm] = attrs[k]; g.setAttribute(k, new THREE.BufferAttribute(arr instanceof Array ? new Float32Array(arr) : arr, n, !!norm)); }
  if (index) g.setIndex(index instanceof Array ? new THREE.BufferAttribute(attrs.position[0].length / 3 > 65535 ? new Uint32Array(index) : new Uint16Array(index), 1) : new THREE.BufferAttribute(index, 1)); return g;
}
// growing triangle soup with arbitrary attributes: p n uv trk col
export class Soup {
  constructor() { this.p = []; this.n = []; this.u = []; this.t = []; this.c = []; this.i = []; }
  v(x, y, z, nx, ny, nz, u = 0, v = 0, s = 0, l = 0, c = [1, 1, 1]) { this.p.push(x, y, z); this.n.push(nx, ny, nz); this.u.push(u, v); this.t.push(s, l); this.c.push(...c); return this.p.length / 3 - 1; }
  quad(a, b, c, d) { this.i.push(a, b, c, a, c, d); }
  // oriented box: centre, half extents, axes from yaw
  box(cx, cy, cz, hx, hy, hz, yaw = 0, o = {}) {
    const C = Math.cos(yaw), S = Math.sin(yaw), col = o.c || [1, 1, 1], us = o.us || 1; const F = [[1, 0, 0, hx, hz, hy, 'x'], [-1, 0, 0, hx, hz, hy, 'x'], [0, 1, 0, hy, hx, hz, 'y'], [0, -1, 0, hy, hx, hz, 'y'], [0, 0, 1, hz, hx, hy, 'z'], [0, 0, -1, hz, hx, hy, 'z']];
    for (const [nx, ny, nz, , a, b, ax] of F) {
      if (o.skip?.includes(ax + (nx + ny + nz > 0 ? '+' : '-'))) continue; const base = this.p.length / 3;
      for (const [su, sv] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
        let x, y, z; if (ax == 'x') { x = nx * hx; z = -nx * su * hz; y = sv * hy; } else if (ax == 'y') { y = ny * hy; x = su * hx; z = -ny * sv * hz; } else { z = nz * hz; x = nz * su * hx; y = sv * hy; }
        this.v(cx + x * C - z * S, cy + y, cz + x * S + z * C, nx * C - nz * S, ny, nx * S + nz * C, o.uv ? o.uv[0] + (su + 1) / 2 * o.uv[2] : (su * a) * us, o.uv ? o.uv[1] + (1 - (sv + 1) / 2) * o.uv[3] : (sv * b) * us, o.s ?? 0, o.l ?? 0, col);
      } this.quad(base, base + 1, base + 2, base + 3);
    }
  }
  build() { return geo({ position: [this.p, 3], normal: [this.n, 3], uv: [this.u, 2], trk: [this.t, 2], tint: [this.c, 3] }, this.i); }
}
export function mesh(g, m, o = {}) { const x = new THREE.Mesh(g, m); x.castShadow = !!o.cast; x.receiveShadow = o.receive !== false; x.matrixAutoUpdate = !!o.auto; if (o.order) x.renderOrder = o.order; if (o.cull === false) x.frustumCulled = false; (o.parent || G.scene).add(x); return x; }
export const clampN = (x, a, b) => Math.min(b, Math.max(a, x)), lerp = (a, b, t) => a + (b - a) * t, sstep = (a, b, x) => { x = clampN((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };
export const rng = s => () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };

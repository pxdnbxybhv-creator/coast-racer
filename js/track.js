// Circuit centre line: sampling, projection, cross-section heights and track-relative lighting.
import { THREE, T, G, U, heightAt, lerp, sstep, clampN } from './core.js';
const { positionWorld, length, dot, normalize, float, vec2, vec3, mod, max, abs, smoothstep, sin, fract, mix, clamp, step } = T;
export const TR = {}; export const START = 130, EDGE = 6.4, WALL = 9.3;
export function initTrack() {
  const j = G.json.track, n = j.n; Object.assign(TR, { n, ds: j.ds, L: j.L, tun: j.tunnel, br: j.bridge }); TR.x = new Float32Array(n); TR.y = new Float32Array(n); TR.z = new Float32Array(n); TR.tx = new Float32Array(n); TR.tz = new Float32Array(n); TR.cur = new Float32Array(n); TR.bank = new Float32Array(n);
  for (let i = 0; i < n; i++) [TR.x[i], TR.y[i], TR.z[i]] = j.pts[i];
  for (let i = 0; i < n; i++) { const a = (i + 1) % n, b = (i + n - 1) % n; let x = TR.x[a] - TR.x[b], z = TR.z[a] - TR.z[b]; const l = Math.hypot(x, z); TR.tx[i] = x / l; TR.tz[i] = z / l; TR.cur[i] = j.cur[i]; }
  for (let i = 0; i < n; i++) { let s = 0, w = 0; for (let k = -14; k <= 14; k++) { const q = 15 - Math.abs(k); s += TR.cur[(i + k + n) % n] * q; w += q; } TR.bank[i] = clampN(s / w * 2.6, -.062, .062); }
}
export const inTun = s => s > TR.tun[0] && s < TR.tun[1], inBr = s => s > TR.br[0] && s < TR.br[1];
export const wrapS = s => { s %= TR.L; return s < 0 ? s + TR.L : s; };
const cr = (a, b, c, d, t) => b + .5 * t * (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a)));
// position + frame at arc length s and lateral offset l (positive = right of travel)
export function at(s, l = 0, o = {}) {
  s = wrapS(s); const f = s / TR.ds, i = Math.floor(f) % TR.n, t = f - Math.floor(f), n = TR.n, a = (i + n - 1) % n, c = (i + 1) % n, d = (i + 2) % n;
  let tx = lerp(TR.tx[i], TR.tx[c], t), tz = lerp(TR.tz[i], TR.tz[c], t); const q = Math.hypot(tx, tz); tx /= q; tz /= q;
  o.tx = tx; o.tz = tz; o.bank = lerp(TR.bank[i], TR.bank[c], t); o.cur = lerp(TR.cur[i], TR.cur[c], t); o.yc = cr(TR.y[a], TR.y[i], TR.y[c], TR.y[d], t); o.dy = (TR.y[c] - TR.y[i]) / TR.ds;
  o.x = cr(TR.x[a], TR.x[i], TR.x[c], TR.x[d], t) - tz * l; o.z = cr(TR.z[a], TR.z[i], TR.z[c], TR.z[d], t) + tx * l; o.y = o.yc + cross(o.bank, l); return o;
}
export const cross = (bank, l) => -bank * clampN(l, -9.6, 9.6) - .011 * Math.min(Math.abs(l), 9.6);
export function project(x, z, hint, o = {}) {
  const n = TR.n; let bi = -1, bd = 1e18; const from = hint == null ? 0 : -14, to = hint == null ? n : 15; for (let k = from; k < to; k++) { const i = hint == null ? k : (hint + k + n) % n; const dx = x - TR.x[i], dz = z - TR.z[i], d = dx * dx + dz * dz; if (d < bd) { bd = d; bi = i; } }
  const dx = x - TR.x[bi], dz = z - TR.z[bi]; const al = dx * TR.tx[bi] + dz * TR.tz[bi]; o.i = bi; o.s = wrapS(bi * TR.ds + al); at(o.s, 0, o); o.l = (x - o.x) * -o.tz + (z - o.z) * o.tx; o.y = o.yc + cross(o.bank, o.l); return o;
}
// surface height of the road strip (road, kerb shoulder, verge down to the terrain)
export function stripY(p, l, s, outer) { const a = Math.abs(l), x = p.x0 - p.tz * l, z = p.z0 + p.tx * l; const r = p.yc + cross(p.bank, l) - (a > 7.6 ? .03 : 0); if (inTun(s) || inBr(s)) return r; const t = sstep(9.6, 14.2, a); return lerp(r, heightAt(x, z) + .03, t) - (outer ? .45 : 0); }

// ---- track-relative lamps, evaluated analytically (no real light objects) ----
export const lampPeriod = () => TR.L / 120; export const LAMP_L = 7.1, LAMP_H = 7.7, TUN_P = 10;
export const tunMask = s => smoothstep(TR.tun[0] - 6, TR.tun[0] + 10, s).mul(smoothstep(TR.tun[1] + 6, TR.tun[1] - 10, s));
// trk = (s, lateral), h = height above road, up = how much the surface faces up (0..1). Returns E/pi.
export const trackLight = (trk, h, up, own) => {
  const s = trk.x, l = trk.y, PE = lampPeriod(); let e = float(0);
  for (const sd of [1, -1]) { const ds = mod(s.sub(sd > 0 ? 0 : PE).add(PE), PE * 2).sub(PE), dl = l.sub(sd * LAMP_L), dh = max(float(LAMP_H).sub(h), .4); const d2 = ds.mul(ds).add(dl.mul(dl)).add(dh.mul(dh)); const c = dh.div(d2.sqrt()); e = e.add(mix(float(.42), c, up).mul(c.pow(1.4)).div(d2)); }
  const st = vec3(1, .70, .40).mul(e.mul(105)).mul(U.night).mul(tunMask(s).oneMinus());
  const k = sin(s.mul(2 * Math.PI / TUN_P)).mul(.18).add(.82); const tn = vec3(1, .80, .56).mul(k).mul(tunMask(s)).mul(mix(float(1.0), clamp(h.mul(.10).add(.75), .6, 1.5), up.oneMinus())).mul(1.15);
  // the player's own headlights and brake glow
  const v = positionWorld.sub(U.carPos), d2 = max(dot(v, v), 1), d = d2.sqrt(), F = U.carDir, f = dot(v, F).div(d), side = v.z.mul(F.x).sub(v.x.mul(F.z)).div(d); const cone = smoothstep(.80, .985, f).mul(.75).add(smoothstep(.55, .9, f).mul(.10)).add(smoothstep(.10, .02, abs(side.sub(.05))).mul(smoothstep(.9, .99, f)).mul(.5)); const inc = mix(float(.30), clamp(float(1.1).div(d).add(.03), 0, 1), up); const bm = vec3(1, .95, .86).mul(cone.mul(inc).mul(U.head).div(d2.add(30)).mul(smoothstep(2.2, 5, d)));
  const rb = positionWorld.sub(U.carPos.sub(F.mul(2.6))); const rg = vec3(1, .03, .015).mul(U.brake.div(dot(rb, rb).mul(2).add(.8)));
  const rn = positionWorld.sub(U.carPos.sub(F.mul(3.1)).sub(vec3(0, .25, 0))), jet = U.nitro.div(dot(rn, rn).mul(1.3).add(.30));
  return own ? st.add(tn) : st.add(tn).add(bm.mul(smoothstep(.10, -.02, v.y.div(d)).mul(.96).add(.04))).add(rg).add(jet);
};

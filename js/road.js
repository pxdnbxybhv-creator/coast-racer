// Road surface, kerbs, verges.
import { THREE, T, G, U, geo, mesh, n2v, worldAO, sstep, worldUV, heightAt } from './core.js';
import { TR, START, EDGE, at, stripY, inTun, inBr, trackLight, wrapS } from './track.js';
import * as Post from './post.js';
const { Fn, texture, attribute, vec2, vec3, vec4, float, mix, smoothstep, clamp, max, min, abs, fract, floor, mod, step, normalize, positionWorld, cameraPosition, reflect, dot, pow, length, If, Loop, Break, output, normalWorld, exp, dFdx, dFdy, varying, sin, screenCoordinate, select } = T;
// screen-space reflections against last frame's half-res colour + depth
export const ssr = Fn(([P, R, rough]) => {
  const M = select(length(P.sub(U.carPos)).lessThan(4.6), U.curVP, U.prevVP); const hs = G.hist.texture; const jit = fract(sin(dot(screenCoordinate.xy, vec2(12.9898, 78.233))).mul(43758.5453)); const t = float(.29).add(jit.mul(.03).mul(rough.oneMinus())).toVar(), tp = float(0).toVar(), hit = float(0).toVar(); const uvh = vec2(0).toVar();
  const proj = x => { const q = M.mul(vec4(P.add(R.mul(x)), 1)); return vec3(q.x.div(q.w).mul(.5).add(.5), q.y.div(q.w).mul(-.5).add(.5), q.w); };
  Loop(17, () => { const q = proj(t).toVar(); If(q.x.lessThan(0).or(q.x.greaterThan(1)).or(q.y.lessThan(0)).or(q.y.greaterThan(1)).or(q.z.lessThan(.1)), () => { Break(); }); const dz = q.z.sub(texture(hs, q.xy).level(0).a); If(dz.greaterThan(.03).and(dz.lessThan(t.mul(.46).add(.3))), () => { hit.assign(1); Break(); }); tp.assign(t); t.mulAssign(1.38); });
  const col = vec3(0).toVar();
  If(hit.greaterThan(0), () => { Loop(4, () => { const m = tp.add(t).mul(.5).toVar(); const q = proj(m); const dz = q.z.sub(texture(hs, q.xy).level(0).a); If(dz.greaterThan(.02), () => { t.assign(m); }).Else(() => { tp.assign(m); }); }); const q = proj(t); uvh.assign(q.xy); col.assign(texture(hs, uvh).level(rough.mul(smoothstep(0, 14, t).mul(2.6).add(1.6))).rgb); const e = smoothstep(0, .06, uvh.x).mul(smoothstep(1, .94, uvh.x)).mul(smoothstep(0, .05, uvh.y)).mul(smoothstep(1, .97, uvh.y)); hit.assign(e.mul(smoothstep(75, 35, t))); });
  return vec4(min(col, mix(vec3(24), vec3(5), rough)), hit);
});
const CHUNK = 48;
function strip(cols, i0, i1, filter) {
  const p = [], tr = [], dir = [], nr = [], ix = [], nc = cols.length; const o = {};
  for (let i = i0; i <= i1; i++) { const s = (i % TR.n) * TR.ds; at(s, 0, o); o.x0 = o.x; o.z0 = o.z; for (let c = 0; c < nc; c++) { const l = cols[c]; p.push(o.x0 - o.tz * l, stripY(o, l, s, Math.abs(l) > 15), o.z0 + o.tx * l); tr.push(i * TR.ds, l); dir.push(o.tx, o.tz); } }
  const P = (r, c, k) => p[(r * nc + c) * 3 + k];
  const R = i1 - i0 + 1; for (let r = 0; r < R; r++) for (let c = 0; c < nc; c++) { const r0 = Math.max(0, r - 1), r1 = Math.min(R - 1, r + 1), c0 = Math.max(0, c - 1), c1 = Math.min(nc - 1, c + 1); const ax = P(r1, c, 0) - P(r0, c, 0), ay = P(r1, c, 1) - P(r0, c, 1), az = P(r1, c, 2) - P(r0, c, 2), bx = P(r, c1, 0) - P(r, c0, 0), by = P(r, c1, 1) - P(r, c0, 1), bz = P(r, c1, 2) - P(r, c0, 2); let nx = by * az - bz * ay, ny = bz * ax - bx * az, nz = bx * ay - by * ax; const l = Math.hypot(nx, ny, nz) * (ny < 0 ? -1 : 1) || 1; nr.push(nx / l, ny / l, nz / l); }
  for (let r = 0; r < R - 1; r++) { if (filter && !filter(((i0 + r) % TR.n) * TR.ds)) continue; for (let c = 0; c < nc - 1; c++) { const a = r * nc + c, b = a + 1, d = a + nc, e = d + 1; ix.push(a, b, d, b, e, d); } }
  return ix.length ? geo({ position: [p, 3], normal: [nr, 3], trk: [tr, 2], dir: [dir, 2] }, ix) : null;
}
export function roadMaterial() {
  const m = new THREE.MeshStandardNodeMaterial(); const trk = attribute('trk', 'vec2'), dir = attribute('dir', 'vec2'); const s = trk.x, l = trk.y, P = positionWorld;
  const uvA = vec2(l, s).div(3.1); const wearUV = vec2(l.div(13.6).add(.5), s.div(104)); const V = P.sub(cameraPosition), dist = length(V);
  const a1 = texture(G.tex.road, uvA), a2 = texture(G.tex.road, uvA.mul(.271).add(.37)); const wear = texture(G.tex.wear, wearUV); const big = texture(G.tex.noise, P.xz.div(61)).rgb; const mid = texture(G.tex.noise, P.xz.div(7.3)).rgb;
  const tunnel = smoothstep(TR.tun[0] + 4, TR.tun[0] + 24, s).mul(smoothstep(TR.tun[1] - 4, TR.tun[1] - 24, s));
  const wet = U.wet.mul(tunnel.oneMinus()).mul(smoothstep(.20, .62, big.r.add(U.wet.mul(.35)))).toVar();
  const pud = smoothstep(.10, .42, wear.g.mul(wet).mul(1.25).add(mid.g.sub(.5).mul(.22))).mul(smoothstep(7, 6.3, abs(l))).toVar();
  // painted markings
  const aw = max(length(vec2(dFdx(l), dFdy(l))), .002); const band = (x, c, w) => smoothstep(float(w).add(aw), float(w).sub(aw.mul(.3)), abs(x.sub(c))); const chip = smoothstep(.30, .52, mid.b.mul(.5).add(a1.r.mul(.9)).add(big.g.mul(.25)));
  const edge = band(abs(l), 6.02, .09); const dash = band(l, 0, .065).mul(step(mod(s, 9), 3.2)); const sd = s.sub(START);
  const gx = sd.negate(); const slot = mod(gx.sub(2), 9), row = floor(gx.sub(2).div(9)); const side = mod(row, 2).mul(2).sub(1).mul(2.75); const inG = step(2, gx).mul(step(gx, 2 + 9 * 8)); const gl = l.sub(side); const gridm = max(smoothstep(.22, .12, slot).mul(step(abs(gl), 1.35)), smoothstep(.12, .06, abs(abs(gl).sub(1.3))).mul(step(slot, 2.6))).mul(inG);
  const inS = step(abs(sd), .9).mul(step(abs(l), 6.0)); const chk = mod(floor(sd.add(.9).div(.6)).add(floor(l.add(6).div(.6))), 2); const paintW = max(max(edge, dash.mul(inG.oneMinus()).mul(step(1.2, abs(sd)))), gridm).mul(chip.mul(.75).add(.25)); 
  const L0 = pow(mix(a1.r, a2.r, .35), 2.15).mul(1.55); const patch = wear.b;
  let alb = vec3(1.0, .985, .955).mul(L0).mul(big.b.mul(.5).add(.72)); alb = alb.mul(patch.mul(.75).oneMinus().max(.2)); alb = alb.mul(wear.r.mul(.58).oneMinus());
  alb = mix(alb, vec3(.62, .62, .59).mul(mid.r.mul(.3).add(.7)), paintW); alb = mix(alb, mix(vec3(.02), vec3(.66), chk).mul(chip.mul(.4).add(.6)), inS); const damp = wet.mul(.62).add(pud.mul(.38)); alb = alb.mul(mix(float(1), float(.50), damp)); const albV = alb.toVar();
  m.colorNode = albV;
  m.roughnessNode = mix(clamp(mix(float(.92), float(.50), wear.r.mul(.4).add(paintW.mul(.35)).add(wet.mul(.52))).sub(a1.r.sub(.3).mul(.5)), .28, 1), float(.06), pud);
  m.metalnessNode = float(0);
  const nm = a1.gb.sub(.5).mul(2).mul(mix(float(1.15), float(.0), smoothstep(6, 55, dist))).add(texture(G.tex.road, uvA.mul(.271).add(.37)).gb.sub(.5).mul(.5)); const rip = texture(G.tex.water2, P.xz.div(3.7).add(U.time.mul(.013))).rg.sub(.5).mul(.014);
  const nd = mix(nm.mul(wet.mul(.5).oneMinus()), rip, pud); const wn = normalize(normalWorld.add(vec3(dir.y.negate(), 0, dir.x).mul(nd.x.negate())).add(vec3(dir.x, 0, dir.y).mul(nd.y.negate()))).toVar(); m.normalNode = n2v(wn);
  m.aoNode = worldAO(P);
  m.emissiveNode = albV.mul(trackLight(trk, float(0), float(1)));
  if (G.tex.line) { const ln = texture(G.tex.line, vec2(s.div(TR.L), .5)).level(0).rg, ds = mod(s.sub(U.carS), TR.L), off = abs(l.sub(ln.r)); const need = U.carV.mul(U.carV).sub(ln.g.mul(ln.g)).div(max(ds, 8).mul(2)); const c = mix(mix(vec3(.25, .85, .62), vec3(1, .62, .10), smoothstep(1, 6, need)), vec3(1, .06, .03), smoothstep(6, 11, need)); const mk = smoothstep(.34, .28, off).mul(step(mod(s.add(off.mul(1.6)), 3.2), 1.7)).mul(smoothstep(6, 14, ds)).mul(smoothstep(170, 110, ds)).mul(U.lineOn); m.colorNode = mix(albV, vec3(.02), mk.mul(.6)); m.emissiveNode = m.emissiveNode.add(c.mul(mk).mul(.62).div(U.exposure)); }
  // reflections: puddles are mirrors, damp asphalt gets a rough, stretched reflection
  m.outputNode = Fn(() => {
    const o = output.toVar(); const v = V.div(dist);
    const k = max(pud, wet.mul(.62)).toVar();
    if (G.q.ssr) If(k.greaterThan(.06).and(dist.lessThan(130)), () => {
      const N = normalize(vec3(0, 1, 0).mul(1).add(T.normalWorldGeometry.mul(1.5)).add(vec3(nd.x.mul(.5), 0, nd.y.mul(.5)).mul(mix(float(.0), float(1), pud)))); const r = normalize(reflect(v, N)); const F = pow(max(dot(N, v.negate()), 0).oneMinus(), 5).mul(.96).add(.04); const h = ssr(P.add(vec3(0, .02, 0)), r, pud.oneMinus()); const w = h.a.mul(F).mul(mix(wet.mul(.55), float(1), pud)).mul(U.ssr).mul(smoothstep(130, 80, dist));
      o.rgb.assign(mix(o.rgb, h.rgb, w)); });
    o.rgb.assign(min(o.rgb, vec3(320))); return o;
  })();
  return m;
}
export function groundLayers(P, slopeN, near) { // grass / dirt blend shared by verge and terrain
  const g1 = texture(G.tex.ground, P.xz.div(4.3)), g2 = texture(G.tex.ground, P.xz.div(17.7).add(.31)); const nz = texture(G.tex.noise, P.xz.div(83)).rgb, n2 = texture(G.tex.noise, P.xz.div(19)).rgb;
  const dry = smoothstep(.34, .68, nz.r.mul(.7).add(n2.g.mul(.35))); const c = mix(g1.rgb, g2.rgb, .4); const l = dot(c, vec3(.3, .6, .1));
  const green = c.mul(vec3(.62, .74, .52)), straw = vec3(1.0, .80, .47).mul(l).mul(1.15); return { col: mix(green, straw, dry.mul(.72)), n: texture(G.tex.groundN, P.xz.div(4.3)).rgb, nz, n2 };
}
export function buildRoad() {
  const rm = roadMaterial(), vm = new THREE.MeshStandardNodeMaterial(); G.mat = { road: rm };
  { const P = positionWorld, trk = attribute('trk', 'vec2'), al = abs(trk.y); const g = groundLayers(P); const gr = texture(G.tex.road, P.xz.div(1.7)); const gravel = vec3(.62, .54, .43).mul(pow(gr.r, 1.6)).mul(2.0).mul(g.n2.r.mul(.5).add(.75)); const k = smoothstep(7.1, 9.7, al.add(g.n2.b.sub(.5).mul(2.6)).add(g.nz.g.sub(.5).mul(2))); const hard = smoothstep(TR.tun[0] - 14, TR.tun[0] - 13, trk.x).mul(smoothstep(TR.tun[1] + 14, TR.tun[1] + 13, trk.x)).max(smoothstep(TR.br[0] - 6, TR.br[0] - 5, trk.x).mul(smoothstep(TR.br[1] + 6, TR.br[1] + 5, trk.x))); const conc = vec3(.30, .29, .27).mul(gr.r.mul(.7).add(.65)).mul(g.n2.g.mul(.5).add(.7));
    const c = mix(mix(gravel, g.col, k), conc, hard).toVar(); vm.colorNode = c.mul(U.wet.mul(-.25).add(1)); vm.roughnessNode = float(.95); const n = mix(vec3(gr.gb.sub(.5).mul(1.2), 0), vec3(g.n.xy.sub(.5).mul(1.6), 0), k); vm.normalNode = n2v(normalize(normalWorld.add(vec3(n.x, 0, n.y.negate())))); vm.aoNode = worldAO(P); vm.emissiveNode = c.mul(trackLight(trk, float(0), float(1))); }
  const RC = [-6.9, -5, -2.5, 0, 2.5, 5, 6.9], VL = [-15.6, -14, -12.4, -11, -9.8, -8.4, -6.9], VR = VL.map(x => -x).reverse(); const notTun = s => s < TR.tun[0] - 2 || s > TR.tun[1];
  for (let i = 0; i < TR.n; i += CHUNK) {
    const e = Math.min(i + CHUNK, TR.n); mesh(strip(RC, i, e), rm);
    for (const C of [VL, VR]) { const g = strip(C, i, e, s => !inTun(s) && !inBr(s)); if (g) mesh(g, vm); const h = strip(C == VL ? [-9.62, -6.9] : [6.9, 9.62], i, e, s => inTun(s) || inBr(s)); if (h) mesh(h, vm); }
  }
  buildKerbs();
}
function buildKerbs() {
  const mark = [new Uint8Array(TR.n), new Uint8Array(TR.n)]; for (let i = 0; i < TR.n; i++) { const c = TR.cur[i]; if (Math.abs(c) > 1 / 190) { const inside = c > 0 ? 1 : 0; for (let k = -5; k < 9; k++) mark[inside][(i + k + TR.n) % TR.n] = 1; } if (Math.abs(c) > 1 / 110) { const out = c > 0 ? 0 : 1; for (let k = 8; k < 30; k++) mark[out][(i + k) % TR.n] = 1; } }
  G.kerb = mark; const m = new THREE.MeshStandardNodeMaterial(); const trk = attribute('trk', 'vec2'), P = positionWorld; const st = step(1, mod(trk.x, 2.4).div(1.2)); const nz = texture(G.tex.noise, P.xz.div(3.1)).rgb, rd = texture(G.tex.road, P.xz.div(1.9)); const col = mix(vec3(.60, .035, .03), vec3(.70, .69, .66), st).mul(nz.g.mul(.6).add(.55)).mul(rd.r.mul(.8).add(.68)).toVar(); m.colorNode = col.mul(U.wet.mul(-.25).add(1)); m.roughnessNode = mix(float(.6), float(.26), U.wet.mul(nz.r)); m.normalNode = n2v(normalize(normalWorld.add(vec3(rd.g.sub(.5), 0, rd.b.sub(.5)).mul(.5)))); m.aoNode = worldAO(P); m.emissiveNode = col.mul(trackLight(trk, float(0), float(1)));
  const prof = [[6.32, .0], [6.42, .035], [7.0, .055], [7.62, .075], [7.72, -.03]]; const o = {};
  for (let side = 0; side < 2; side++) { const sg = side ? 1 : -1; let p = [], tr = [], nr = [], ix = []; const flush = () => { if (ix.length) mesh(geo({ position: [p, 3], normal: [nr, 3], trk: [tr, 2] }, ix), m); p = []; tr = []; nr = []; ix = []; };
    for (let i = 0; i < TR.n; i++) { if (!mark[side][i]) continue; const j = i + 1; for (const q of [i, j]) { const s = (q % TR.n) * TR.ds; at(s, 0, o); o.x0 = o.x; o.z0 = o.z; const h = mark[side][q % TR.n] && mark[side][(q + TR.n - 1) % TR.n] ? 1 : .15; for (const [l, y] of prof) { p.push(o.x0 - o.tz * l * sg, stripY(o, l * sg, s) + y * h, o.z0 + o.tx * l * sg); tr.push(q * TR.ds, l * sg); nr.push(o.tz * .06 * sg, 1, -o.tx * .06 * sg); } } const b = p.length / 3 - prof.length * 2; for (let c = 0; c < prof.length - 1; c++) { const a = b + c, d = a + prof.length; sg > 0 ? ix.push(a, a + 1, d, a + 1, d + 1, d) : ix.push(a, d, a + 1, a + 1, d, d + 1); } if (!mark[side][(i + 1) % TR.n] || p.length > 24000) flush(); } flush(); }
}

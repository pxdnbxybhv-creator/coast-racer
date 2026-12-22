// HDR pipeline: MSAA float scene -> reflections history -> bloom -> motion blur -> HDR/SDR display mapping.
import { THREE, T, G, U } from './core.js';
const { Fn, texture, uniform, uv, vec2, vec3, vec4, float, max, min, mix, clamp, pow, exp, smoothstep, dot, length, fract, sin, abs, sign, If, Loop, step, screenCoordinate, perspectiveDepthToViewZ, select, mat3, uniformArray } = T;
export const P = { peak: uniform(1), bloom: uniform(1), vig: uniform(1), blur: uniform(1), speed: uniform(0), grain: uniform(1), invVP: uniform(new THREE.Matrix4()), prev: uniform(new THREE.Matrix4()), camPos: uniform(new THREE.Vector3()), near: uniform(.2), far: uniform(9000), px: uniform(new THREE.Vector2()), fade: uniform(1), flash: uniform(0), hdrOut: uniform(0), sunUV: uniform(new THREE.Vector3()), expo: uniform(1), sat: uniform(1.06), gam: uniform(1), rush: uniform(0), heat: uniform(new THREE.Vector4(0, 0, 1, 0)), cars: uniformArray(Array.from({ length: 8 }, () => new THREE.Vector4(0, -999, 0, 0)), 'vec4'), move: uniformArray(Array.from({ length: 8 }, () => new THREE.Vector4()), 'vec4') };
let scene, hist, histB, mips = [], quads = {}, W = 0, H = 0; const LV = 6;
const rtOpt = { type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false, generateMipmaps: false };
export const histTex = new THREE.Texture(); // replaced on resize
function quad(node, blending) { const m = new THREE.NodeMaterial(); m.fragmentNode = node; m.depthTest = m.depthWrite = false; m.fog = false; m.lights = false; if (blending) { m.transparent = true; m.blending = THREE.AdditiveBlending; } const q = new THREE.QuadMesh(m); q.name = 'post'; return q; }
export function create(w, h) {
  const q = G.q; scene = new THREE.RenderTarget(w, h, { type: THREE.HalfFloatType, samples: q.msaa ? 4 : 0, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: false }); scene.depthTexture = new THREE.DepthTexture(w, h); scene.depthTexture.type = THREE.FloatType;
  hist = new THREE.RenderTarget(w >> 1, h >> 1, rtOpt); histB = new THREE.RenderTarget(w >> 1, h >> 1, { ...rtOpt, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }); for (let i = 0; i < LV; i++) mips.push(new THREE.RenderTarget(Math.max(2, w >> (i + 1)), Math.max(2, h >> (i + 1)), rtOpt));
  G.hist = histB; W = w; H = h; build();
}
export function resize(w, h) { if (w === W && h === H) return; W = w; H = h; scene.setSize(w, h); hist.setSize(w >> 1, h >> 1); histB.setSize(w >> 1, h >> 1); mips.forEach((m, i) => m.setSize(Math.max(2, w >> (i + 1)), Math.max(2, h >> (i + 1)))); }
const lum = c => dot(c, vec3(.2126, .7152, .0722));
const linDepth = u => perspectiveDepthToViewZ(texture(scene.depthTexture, u).r, P.near, P.far).negate();
// Uchimura "Gran Turismo" curve with adjustable display peak: same mid-tones, longer shoulder on HDR panels
const gt = (x, Pk) => {
  const a = 1.0, m = .22, l = .4, c = 1.28, b = 0; const l0 = Pk.sub(m).mul(l).div(a), S0 = float(m).add(l0), S1 = float(m).add(l0.mul(a)), C2 = Pk.mul(a).div(Pk.sub(S1)), CP = C2.negate().div(Pk);
  const w0 = smoothstep(vec3(0), vec3(m), x).oneMinus(), w2 = step(vec3(S0), x), w1 = w0.oneMinus().sub(w2); const Tt = pow(x.div(m), vec3(c)).mul(m).add(b), Ss = Pk.sub(Pk.sub(S1).mul(exp(CP.mul(x.sub(S0))))), L = x.sub(m).mul(a).add(m);
  return Tt.mul(w0).add(L.mul(w1)).add(Ss.mul(w2));
};
function build() {
  const inv = i => vec2(1).div(T.textureSize(texture(i), 0));
  quads.dU = mips.map(() => uniform(new THREE.Vector2())); quads.uU = mips.map(() => uniform(new THREE.Vector2()));
  // half-res history: rgb + view distance
  quads.hist = quad(Fn(() => { const u = uv(); const c = min(texture(scene.texture, u).rgb, vec3(60)); return vec4(c, linDepth(u)); })());
  quads.copy = quad(texture(hist.texture, uv()));
  quads.down = mips.map((m, i) => quad(Fn(() => {
    const u = uv(), src = i ? mips[i - 1].texture : scene.texture, d = quads.dU[i]; const s = (x, y) => min(texture(src, u.add(vec2(x, y).mul(d))).rgb, vec3(400));
    const A = s(-2, -2), B = s(0, -2), C = s(2, -2), D = s(-2, 0), E = s(0, 0), F = s(2, 0), g = s(-2, 2), h = s(0, 2), I = s(2, 2), J = s(-1, -1), K = s(1, -1), L = s(-1, 1), M = s(1, 1);
    if (i == 0) { const w = c => float(1).div(lum(c).mul(U.exposure).mul(.5).add(1)); const p = [J.add(K).add(L).add(M).mul(.25), A.add(B).add(D).add(E).mul(.25), B.add(C).add(E).add(F).mul(.25), D.add(E).add(g).add(h).mul(.25), E.add(F).add(h).add(I).mul(.25)]; const k = [.5, .125, .125, .125, .125]; let n = vec3(0), t = float(0); p.forEach((c, j) => { const ww = w(c).mul(k[j]); n = n.add(c.mul(ww)); t = t.add(ww); }); return vec4(max(n.div(t), vec3(0)), 1); }
    return vec4(J.add(K).add(L).add(M).mul(.125).add(E.mul(.125)).add(A.add(C).add(g).add(I).mul(.03125)).add(B.add(D).add(F).add(h).mul(.0625)), 1);
  })()));
  quads.up = mips.slice(0, -1).map((m, i) => quad(Fn(() => { const u = uv(), src = mips[i + 1].texture, d = quads.uU[i]; const s = (x, y) => texture(src, u.add(vec2(x, y).mul(d))).rgb; return vec4(s(0, 0).mul(4).add(s(-1, 0).add(s(1, 0)).add(s(0, -1)).add(s(0, 1)).mul(2)).add(s(-1, -1).add(s(1, -1)).add(s(-1, 1)).add(s(1, 1))).div(16).mul([.62, .70, .80, .92, 1.0][i]), 1); })(), true));
  quads.final = quad(Fn(() => {
    const u = uv().toVar(), c0 = u.sub(.5).toVar(); If(P.heat.w.greaterThan(.01), () => { const hd = u.sub(P.heat.xy).mul(vec2(P.px.x.div(P.px.y), 1)); const k = smoothstep(P.heat.z, 0, length(hd)).mul(P.heat.w); const n = texture(G.tex.noise, u.mul(vec2(5, 4)).add(vec2(0, U.time.mul(1.9)))).level(0).rg.sub(.5); u.addAssign(n.mul(k).mul(.012)); }); const noise = fract(sin(dot(screenCoordinate.xy, vec2(12.9898, 78.233)).add(fract(U.time).mul(61))).mul(43758.5453)).toVar();
    const col = min(texture(scene.texture, u).rgb, vec3(1200)).toVar();
    if (G.q.blur) {
      // Scene alpha marks cars (0) against the static world (1). The world is reprojected with last frame's camera;
      // a car's own travel is taken out first, so rivals running alongside stay sharp and only real relative motion smears.
      const ig = fract(fract(dot(screenCoordinate.xy, vec2(.06711056, .00583715))).mul(52.9829189).add(fract(U.time.mul(37.7)))).toVar(); const own = texture(scene.texture, u).a.toVar();
      const z = linDepth(u); const ndc = vec4(u.x.mul(2).sub(1), u.y.oneMinus().mul(2).sub(1), .5, 1); const wd = P.invVP.mul(ndc); const dir = wd.xyz.div(wd.w).sub(P.camPos); const fw = P.invVP.mul(vec4(0, 0, .5, 1)); const f = fw.xyz.div(fw.w).sub(P.camPos).normalize(); const wp = P.camPos.add(dir.mul(z.div(dot(dir, f)))).toVar(); const still = step(.5, own).toVar();
      If(still.lessThan(.5), () => { const mv = vec3(0).toVar(); for (let i = 0; i < 8; i++) { const q = wp.sub(P.cars.element(i).xyz); mv.assign(select(dot(q.xz, q.xz).lessThan(7.6).and(abs(q.y).lessThan(1.6)), P.move.element(i).xyz, mv)); } wp.subAssign(mv); });
      const q = P.prev.mul(vec4(wp, 1)); const pu = vec2(q.x.div(q.w).mul(.5).add(.5), q.y.div(q.w).mul(.5).add(.5).oneMinus()); const vel = u.sub(pu).mul(P.blur).toVar(); vel.addAssign(c0.mul(smoothstep(.16, .75, length(c0))).mul(P.rush).mul(still)); const vl = length(vel.mul(vec2(1, P.px.y.div(P.px.x)))); vel.assign(vel.mul(min(float(.055).div(max(vl, 1e-5)), 1)));
      If(vl.greaterThan(.0005), () => { const acc = col.toVar(), w = float(1).toVar(); for (let k = 1; k <= G.q.blur; k++) { const t = float(k).sub(ig).div(G.q.blur); const s = texture(scene.texture, clamp(u.sub(vel.mul(t)), .001, .999)); const ws = mix(float(1), smoothstep(.35, .75, s.a), still); acc.addAssign(min(s.rgb, vec3(40)).mul(ws)); w.addAssign(ws); } col.assign(acc.div(w)); });
    }
    // halation + veiling glare
    const bl = texture(mips[0].texture, u).rgb; col.assign(mix(col, bl.div(2.6), P.bloom.mul(.085)));
    // anamorphic-free soft sun veil when looking at the light
    const sv = c0.mul(vec2(P.px.x.div(P.px.y), 1)).sub(P.sunUV.xy.sub(.5).mul(vec2(P.px.x.div(P.px.y), 1))); col.addAssign(U.sunCol.mul(P.sunUV.z).mul(exp(length(sv).mul(-3.4)).mul(.022)));
    col.mulAssign(P.expo); const vg = dot(c0, c0); col.mulAssign(mix(float(1), exp(vg.mul(-1.25)), P.vig));
    // grade: gentle split tone and saturation in linear light
    const l = lum(col); col.assign(max(mix(vec3(l), col, P.sat), 0)); col.mulAssign(mix(vec3(.94, 1.0, 1.07), vec3(1.03, 1.0, .965), smoothstep(.02, .6, l)));
    // display mapping, partly on luminance to keep hues in bright areas
    const pk = P.peak; const pc = gt(col, pk); const ln = max(lum(col), 1e-5); const lt = gt(vec3(ln), pk).x; const hue = col.mul(lt.div(ln)); const mx = max(hue.x, max(hue.y, hue.z)); const keep = mix(hue, vec3(lt), smoothstep(pk.mul(.8), pk.mul(3), mx).mul(.85)); const outc = mix(pc, min(keep, vec3(pk)), .42).toVar();
    outc.assign(outc.mul(P.fade).add(P.flash)); const o2 = max(outc, 0); const s = select(o2.lessThan(.0031308), o2.mul(12.92), pow(o2, vec3(1 / 2.4)).mul(1.055).sub(.055)).toVar(); s.addAssign(noise.sub(.5).mul(P.grain.mul(.010).add(1 / 255))); return vec4(s, 1);
  })());
}
export const sceneTarget = () => scene;
let first = true;
export function render(cam) {
  const r = G.renderer; r.setRenderTarget(scene); r.render(G.scene, cam);
  if (G.q.ssr) { r.setRenderTarget(hist); quads.hist.render(r); r.setRenderTarget(histB); quads.copy.render(r); }
  for (let i = 0; i < LV; i++) { const sw = i ? mips[i - 1].width : W, sh = i ? mips[i - 1].height : H; quads.dU[i].value.set(1 / sw, 1 / sh); r.setRenderTarget(mips[i]); quads.down[i].render(r); }
  r.autoClear = false; for (let i = LV - 2; i >= 0; i--) { quads.uU[i].value.set(1 / mips[i + 1].width, 1 / mips[i + 1].height); r.setRenderTarget(mips[i]); quads.up[i].render(r); } r.autoClear = true;
  r.setRenderTarget(null); quads.final.render(r);
}

// reads a few pixels of the smallest bloom level: catches drivers that render nothing or NaN
export async function probe() { try { const m = mips[LV - 1], d = await G.renderer.readRenderTargetPixelsAsync(m, 0, 0, Math.min(8, m.width), Math.min(8, m.height)); let ok = 0, bad = 0; for (let i = 0; i < d.length; i++) { if (i % 4 === 3) continue; const v = d instanceof Uint16Array ? THREE.DataUtils.fromHalfFloat(d[i]) : d[i]; if (!isFinite(v)) bad++; else if (v > 1e-4) ok++; } return bad === 0 && ok > 8; } catch (e) { return true; } }

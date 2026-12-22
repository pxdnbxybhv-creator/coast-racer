// Baked physically based sky, image based lighting, sun light with cascaded shadows, ocean.
import { THREE, T, G, U, MODES, f2h, worldUV, sunVis, loadTex, loadBin, upload } from './core.js';
import { CSMShadowNode } from '../vendor/csm/CSMShadowNode.js';
const { Fn, texture, vec2, vec3, vec4, float, atan, asin, sign, sqrt, abs, pow, mix, smoothstep, clamp, max, min, dot, normalize, positionWorld, positionLocal, positionGeometry, cameraPosition, reflect, exp, exp2, fract, floor, sin, cos, length, fog, varying, attribute, If, step, uniform } = T;
const PI = Math.PI;
const ph = () => { const t = new THREE.DataTexture(new Uint16Array(4), 1, 1, THREE.RGBAFormat, THREE.HalfFloatType); t.minFilter = t.magFilter = THREE.LinearFilter; t.wrapS = THREE.RepeatWrapping; t.needsUpdate = true; return t; };
const lutT = texture(ph()), panT = texture(ph()); lutT.mergeable = panT.mergeable = false; const cache = {};
export const skyDirUV = d => vec2(atan(d.z, d.x).div(2 * PI).add(.5), sign(d.y).mul(sqrt(abs(asin(clamp(d.y, -1, 1))).div(PI / 2))).add(1).mul(.5));
// smooth atmosphere only
export const skyLUT = d => lutT.sample(skyDirUV(d)).level(0).rgb.mul(U.skyScale);
const LM = Math.log2(1 + 64 / .02);
const pano = (d, wobble) => {
  const u = atan(d.z, d.x).div(2 * PI).add(.5), t = pow(max(asin(clamp(d.y, 0, 1)), 0).div(PI / 2), 1 / 1.55);
  let uv = vec2(u, clamp(t.oneMinus(), .001, .9985));
  if (wobble) { const n = texture(G.tex.noise, uv.mul(vec2(64, 20))).level(0).rg.add(texture(G.tex.noise, uv.mul(vec2(190, 60))).level(0).gb.mul(.6)).sub(.8); uv = uv.add(n.mul(vec2(.0011, .0038)).mul(smoothstep(0, .12, t)).mul(max(smoothstep(-.12, .12, d.z), smoothstep(.30, .42, d.y)))); }
  uv = vec2(uv.x, clamp(uv.y, .001, .9985));
  const c = exp2(panT.sample(vec2(uv.x, uv.y.mul(.5))).level(0).rgb.mul(LM)).sub(1).mul(.02); const a = panT.sample(vec2(uv.x, uv.y.mul(.5).add(.5))).level(0).r;
  return vec4(c.mul(U.skyScale), a.mul(smoothstep(-.004, .0005, d.y)));
};
const hash3 = p => fract(sin(dot(p, vec3(127.1, 311.7, 74.7))).mul(43758.5453));
export const skyFull = Fn(([d, disc]) => {
  const p = pano(d, true); const base = skyLUT(d).toVar();
  const cs = dot(d, U.sunDir);
  const night = U.night;
  // stars and moon
  const g = d.mul(210), c = floor(g), h = hash3(c); const st = smoothstep(.992, 1, h).mul(smoothstep(.45, .0, length(fract(g).sub(.5)))).mul(smoothstep(.02, .3, d.y)).mul(night).mul(fract(h.mul(917)).mul(1.8).add(.25));
  base.addAssign(vec3(.85, .92, 1).mul(st).mul(.32));
  const sunD = smoothstep(.99994, .999975, cs).mul(disc);
  const moonD = smoothstep(.99990, .99992, cs).mul(disc);
  base.addAssign(U.sunCol.mul(sunD).mul(130).mul(night.oneMinus()));
  base.addAssign(vec3(1, .95, .86).mul(moonD).mul(night).mul(texture(G.tex.noise, d.xz.mul(9)).level(0).r.mul(1.5).add(.5)).mul(3.2));
  base.addAssign(vec3(.10, .14, .22).mul(pow(max(cs, 0), 900)).mul(night).mul(disc).mul(1.4));
  return mix(base, p.rgb, p.a);
});
export async function loadSky(mode) { await prefetch(mode); lutT.value = cache[mode][0]; panT.value = cache[mode][1]; }
export async function prefetch(mode) {
  if (cache[mode]) return;
  const o = { srgb: false, mip: false, clamp: true, wrapS: THREE.RepeatWrapping, aniso: 1 };
  await Promise.all([loadTex('pano_' + mode, `sky_${mode}.webp`, o), loadBin('lut_' + mode, `sky_${mode}.bin`)]);
  const s = new Uint16Array(G.bin['lut_' + mode]), d = new Uint16Array(256 * 192 * 4); for (let i = 0; i < 256 * 192; i++) { d[i * 4] = s[i * 3]; d[i * 4 + 1] = s[i * 3 + 1]; d[i * 4 + 2] = s[i * 3 + 2]; d[i * 4 + 3] = 0x3c00; }
  const lutTex = new THREE.DataTexture(d, 256, 192, THREE.RGBAFormat, THREE.HalfFloatType); lutTex.wrapS = THREE.RepeatWrapping; lutTex.minFilter = lutTex.magFilter = THREE.LinearFilter; lutTex.needsUpdate = true; cache[mode] = [lutTex, G.tex['pano_' + mode]];
}
function setMode(mode) {
  const M = MODES[mode], a = M.az * PI / 180, e = M.el * PI / 180; G.mode = mode;
  U.sunDir.value.set(Math.cos(a) * Math.cos(e), Math.sin(e), Math.sin(a) * Math.cos(e)); U.sunCol.value.set(...M.E); U.skyScale.value = M.sky; U.night.value = M.night; U.lamp.value = M.lamp; U.fog.value = M.fog; U.visCh.value.set(+(M.ch == 0), +(M.ch == 1), +(M.ch == 2)); U.wet.value = M.wet; U.exposure.value = M.exp;
  G.scene.environmentIntensity = M.env; if (G.sun) { const L = G.sun; L.color.setRGB(...M.E.map(x => x / Math.max(...M.E))); L.intensity = Math.max(...M.E); L.position.copy(U.sunDir.value).multiplyScalar(300); }
}
// switch time of day without rebuilding materials
export async function applyMode(mode) { await loadSky(mode); upload(cache[mode][1]); setMode(mode); bakeEnv(); for (const m in cache) if (m !== mode) { cache[m][0].dispose(); cache[m][1].dispose(); delete cache[m]; delete G.tex['pano_' + m]; delete G.bin['lut_' + m]; } }
let bakeEnv = () => { };
// fixed-weight tent filter over hardware comparisons: soft shadow edges without per-pixel noise
const tentShadow = ({ depthTexture, shadowCoord, depthLayer }) => {
  const N = float(G.q.shadow), at = (x, y) => { let d = texture(depthTexture, vec2(x, y)); if (depthTexture.isArrayTexture) d = d.depth(depthLayer); return d.compare(shadowCoord.z); };
  const uv = shadowCoord.xy.mul(N).toVar(), b = floor(uv.add(.5)).toVar(), f = uv.add(.5).sub(b).toVar(), o = b.sub(.5);
  if (!G.q.ssr) { const w0 = float(3).sub(f.mul(2)).toVar(), w1 = f.mul(2).add(1).toVar(), p0 = o.add(float(2).sub(f).div(w0).sub(1)).div(N).toVar(), p1 = o.add(f.div(w1).add(1)).div(N).toVar(); return at(p0.x, p0.y).mul(w0.x.mul(w0.y)).add(at(p1.x, p0.y).mul(w1.x.mul(w0.y)), at(p0.x, p1.y).mul(w0.x.mul(w1.y)), at(p1.x, p1.y).mul(w1.x.mul(w1.y))).div(16); }
  const w0 = float(4).sub(f.mul(3)).toVar(), w2 = f.mul(3).add(1).toVar(), p0 = o.add(float(3).sub(f.mul(2)).div(w0).sub(2)).div(N).toVar(), p1 = o.add(f.add(3).div(7)).div(N).toVar(), p2 = o.add(f.div(w2).add(2)).div(N).toVar();
  const row = (y, w) => at(p0.x, y).mul(w0.x).add(at(p1.x, y).mul(7), at(p2.x, y).mul(w2.x)).mul(w); return row(p0.y, w0.y).add(row(p1.y, 7), row(p2.y, w2.y)).div(144);
};
export function buildSky(mode) {
  const { scene } = G; const M = MODES[mode];
  // dome
  const m = new THREE.MeshBasicNodeMaterial({ side: THREE.BackSide, depthWrite: false, depthTest: true, fog: false }); m.fog = false;
  const dir = varying(positionGeometry); m.colorNode = min(skyFull(normalize(dir), float(1)), vec3(900)); m.vertexNode = Fn(() => { const p = T.cameraProjectionMatrix.mul(vec4(T.cameraViewMatrix.mul(vec4(positionGeometry, 0)).xyz.mul(100), 1)); return vec4(p.xy, p.w.mul(.999999), p.w); })();
  const dome = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 5), m); dome.frustumCulled = false; dome.renderOrder = 5; dome.castShadow = dome.receiveShadow = false; scene.add(dome); G.dome = dome;
  // image based light from sky + ground/sea bounce
  const es = new THREE.Scene(), em = new THREE.MeshBasicNodeMaterial({ side: THREE.BackSide }); const d = normalize(varying(positionGeometry));
  const bounce = U.sunCol.mul(max(U.sunDir.y, .05)).mul(.32).add(skyLUT(vec3(0, 1, 0)).mul(1.6)); const gcol = mix(vec3(.10, .105, .09), vec3(.05, .055, .06), smoothstep(-.6, -.1, d.y)).mul(bounce);
  em.colorNode = mix(gcol, min(skyFull(d, float(0)), vec3(60)), smoothstep(-.05, .01, d.y)); es.add(new THREE.Mesh(new THREE.SphereGeometry(10, 48, 32), em));
  const pm = new THREE.PMREMGenerator(G.renderer); setMode(mode); bakeEnv = () => { const rt = pm.fromScene(es, 0, .1, 100, G.envRT ? { size: 512, renderTarget: G.envRT } : { size: 512 }); G.envRT = rt; scene.environment = rt.texture; }; bakeEnv();
  // aerial perspective towards the horizon colour
  const v = positionWorld.sub(cameraPosition), dist = length(v), hd = normalize(vec3(v.x, max(abs(v.y), dist.mul(.012)), v.z));
  const fc = min(skyLUT(hd), vec3(6)); scene.fogNode = fog(fc, exp(dist.mul(U.fog).mul(exp(max(positionWorld.y, 0).mul(-.0016))).negate()).oneMinus());
  // sun / moon
  const L = new THREE.DirectionalLight(0xffffff, 1); scene.add(L, L.target); G.sun = L; setMode(mode);
  L.castShadow = true; const S = G.q.shadow; L.shadow.mapSize.set(S, S); L.shadow.camera.near = 1; L.shadow.camera.far = 900; L.shadow.bias = -.00012; L.shadow.normalBias = .05; const cl = L.shadow.clone; L.shadow.clone = function () { const c = cl.call(this); c.filterNode = tentShadow; return c; };
  const csm = new CSMShadowNode(L, { cascades: G.q.cascades, maxFar: G.q.shadowFar, mode: 'custom', lightMargin: 160, customSplitsCallback: (n, near, far, br) => { const r = n === 3 ? [.075, .30, 1] : [.16, 1]; for (const x of r) br.push(x); } }); csm.fade = true; G.csm = csm;
  L.shadow.shadowNode = csm.rgb.mul(sunVis(positionWorld));
}
// ---------- ocean ----------
export function buildOcean() {
  const R = 72, A = 128, p = [], ix = []; for (let r = 0; r <= R; r++) { const rad = r == 0 ? 0 : 1.2 * Math.pow(1.158, r - 1) ; for (let a = 0; a < A; a++) { const t = a / A * 2 * PI + (r % 2) * PI / A; p.push(Math.cos(t) * rad, 0, Math.sin(t) * rad); } }
  for (let r = 0; r < R; r++) for (let a = 0; a < A; a++) { const b = (a + 1) % A, i = r * A + a, j = r * A + b, k = i + A, l = j + A; ix.push(i, j, k, j, l, k); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(ix);
  const m = new THREE.MeshBasicNodeMaterial({ transparent: true, side: THREE.DoubleSide }); m.blending = THREE.CustomBlending; m.blendSrc = THREE.SrcAlphaFactor; m.blendDst = THREE.OneMinusSrcAlphaFactor; m.blendSrcAlpha = THREE.ZeroFactor; m.blendDstAlpha = THREE.OneFactor;
  const t = U.time; const wp = positionLocal.add(vec3(cameraPosition.x, 0, cameraPosition.z));
  const wave = (q, dx, dz, k, a, s) => sin(q.x.mul(dx).add(q.z.mul(dz)).mul(k).add(t.mul(s))).mul(a);
  const disp = wave(wp, .8, .6, .21, .16, 1.3).add(wave(wp, .35, .94, .37, .09, 1.9)).add(wave(wp, -.5, .87, .11, .2, .9));
  m.positionNode = vec3(wp.x, disp.mul(smoothstep(600, 60, length(positionLocal.xz))), wp.z);
  m.colorNode = Fn(() => {
    const P = positionWorld, V = P.sub(cameraPosition), dist = length(V), v = V.div(dist); const w1 = G.tex.water1, w2 = G.tex.water2; const x = P.xz;
    const s = (tex, sc, dx, dy) => texture(tex, x.div(sc).add(vec2(dx, dy).mul(t))).rg.sub(.5).mul(2);
    const far = smoothstep(150, 2600, dist); const near = smoothstep(260, 20, dist);
    const n = s(w1, 97, .012, .007).mul(.55).add(s(w1, 41, -.010, .021).mul(.6)).add(s(w2, 13.7, .05, .03).mul(near.mul(.5).add(.25))).add(s(w2, 4.3, -.07, .06).mul(near.mul(.45))).toVar(); n.mulAssign(mix(float(.34), float(.12), far));
    const N = normalize(vec3(n.x, 1, n.y)); const h = texture(G.tex.height, worldUV(P)).level(0).r; const inside = step(abs(P.x), 1530).mul(step(abs(P.z), 1530)); const depth = mix(float(26), h.negate(), inside).add(disp.mul(.0));
    const r = reflect(v, N).toVar(); r.y.assign(abs(r.y).add(.012)); const rn = normalize(r); const F = pow(max(dot(N, v.negate()), 0).oneMinus(), 5).mul(.97).add(.021).mul(mix(float(1), float(.72), far));
    const pn = pano(rn, false); const sky = min(mix(skyLUT(rn), pn.rgb, pn.a), vec3(14));
    const vis = sunVis(P.add(vec3(0, .5, 0)));
    // sun glitter
    const H = normalize(U.sunDir.sub(v)); const rough = mix(float(.10), float(.23), far); const a2 = rough.mul(rough).mul(rough).mul(rough); const nh = max(dot(N, H), 0); const dd = nh.mul(nh).mul(a2.sub(1)).add(1); const D = a2.div(dd.mul(dd).mul(PI)); const Fs = pow(max(dot(H, v.negate()), 0).oneMinus(), 5).mul(.98).add(.02);
    const spec = U.sunCol.mul(D).mul(Fs).mul(.25).div(max(U.sunDir.y, .1)).mul(max(U.sunDir.y, 0)).mul(vis).mul(3.2);
    const irr = U.sunCol.mul(max(U.sunDir.y, 0)).mul(vis).add(skyLUT(vec3(0, 1, 0)).mul(3.1)).div(PI);
    const deep = vec3(.012, .062, .082), shal = vec3(.09, .34, .33); const body = mix(shal, deep, smoothstep(.2, 7.5, depth)); const sss = vec3(.02, .16, .14).mul(max(n.x.mul(U.sunDir.x).add(n.y.mul(U.sunDir.z)), 0)).mul(3);
    const col = body.add(sss).mul(irr).mul(F.oneMinus()).add(sky.mul(F)).add(min(spec, vec3(40))).toVar();
    // foam: breaking bands near the shore + whitecaps
    const nz = texture(G.tex.noise, x.div(9).add(vec2(.02, .01).mul(t))).r, nz2 = texture(G.tex.noise, x.div(31).sub(vec2(.01, .02).mul(t))).g; const band = sin(depth.mul(3.4).add(t.mul(.9)).add(nz2.mul(7))).mul(.5).add(.5); const foam = smoothstep(1.5, .05, depth).mul(smoothstep(.35, .95, band.mul(nz.mul(1.3).add(.35)))).add(smoothstep(.28, .0, depth).mul(smoothstep(.3, .7, nz))).mul(inside);
    const caps = smoothstep(.70, .86, nz2.mul(.55).add(nz.mul(.45))).mul(.35).mul(smoothstep(900, 100, dist)); col.assign(mix(col, irr.mul(.85), clamp(foam.add(caps), 0, .92)));
    return vec4(col, mix(float(1), smoothstep(-.05, .9, depth), inside));
  })();
  const o = new THREE.Mesh(g, m); o.frustumCulled = false; o.renderOrder = 8; G.scene.add(o); G.ocean = o; return o;
}

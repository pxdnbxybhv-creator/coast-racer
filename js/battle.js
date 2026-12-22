// Rivalry: rams, bodywork, knock-outs, rivals that strike back, slipstream and the nitro tank. Pure logic, no rendering.
import { TR } from './track.js'; import { clampN, lerp } from './core.js';
import { lineAt, line, knock } from './physics.js'; import { outline, motion, overlap, resolve } from './contact.js';
export const B = { lvl: 1, diff: 1, t: 0, ev: [], touch: [], draft: 0, drift: 0, src: '' };
const pair = new Map(), TANK = 4.2, R = Math.random; const wrapD = d => d > TR.L / 2 ? d - TR.L : d < -TR.L / 2 ? d + TR.L : d; const emit = (type, o) => B.ev.push({ type, ...o });
export function init(cars, lvl, diff) { B.lvl = lvl; B.diff = diff; B.t = 0; B.ev.length = B.touch.length = 0; B.draft = B.drift = 0; pair.clear(); for (const c of cars) Object.assign(c, { arm: 100, nit: c.ai ? .2 + R() * .4 : .4, boost: 0, boostT: 0, cool: 0, held: 0, mad: 0, kos: 0, daze: 0, lastT: -9, lastBy: null, immune: 0, atk: 0, atkT: 0, cd: 2 + R() * 3, warn: 0, strike: 0, cmdL: null, block: 0, downed: 0, was: 0 }); }
const gain = (c, v) => { c.nit = Math.min(1, c.nit + v); };
// ---------- touching cars ----------
export function contacts(cars, h) {
  const n = cars.length; for (const c of cars) c.fresh = 0; for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) {
    const a = cars[i], b = cars[j], dx = b.x - a.x, dz = b.z - a.z; if (dx * dx + dz * dz > 24) continue; for (const c of [a, b]) if (!c.fresh) { outline(c); motion(c); c.fresh = 1; } const k = overlap(a, b); if (!k) continue;
    const key = i * 16 + j, last = pair.get(key) ?? -9; pair.set(key, B.t); const pa = a.wx * k.nx + a.wz * k.nz, pb = -(b.wx * k.nx + b.wz * k.nz); const A = pa > pb ? a : b, V = A === a ? b : a; const light = c => c === A ? (A.boost ? .62 : .9) : (A.boost ? 1.3 : A.ai ? 1 : 1.12); const spin0 = V.w; const vn = resolve(a, b, k, h, light(a), light(b));
    if (!a.ai || !b.ai) { const v = Math.hypot(b.wx - a.wx, b.wz - a.wz); B.touch.push({ x: k.x, z: k.z, y: a.y, nx: k.nx, nz: k.nz, v, wx: (a.wx + b.wx) / 2, wz: (a.wz + b.wz) / 2 }); }
    if (B.t - last > .16 && vn > .8) hit(A, V, vn, k, A === a ? 1 : -1); B.t === last || (a.atk = a.atk === 2 ? 3 : a.atk, b.atk = b.atk === 2 ? 3 : b.atk);
  }
}
function hit(A, V, vn, k, sg) {
  const C = Math.cos(V.h), S = Math.sin(V.h), f = C * (k.x - V.x) + S * (k.z - V.z), side = Math.abs(-S * k.nx + C * k.nz); const pit = f < -.8 && side > .5, pinned = Math.abs(V.l) > 7.2; const mine = !A.ai || !V.ai; let dmg = B.lvl ? Math.min(A.boost ? 100 : 78, 7.4 * Math.max(0, vn - .5) * (A.boost ? 1.45 : 1) * (side > .6 ? 1.7 : 1) * (pit ? 1.3 : 1) * (pinned ? 1.4 : 1)) * (mine ? 1 : .22) * (V.ai ? 1 : [0, .62, .85][B.lvl]) : 0; if (V.immune > B.t) dmg *= .3;
  V.arm -= dmg; if (B.lvl) A.arm = Math.max(12, A.arm - dmg * .22); V.lastT = B.t; V.lastBy = A; if (pit && V.ai) V.yr += Math.sign(V.yr || 1) * Math.min(1.2, vn * .16); gain(A, B.lvl ? clampN(vn * .016, .015, .14) : 0); if (V.ai && !A.ai) { V.mad = Math.min(1, V.mad + .16 + vn * .045); gain(V, .08); } if (!V.ai && A.ai) A.mad = Math.max(0, A.mad - .25);
  emit('hit', { a: A, b: V, vn, dmg, x: k.x, z: k.z, nx: k.nx * sg, nz: k.nz * sg, pit, nit: clampN(vn * .016, .015, .14) }); if (B.lvl && V.arm <= 0) out(V, A, 'hit'); else if (V.ai && !V.loose && (Math.abs(V.yr) > 3.4 || Math.abs(V.lv) > 11)) { if (B.lvl && !A.ai) out(V, A, 'hit'); else knock(V); }
}
export function out(c, by, how) { // knocked out: a rival spins off, the player loses grip for a moment
  if (c.immune > B.t && c.downed) return; c.downed = 1; if (c.ai) { c.arm = 0; const d = Math.sign(c.yr || c.lv || R() - .5) || 1; knock(c); c.r = clampN(c.r + d * (1.5 + R() * 1.3), -4.4, 4.4); c.vx *= .86; c.immune = B.t + 7; } else { c.arm = 60; c.daze = 1.3; c.r += Math.sign(c.r || 1) * .8; c.immune = B.t + 5; c.downed = 0; }
  if (by && by !== c) { by.kos++; gain(by, .35); if (!c.ai) by.mad = 0; } emit('out', { a: by, b: c, how });
}
function wall(c, me) { const vn = c.wallHit; c.wallHit = 0; const mine = !c.ai || c.lastBy === me && B.t - c.lastT < 1.8; emit('wall', { b: c, vn, mine }); if (!B.lvl) return; const d = Math.max(0, vn - 2.5) * 3.2; if (c.ai) { if (c.loose) return; c.arm -= d * (mine ? 2.2 : .5); if (mine && c.arm <= 0) out(c, me, 'wall'); else c.arm = Math.max(5, c.arm); } else { c.arm = Math.max(14, c.arm - d * .6); if (d > 2) c.lastT = B.t; } }
// ---------- nitro ----------
export function nitro(c, want, dt, on) {
  if (c.boost) { c.nit -= dt / TANK; c.boostT += dt; if (!want || c.nit <= 0 || !on) { c.boost = 0; c.nit = Math.max(0, c.nit); c.cool = .2; emit('boost', { b: c, on: false }); } } else { c.cool -= dt; if (want && on && !c.held && c.nit > .06 && c.cool <= 0) { c.boost = 1; c.boostT = 0; emit('boost', { b: c, on: true }); } } c.held = want;
}
// ---------- rivals' intentions ----------
function mind(c, me, dt, go) {
  c.cd -= dt; c.mad = Math.max(0, c.mad - dt * .025); if (c.loose) { c.atk = 0; c.cmdL = null; c.strike = 0; c.warn = 0; c.boost = 0; return; } if (c.downed) { c.downed = 0; c.arm = 70; c.cd = 4; } gain(c, dt * (.030 + .010 * B.diff)); const d = wrapD(me.s - c.s), dl = me.l - c.l; const ahead = lineAt(c.s + c.v * 1.5, line.v), L = B.lvl;
  if (c.boost) { c.nit -= dt / 3.4; c.boostT += dt; if (c.nit <= 0 || lineAt(c.s + c.v * .9, line.v) * c.skill < c.v + 1) { c.boost = 0; c.nit = Math.max(0, c.nit); } } else if (go && c.nit > .5 && c.v > 24 && ahead * c.skill > c.v + 7 && (d > 4 && d < 130 || d < 1 && d > -26 || c.mad > .5) && R() < dt * (.35 + .35 * B.diff + c.mad)) { c.boost = 1; c.boostT = 0; }
  if (!L || !go) { c.cmdL = null; c.strike = 0; return; } if (c.atk === 1) { c.atkT += dt; c.warn = 1; c.cmdL = c.l0 - Math.sign(dl) * .7; if (c.atkT > .40) { c.atk = 2; c.atkT = 0; } if (Math.abs(d) > 6.5) c.atk = 3; }
  else if (c.atk === 2) { c.atkT += dt; c.warn = 1; c.strike = 1; c.cmdL = me.l + Math.sign(dl) * .5; if (c.atkT > .8 || Math.abs(d) > 5.6) c.atk = 3; } if (c.atk === 3) { c.atk = 0; c.strike = 0; c.cmdL = null; c.warn = 0; c.cd = (3 + R() * 4) / (L > 1 ? 1.7 : 1); }
  if (!c.atk && c.cd <= 0 && !me.daze && c.v > 17 && Math.abs(d) < 4.4 && Math.abs(dl) > 1.9 && Math.abs(dl) < 4.6 && R() < dt * ((L > 1 ? .9 : .35) + .2 * B.diff + 1.4 * c.mad)) { c.atk = 1; c.atkT = 0; c.l0 = c.l; c.block = 0; }
  if (!c.atk) { if (c.block > 0) { c.block -= dt; c.cmdL = clampN(me.l, -4.6, 4.6); if (c.block <= 0 || d > -3.5) { c.block = 0; c.cmdL = null; c.cd = Math.max(c.cd, 3); } } else if (c.cd <= 0 && d < -7 && d > -30 && me.speed > c.v + 2.5 && Math.abs(lineAt(c.s + 20, line.k)) < .006 && R() < dt * ((L > 1 ? .8 : .3) + c.mad)) c.block = 1.5; }
}
// ---------- once per frame ----------
export function tick(cars, me, dt, go) {
  B.t += dt; for (const c of cars) { if (c.wallHit) wall(c, me); if (c.daze > 0) c.daze = Math.max(0, c.daze - dt); if (B.t - c.lastT > 4 && c.arm > 0) c.arm = Math.min(100, c.arm + dt * (c.ai ? 3 : 7)); if (c.ai) mind(c, me, dt, go); }
  // slipstream, slides and close passes fill the player's tank
  let dr = 0; for (const q of cars) { if (q === me) continue; const d = wrapD(q.s - me.s), dl = Math.abs(q.l - me.l); if (d > 4 && d < 30 && dl < 1.9 && me.speed > 25 && !q.loose) dr = Math.max(dr, (1 - (d - 4) / 30) * (1 - dl / 2.6)); const w = Math.sign(d); if (q.was > 0 && w < 0 && dl < 2.9 && Math.abs(d) < 20 && me.speed - q.speed > 3 && go) { gain(me, .05); emit('pass', { b: q }); } q.was = w; }
  B.draft = go ? lerp(B.draft, dr, Math.min(1, dt * 5)) : 0; const sl = go && me.speed > 14 && me.surf < .5 && me.vx > 5 ? clampN((Math.abs(Math.atan2(me.vy, me.vx)) - .14) * 4, 0, 1) : 0; B.drift = lerp(B.drift, sl, Math.min(1, dt * 8)); if (go && !me.boost) { gain(me, dt * (.014 + .085 * B.draft + .16 * B.drift)); } else if (go) gain(me, dt * .04 * B.draft); B.src = B.drift > .25 ? '漂移充能' : B.draft > .3 ? '尾流充能' : '';
}

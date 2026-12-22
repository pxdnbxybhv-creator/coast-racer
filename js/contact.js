// Contact between cars and with the barriers. Bodies are convex outlines that yield for a few
// hundredths of a second instead of stopping dead: a spring-damper impulse at the touching point,
// with friction and spin, shared by the player, rivals on their line and rivals that lost control.
import { clampN } from './core.js';
export const MASS = 1380, IZ = 2050, WALL_AT = 9.02;
const OUT = [[2.40, .60], [2.02, .97], [-1.55, 1.0], [-1.93, .78], [-1.93, -.78], [-1.55, -1.0], [2.02, -.97], [2.40, -.60]], NV = OUT.length; // forward, right
export const outline = c => { const C = Math.cos(c.h), S = Math.sin(c.h), p = c.poly ??= new Float64Array(NV * 2); for (let i = 0; i < NV; i++) { const [f, r] = OUT[i]; p[i * 2] = c.x + C * f - S * r; p[i * 2 + 1] = c.z + S * f + C * r; } return p; };
// world velocity of the centre and yaw rate, whatever way the car is being simulated
export function motion(c) {
  if (c.ai && !c.loose) { c.wx = c.tx * c.v - c.tz * c.lv; c.wz = c.tz * c.v + c.tx * c.lv; c.w = c.yr + c.v * (c.cur || 0); }
  else { const C = Math.cos(c.h), S = Math.sin(c.h); c.wx = C * c.vx - S * c.vy; c.wz = S * c.vx + C * c.vy; c.w = c.r; }
}
// impulse (jx, jz) at offset (rx, rz) from the centre; also rocks the body on its springs
export function impulse(c, jx, jz, rx, rz, inertia) {
  const dx = jx / MASS, dz = jz / MASS, dw = (rx * jz - rz * jx) / inertia; const C = Math.cos(c.h), S = Math.sin(c.h), df = C * dx + S * dz, dr = -S * dx + C * dz;
  if (c.ai && !c.loose) { c.v = Math.max(0, c.v + c.tx * dx + c.tz * dz); c.lv += -c.tz * dx + c.tx * dz; c.yr += dw; } else { c.vx += df; c.vy += dr; c.r += dw; }
  c.bpv = clampN(c.bpv - df * .11, -1.1, 1.1); c.brv = clampN(c.brv - dr * .13, -1.3, 1.3); c.bhv += (Math.abs(df) + Math.abs(dr)) * .012; c.wx += dx; c.wz += dz; c.w += dw;
}
const shift = (c, dx, dz) => { c.x += dx; c.z += dz; if (c.ai && !c.loose) { c.s += c.tx * dx + c.tz * dz; c.l += -c.tz * dx + c.tx * dz; } };
// separating axis test between two outlines -> normal from a to b, depth, touching point
const res = { nx: 0, nz: 0, pen: 0, x: 0, z: 0 };
function inside(p, q, i) { let m = 1e9; const x = q[i * 2], z = q[i * 2 + 1]; for (let k = 0; k < NV; k++) { const j = (k + 1) % NV; const ex = p[j * 2] - p[k * 2], ez = p[j * 2 + 1] - p[k * 2 + 1], l = Math.hypot(ex, ez); const d = -((x - p[k * 2]) * ez - (z - p[k * 2 + 1]) * ex) / l; const s = d * WIND; if (s <= 0) return 0; if (s < m) m = s; } return m; }
const WIND = (() => { let a = 0; for (let i = 0; i < NV; i++) { const [x, y] = OUT[i], [u, v] = OUT[(i + 1) % NV]; a += x * v - u * y; } return a > 0 ? 1 : -1; })();
export function overlap(a, b) {
  const p = a.poly, q = b.poly; let best = -1e9, nx = 0, nz = 0;
  for (let w = 0; w < 2; w++) { const A = w ? q : p, B = w ? p : q; for (let k = 0; k < NV; k++) { const j = (k + 1) % NV; let ex = A[j * 2] - A[k * 2], ez = A[j * 2 + 1] - A[k * 2 + 1]; const l = Math.hypot(ex, ez), mx = ez / l * WIND, mz = -ex / l * WIND; let lo = 1e9; for (let i = 0; i < NV; i++) { const d = (B[i * 2] - A[k * 2]) * mx + (B[i * 2 + 1] - A[k * 2 + 1]) * mz; if (d < lo) lo = d; } if (lo >= 0) return null; if (lo > best) { best = lo; nx = w ? -mx : mx; nz = w ? -mz : mz; } } }
  let W = 0, x = 0, z = 0; for (let i = 0; i < NV; i++) { let d = inside(p, q, i); if (d > 0) { W += d; x += q[i * 2] * d; z += q[i * 2 + 1] * d; } d = inside(q, p, i); if (d > 0) { W += d; x += p[i * 2] * d; z += p[i * 2 + 1] * d; } }
  if (W > 0) { x /= W; z /= W; } else { x = (a.x + b.x) / 2; z = (a.z + b.z) / 2; } res.nx = nx; res.nz = nz; res.pen = -best; res.x = x; res.z = z; return res;
}
const give = (pen, h, a, b) => 1 - Math.pow(1 - clampN(a + pen * b, 0, .96), h * 120);
// resolves one touching pair for a time step h; ka, kb scale how much each car is moved. Returns the closing speed.
export function resolve(a, b, k, h, ka = 1, kb = 1) {
  const { nx, nz, pen, x, z } = k; const ax = x - a.x, az = z - a.z, bx = x - b.x, bz = z - b.z; const rvx = b.wx - b.w * bz - a.wx + a.w * az, rvz = b.wz + b.w * bx - a.wz - a.w * ax; const vn = rvx * nx + rvz * nz; const Ia = IZ * 1.9, Ib = IZ * 1.9; const can = ax * nz - az * nx, cbn = bx * nz - bz * nx; const kn = ka / MASS + kb / MASS + ka * can * can / Ia + kb * cbn * cbn / Ib; const f = give(pen, h, .22, 4.2);
  const J = Math.max(0, (-vn * f + 760 * Math.max(0, pen - .01) * h) / kn); const tx = -nz, tz = nx, vt = rvx * tx + rvz * tz; const cat = ax * tz - az * tx, cbt = bx * tz - bz * tx, kt = ka / MASS + kb / MASS + ka * cat * cat / Ia + kb * cbt * cbt / Ib; const Jt = clampN(-vt * f / kt, -.26 * J, .26 * J); const jx = nx * J + tx * Jt, jz = nz * J + tz * Jt;
  impulse(a, -jx * ka, -jz * ka, ax, az, Ia); impulse(b, jx * kb, jz * kb, bx, bz, Ib); if (pen > .20) { const e = (pen - .20) * .55, s = ka + kb; shift(a, -nx * e * ka / s, -nz * e * ka / s); shift(b, nx * e * kb / s, nz * e * kb / s); } return -vn;
}
// barrier: the outline is tested corner by corner, so a nose or a tail can touch on its own
export function barrier(c, h) {
  c.scrape = 0; c.wallT = (c.wallT ?? 9) + h; if (Math.abs(c.l) < WALL_AT - 2.7) return 0; const p = outline(c), sg = Math.sign(c.l), rx = -c.tz * sg, rz = c.tx * sg; const a = Math.abs(c.l); let W = 0, x = 0, z = 0, pen = 0; for (let i = 0; i < NV; i++) { const d = a + (p[i * 2] - c.x) * rx + (p[i * 2 + 1] - c.z) * rz - WALL_AT; if (d > 0) { W += d; x += p[i * 2] * d; z += p[i * 2 + 1] * d; if (d > pen) pen = d; } } if (!W) return 0;
  x = x / W - c.x; z = z / W - c.z; motion(c); const nx = -rx, nz = -rz, I = IZ * (c.ai ? 1.6 : 3.2); const vx = c.wx - c.w * z, vz = c.wz + c.w * x, vn = vx * nx + vz * nz, tx = c.tx, tz = c.tz, vt = vx * tx + vz * tz; const cn = x * nz - z * nx, ct = x * tz - z * tx, kn = 1 / MASS + cn * cn / I, kt = 1 / MASS + ct * ct / I; const f = give(pen, h, .13, 4.2); const J = Math.max(0, (-vn * f + 520 * pen * h) / kn), Jt = clampN(-vt * f / kt, -.20 * J, .20 * J); impulse(c, nx * J + tx * Jt, nz * J + tz * Jt, x, z, I); if (pen > .22) { c.x += nx * (pen - .22) * .8; c.z += nz * (pen - .22) * .8; }
  const fresh = c.wallT > .14, hit = -vn; c.wallT = 0; c.scrape = clampN(Math.abs(vt) / 30, 0, 1) * clampN(.35 + pen * 6, 0, 1); c.hx = c.x + x; c.hz = c.z + z; if (fresh && hit > 1) { c.hitL = sg; c.wallHit = Math.max(c.wallHit || 0, hit); } return hit;
}

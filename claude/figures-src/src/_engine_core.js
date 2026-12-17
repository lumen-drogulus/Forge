/* =========================================================
   Vector helpers
   ========================================================= */
const D2R = Math.PI / 180;
const add = (a, b) => [a[0] + b[0], a[1] + b[1]];
const sub = (a, b) => [a[0] - b[0], a[1] - b[1]];
const mul = (a, s) => [a[0] * s, a[1] * s];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1];
const len = a => Math.hypot(a[0], a[1]);
const nrm = a => { const l = len(a) || 1; return [a[0] / l, a[1] / l]; };
const lerp = (a, b, t) => a + (b - a) * t;
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
// angle in degrees: 0 = up, 90 = forward (right), 180 = down
const dir = deg => [Math.sin(deg * D2R), -Math.cos(deg * D2R)];
const rot = (v, th) => [v[0] * Math.cos(th) - v[1] * Math.sin(th), v[0] * Math.sin(th) + v[1] * Math.cos(th)];
const r1 = n => Math.round(n * 100) / 100;
const P = p => r1(p[0]) + " " + r1(p[1]);
const cross = (a, b) => a[0] * b[1] - a[1] * b[0];

const EASE = {
  lin: t => t,
  inOut: t => 0.5 - 0.5 * Math.cos(Math.PI * t),
  out: t => 1 - Math.pow(1 - t, 2.2),
  in: t => Math.pow(t, 1.8),
};

function lerpObj(a, b, t) {
  if (typeof a === "number") return lerp(a, b, t);
  if (Array.isArray(a)) return a.map((v, i) => lerpObj(v, b[i], t));
  if (a && typeof a === "object") { const o = {}; for (const k in a) o[k] = (k in b) ? lerpObj(a[k], b[k], t) : a[k]; return o; }
  return a;
}

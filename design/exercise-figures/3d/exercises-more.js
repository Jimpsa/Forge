// The rest of the exercise library for the stick figures. Same rig and technique-first approach as
// exercises3d.js, written compactly: each exercise gives its key positions (computed from the body,
// e.g. "hands under the shoulders", "bar over mid-foot"), its equipment and the muscles that work.
import * as THREE from 'three';
import { SEG, barbell, box, dumbbell } from './figure3d.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const deg = (d) => (d * Math.PI) / 180;
const ease = (x) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
function lerp(a, b, k) {
  if (typeof a === 'number') return a + (b - a) * k;
  if (a instanceof THREE.Vector3) return a.clone().lerp(b, k);
  if (Array.isArray(a)) return a.map((x, i) => lerp(x, b[i], k));
  if (a && typeof a === 'object') { const o = {}; for (const key in a) o[key] = b && key in b ? lerp(a[key], b[key], k) : a[key]; return o; }
  return k < 0.5 ? a : b;
}
function timeline(phases) {
  const total = phases.reduce((s, p) => s + p[0], 0);
  return (t) => { let x = (t % 1) * total; for (const [d, a, b] of phases) { if (x <= d) return lerp(a, b, ease(d ? x / d : 1)); x -= d; } const l = phases.at(-1); return lerp(l[1], l[2], 1); };
}
function bisect(f, lo, hi, n = 36) { let a = lo, b = hi, fa = f(a); for (let i = 0; i < n; i++) { const m = (a + b) / 2, fm = f(m); if (Math.sign(fm) === Math.sign(fa)) { a = m; fa = fm; } else b = m; } return (a + b) / 2; }

const ARM = SEG.upper + SEG.fore + SEG.grip; // shoulder → middle of the grip, arm straight
const SH = SEG.shoulderHalf;
const MID = 0.075;
const UP = [V(0, 1, 0), V(0, 1, 0)], DOWN = [V(0, -1, 0), V(0, -1, 0)], FWD = [V(1, 0, 0), V(1, 0, 0)];
const pair = (a, b = a) => [a, b];
const zpair = (v, z) => [v.clone().setZ(z), v.clone().setZ(-z)];

/** Standing, feet hip-width, arms hanging. */
const STAND = (o = {}) => ({ pelvis: V(0, 0.945, 0), pelvisLean: 0, lumbar: 0, thorax: 0, head: 0, ankles: [V(0, 0.07, 0.12), V(0, 0.07, -0.12)], toeOut: deg(10),
  elbowPole: [V(-1, -0.2, 0.25), V(-1, -0.2, -0.25)], handDir: DOWN, hands: [V(0.02, 0.86, 0.22), V(0.02, 0.86, -0.22)], ...o });
/** Trunk lean helper: all three segments leaning the same way. */
const lean = (a, o = {}) => ({ pelvisLean: a, lumbar: a, thorax: a, head: a * 0.6, ...o });
/** Shoulders of a pose: centre, left (+z), right (−z). */
function shoulders(fig, p) { const r = fig.pose({ ...p, hands: p.hands ?? [V(), V()] }); const c = r.shoulderC; return { C: c, L: c.clone().add(V(0, 0, SH)), R: c.clone().add(V(0, 0, -SH)), ref: r }; }
/** Set both hands with a function of each shoulder (side: 1 left, −1 right). */
function hands(fig, p, fn) { const S = shoulders(fig, p); return { ...p, hands: [fn(S.L, 1, S), fn(S.R, -1, S)] }; }
const toward = (from, dir, len) => from.clone().add(dir.clone().normalize().multiplyScalar(len));
/** Hands hanging straight down from the shoulders (a little in front). */
const hang = (fig, p, dz = 0.03, f = 0.99) => hands(fig, p, (s, side) => toward(s, V(0.04, -1, side * dz), ARM * f));

// ---------------- equipment ----------------
function kb(scene) { const g = new THREE.Group(); g.userData.kind = 'kb'; scene.add(g); return g; }
function line(scene, o = {}) { const g = new THREE.Object3D(); g.userData = { kind: 'line', a: V(), b: V(), ...o }; scene.add(g); return g; }
function wheel(scene) { const g = new THREE.Object3D(); g.userData.kind = 'wheel'; scene.add(g); return g; }
function pulley(scene, at) { const g = new THREE.Object3D(); g.userData.kind = 'pulley'; g.position.copy(at); scene.add(g); return g; }
const grips = (fig) => fig.L.grip.clone().add(fig.R.grip).multiplyScalar(0.5);
/** A cable from a pulley to the middle of the hands (or one hand / an ankle). */
function cable(scene, at, to = (fig) => grips(fig)) { pulley(scene, at); const l = line(scene); return (fig) => { l.userData.a.copy(at); l.userData.b.copy(to(fig)); }; }
/** A band from an anchor to the hands. */
function band(scene, anchor, to = (fig) => grips(fig)) { const l = line(scene, { band: true, front: true }); return (fig) => { l.userData.a.copy(typeof anchor === 'function' ? anchor(fig) : anchor); l.userData.b.copy(to(fig)); }; }

/** Build an exercise from key positions. `keys` (fig) → poses; plays them in order and back (or as a loop). */
function make({ muscles, view = 'side', keys, equip = () => () => {}, loop = false, tempo }) {
  return (scene, fig) => {
    const ks = keys(fig);
    const update = equip(scene, fig);
    const seg = tempo ?? (ks.length === 2 ? [0.3, 1.0, 0.2, 1.1, 0.2] : null);
    let phases;
    if (seg) phases = [[seg[0], ks[0], ks[0]], [seg[1], ks[0], ks[1]], [seg[2], ks[1], ks[1]], [seg[3], ks[1], ks[0]], [seg[4], ks[0], ks[0]]];
    else if (loop) phases = ks.map((k, i) => [0.8, k, ks[(i + 1) % ks.length]]);
    else { phases = [[0.3, ks[0], ks[0]]]; for (let i = 0; i < ks.length - 1; i++) phases.push([0.75, ks[i], ks[i + 1]]); phases.push([0.3, ks.at(-1), ks.at(-1)]); for (let i = ks.length - 1; i > 0; i--) phases.push([0.7, ks[i], ks[i - 1]]); }
    // Hands: if they stay put in the world (bar, floor, bench) keep them there; otherwise move them with the body
    // (relative to the shoulders) so arms never stretch past their length mid-movement.
    const fixedH = [0, 1].map((i) => ks.every((k) => k.hands[i].distanceTo(ks[0].hands[i]) < 0.005));
    const fixed = fixedH[0] && fixedH[1];
    if (!fixed) for (const k of ks) { const S = shoulders(fig, k); k._rel = [k.hands[0].clone().sub(S.L), k.hands[1].clone().sub(S.R)]; }
    const tl = timeline(phases.map(([d, a, b]) => [d, a, b]));
    return { muscles, view, cam: { pos: V(1.2, 1.1, 3.4), look: V(0, 0.8, 0) }, frame(t) {
      const p = tl(t);
      if (!fixed && p._rel) { const S = shoulders(fig, p); p.hands = [S.L.clone().add(p._rel[0]), S.R.clone().add(p._rel[1])].map((h, i) => { if (fixedH[i]) return ks[0].hands[i].clone(); const s0 = i ? S.R : S.L; const d = h.clone().sub(s0); return d.length() > ARM * 0.995 ? s0.clone().add(d.setLength(ARM * 0.995)) : h; }); }
      fig.pose(p); fig.scene.updateMatrixWorld(true); update(fig, p); } };
  };
}
// equipment that follows the hands
const withBar = (opts = {}) => (scene) => { const b = barbell(scene, { plates: opts.plates ?? 1, len: opts.len ?? 1.8 }); return (fig) => b.position.copy(grips(fig)); };
const withDBs = (scene) => { const d = [dumbbell(scene), dumbbell(scene)]; return (fig) => { d[0].position.copy(fig.L.grip); d[1].position.copy(fig.R.grip); }; };
const withDB = (scene) => { const d = dumbbell(scene); return (fig) => d.position.copy(grips(fig)); };
const withDBLeft = (scene) => { const d = dumbbell(scene); return (fig) => d.position.copy(fig.L.grip); };
const withKB = (scene) => { const k = kb(scene); return (fig) => k.position.copy(grips(fig)); };
const withKBLeft = (scene) => { const k = kb(scene); return (fig) => k.position.copy(fig.L.grip); };
const withKBs = (scene) => { const k = [kb(scene), kb(scene)]; return (fig) => { k[0].position.copy(fig.L.grip); k[1].position.copy(fig.R.grip); }; };
const all = (...fs) => (scene, fig) => { const us = fs.map((f) => f(scene, fig)); return (fig2, p) => us.forEach((u) => u(fig2, p)); };
const boxes = (...list) => (scene) => { for (const [w, h, d, x, y, z, rz] of list) { const m = box(scene, w, h, d, x, y, z); if (rz) m.rotation.z = rz; } return () => {}; };

export const MORE = {};
const def = (name, spec) => { MORE[name] = make(spec); };

// ================= ARMS & SHOULDERS (standing) =================
/** Curl: elbows pinned at the sides, forearm from straight down to ~140° flexion. */
function curlKeys(fig, { z = 0.2, top = 138 } = {}) {
  const p0 = STAND({ elbowPole: [V(-1, -0.1, 0.05), V(-1, -0.1, -0.05)] });
  const S = shoulders(fig, p0);
  const at = (flex, fwd) => ({ ...p0, hands: [1, -1].map((s) => { const sh = s > 0 ? S.L : S.R; const el = toward(sh, V(fwd, -1, s * 0.02), SEG.upper); return toward(el, V(Math.sin(deg(flex)), -Math.cos(deg(flex)), 0), SEG.fore + SEG.grip).setZ(s * z); }),
    handDir: [1, -1].map(() => V(Math.sin(deg(flex)), -Math.cos(deg(flex)), 0)) });
  return [at(8, 0.03), at(top, 0.1)];
}
def('Barbell Curl', { muscles: ['biceps', 'forearms'], keys: (fig) => curlKeys(fig, { z: 0.21 }), equip: withBar({ len: 1.4 }) });
def('Hammer Curl', { muscles: ['biceps', 'forearms'], keys: (fig) => curlKeys(fig, { z: 0.24 }), equip: withDBs });
def('Band Curl', { muscles: ['biceps', 'forearms'], keys: (fig) => curlKeys(fig, { z: 0.2 }), equip: (scene) => { const b = [band(scene, V(0.06, 0.01, 0.12), (f) => f.L.grip), band(scene, V(0.06, 0.01, -0.12), (f) => f.R.grip)]; return (fig) => b.forEach((u) => u(fig)); } });

def('Shrug', { muscles: ['traps'], keys: (fig) => { const a = hang(fig, STAND({ handDir: DOWN }), 0.05); const b = hang(fig, STAND({ shrug: 0.065 }), 0.05); return [a, b]; }, equip: withDBs, tempo: [0.3, 0.7, 0.5, 0.8, 0.2] });

def('Lateral Raise', { view: 'front', muscles: ['shoulders', 'traps'], keys: (fig) => {
  const p = STAND({ elbowPole: [V(0, -0.3, 1), V(0, -0.3, -1)] });
  const a = hands(fig, p, (s, side) => toward(s, V(0.05, -1, side * 0.28), ARM * 0.97));
  const b = hands(fig, p, (s, side) => toward(s, V(0.06, 0.02, side * 1), ARM * 0.96));
  return [{ ...a, handDir: [V(0, -1, 0.3), V(0, -1, -0.3)] }, { ...b, handDir: [V(0, -0.2, 1), V(0, -0.2, -1)] }];
}, equip: withDBs });

def('Dumbbell Shoulder Press', { muscles: ['shoulders', 'triceps'], keys: (fig) => {
  const p = STAND({ elbowPole: [V(0.1, -1, 0.9), V(0.1, -1, -0.9)], handDir: UP });
  const a = hands(fig, p, (s, side) => s.clone().add(V(0.04, 0.06, side * 0.1)));
  const b = hands(fig, { ...p, shrug: 0.04 }, (s, side) => s.clone().add(V(0.02, ARM * 0.97, side * -0.06)));
  return [a, b];
}, equip: withDBs });

/** One-arm press (left), right hand on the hip. */
function onePressKeys(fig) {
  const p = STAND({ elbowPole: [V(0.5, -1, 0.4), V(-0.6, -0.6, -1)], handDir: UP });
  const hip = (S) => S.R.clone().add(V(0.02, -0.5, -0.06));
  const a = hands(fig, p, (s, side, S) => (side > 0 ? s.clone().add(V(0.1, 0.03, -0.08)) : hip(S)));
  const b = hands(fig, { ...p, shrug: 0.03 }, (s, side, S) => (side > 0 ? s.clone().add(V(0.02, ARM * 0.97, -0.05)) : hip(S)));
  return [a, b];
}
def('Kettlebell Press', { muscles: ['shoulders', 'triceps'], keys: onePressKeys, equip: withKBLeft });

/** Triceps extension overhead: upper arms up by the ears, forearms fold behind the head. */
function overheadExt(fig, { z = 0.06 } = {}) {
  const p = STAND({ elbowPole: [V(1, 0.4, 0.1), V(1, 0.4, -0.1)] });
  const S = shoulders(fig, p);
  const el = (s, side) => toward(s, V(-0.05, 1, side * -0.15), SEG.upper);
  const at = (a) => ({ ...p, hands: [1, -1].map((side) => { const e = el(side > 0 ? S.L : S.R, side); return toward(e, V(-Math.sin(deg(a)), Math.cos(deg(a)), 0), SEG.fore + SEG.grip).setZ(side * z); }), handDir: [V(-Math.sin(deg(a)), Math.cos(deg(a)), 0), V(-Math.sin(deg(a)), Math.cos(deg(a)), 0)] });
  return [at(150), at(8)];
}
def('Dumbbell Overhead Triceps Extension', { muscles: ['triceps'], keys: (fig) => overheadExt(fig), equip: withDB });
def('Overhead Triceps Extension', { muscles: ['triceps'], keys: (fig) => overheadExt(fig), equip: (scene) => cable(scene, V(-0.55, 0.35, 0)) });

def('Triceps Pushdown', { muscles: ['triceps'], keys: (fig) => {
  const p = STAND(lean(0.12, { elbowPole: [V(-1, 0, 0.1), V(-1, 0, -0.1)] }));
  const S = shoulders(fig, p);
  const at = (a) => ({ ...p, hands: [1, -1].map((side) => { const e = toward(side > 0 ? S.L : S.R, V(0.02, -1, side * -0.05), SEG.upper); return toward(e, V(Math.sin(deg(a)), -Math.cos(deg(a)), 0), SEG.fore + SEG.grip).setZ(side * 0.08); }), handDir: [V(Math.sin(deg(a)), -Math.cos(deg(a)), 0), V(Math.sin(deg(a)), -Math.cos(deg(a)), 0)] });
  return [at(95), at(5)];
}, equip: (scene) => cable(scene, V(0.32, 2.15, 0)) });

def('Face Pull', { muscles: ['reardelts', 'traps', 'back'], keys: (fig) => {
  const p = STAND(lean(-0.05));
  const a = hands(fig, { ...p, elbowPole: [V(-0.2, -1, 0.4), V(-0.2, -1, -0.4)], handDir: FWD }, (s, side) => s.clone().add(V(ARM * 0.95, 0.12, side * -0.1)));
  const b = hands(fig, { ...p, elbowPole: [V(-0.4, 0.3, 1), V(-0.4, 0.3, -1)], handDir: UP }, (s, side) => s.clone().add(V(0.12, 0.2, side * 0.07)));
  return [a, b];
}, equip: (scene) => cable(scene, V(1.15, 1.62, 0)) });

def('Band Pull-Apart', { view: 'front', muscles: ['reardelts', 'traps'], keys: (fig) => {
  const p = STAND({ elbowPole: [V(0, -1, 0.3), V(0, -1, -0.3)], handDir: FWD });
  const a = hands(fig, p, (s, side) => s.clone().add(V(ARM * 0.96, 0, side * -0.11)));
  const b = hands(fig, { ...p, protract: -0.03 }, (s, side) => toward(s, V(0.12, 0, side), ARM * 0.96));
  return [a, b];
}, equip: (scene) => { const l = line(scene, { band: true, front: true }); return (fig) => { l.userData.a.copy(fig.L.grip); l.userData.b.copy(fig.R.grip); }; } });

def('Rear Delt Fly', { view: 'front', muscles: ['reardelts', 'traps'], keys: (fig) => {
  const p = STAND({ ...lean(1.05, { head: 0.8 }), pelvis: V(-0.12, 0.9, 0), elbowPole: [V(0, 0.2, 1), V(0, 0.2, -1)] });
  const a = hands(fig, p, (s, side) => toward(s, V(0.05, -1, side * 0.15), ARM * 0.96));
  const b = hands(fig, p, (s, side) => toward(s, V(-0.05, -0.12, side), ARM * 0.95));
  return [a, b];
}, equip: withDBs });

def('Calf Raise', { muscles: ['calves'], keys: (fig) => {
  const a = hang(fig, STAND({ footDir: [V(1, 0, 0), V(1, 0, 0)], ankles: [V(-0.02, 0.07 + 0.1, 0.12), V(-0.02, 0.17, -0.12)], pelvis: V(-0.02, 1.045, 0) }), 0.08);
  const b = hang(fig, STAND({ footDir: [V(1, -0.75, 0), V(1, -0.75, 0)], ankles: [V(-0.02, 0.24, 0.12), V(-0.02, 0.24, -0.12)], pelvis: V(-0.02, 1.115, 0) }), 0.08);
  return [a, b];
}, equip: all(withDBs, boxes([0.32, 0.1, 0.6, 0.08, 0.05, 0])), tempo: [0.3, 0.8, 0.5, 1.2, 0.2] });

// ================= SQUATS, HINGES, LUNGES =================
/** Squat solved like the back squat: knees over the toes, trunk lean chosen so `load(ref,p)` sits over mid-foot. */
function squatPose(fig, { y, kneeFwd, stance = 0.16, toeOut = 20, load, balanceTo = MID, handsFn, extra = {} }) {
  const p = { ...STAND({ ankles: [V(0, 0.07, stance), V(0, 0.07, -stance)], toeOut: deg(toeOut) }), ...extra, pelvis: V(0, y, 0) };
  if (kneeFwd !== null) p.pelvis.x = bisect((x) => { p.pelvis.x = x; fig.pose({ ...p, hands: [V(), V()] }); return fig.joints.Lknee.position.x - kneeFwd; }, -0.5, 0.3);
  const set = (a) => { p.thorax = a; p.lumbar = a - 0.04; p.pelvisLean = a - 0.08; p.head = a * 0.35 - 0.05; };
  const th = bisect((a) => { set(a); const r = fig.pose({ ...p, hands: [V(), V()] }); return load(r, p).x - balanceTo; }, -0.3, 1.3);
  set(th);
  const r = fig.pose({ ...p, hands: [V(), V()] });
  return { ...p, ...handsFn(r, p) };
}
const rackFront = (r, p) => r.shoulderC.clone().add(r.fwdOf(p.thorax).multiplyScalar(0.11)).add(V(0, 0.02, 0));
const chestHold = (r, p) => r.shoulderC.clone().add(r.fwdOf(p.thorax).multiplyScalar(0.2)).add(r.upOf(p.thorax).multiplyScalar(-0.14));
function squatPair(fig, opts) { return [squatPose(fig, { ...opts, y: 0.935, kneeFwd: null }), squatPose(fig, { ...opts, y: opts.depth ?? 0.47, kneeFwd: opts.knee ?? 0.21 })]; }

def('Front Squat', { muscles: ['quads', 'glutes', 'abs'], keys: (fig) => squatPair(fig, { load: rackFront, balanceTo: MID,
  extra: { elbowPole: [V(1, 0.3, 0.3), V(1, 0.3, -0.3)] }, handsFn: (r, p) => { const b = rackFront(r, p); return { hands: zpair(b, 0.24), handDir: pair(V(-0.3, 1, 0).normalize()) }; } }), equip: withBar({ plates: 2 }) });

const gobletHands = (r, p) => { const c = chestHold(r, p); return { hands: zpair(c, 0.07), handDir: UP }; };
def('Goblet Squat', { muscles: ['quads', 'glutes'], keys: (fig) => squatPair(fig, { load: chestHold, balanceTo: MID + 0.07, extra: { elbowPole: [V(0, -1, 0.5), V(0, -1, -0.5)] }, handsFn: gobletHands }), equip: withDB });
def('Kettlebell Goblet Squat', { muscles: ['quads', 'glutes'], keys: (fig) => squatPair(fig, { load: chestHold, balanceTo: MID + 0.07, extra: { elbowPole: [V(0, -1, 0.5), V(0, -1, -0.5)] }, handsFn: gobletHands }), equip: withKB });
def('Bodyweight Squat', { muscles: ['quads', 'glutes'], keys: (fig) => squatPair(fig, { load: (r) => r.shoulderC, balanceTo: MID - 0.02, extra: { elbowPole: [V(0, -1, 0.2), V(0, -1, -0.2)] },
  handsFn: (r) => ({ hands: [r.shoulderC.clone().add(V(ARM * 0.97, 0, 0.2)), r.shoulderC.clone().add(V(ARM * 0.97, 0, -0.2))], handDir: FWD }) }) });
def('Kettlebell Thruster', { muscles: ['quads', 'glutes', 'shoulders', 'triceps'], keys: (fig) => {
  const [top, bottom] = squatPair(fig, { load: chestHold, balanceTo: MID + 0.07, extra: { elbowPole: [V(0, -1, 0.5), V(0, -1, -0.5)] }, handsFn: gobletHands });
  const S = shoulders(fig, top);
  const press = { ...top, shrug: 0.04, hands: zpair(S.C.clone().add(V(0.02, ARM * 0.96, 0)), 0.07), elbowPole: [V(0, -0.3, 1), V(0, -0.3, -1)] };
  return [top, bottom, top, press];
}, equip: withKB, loop: true });

/** Hinge (Romanian deadlift / good morning): soft knees, hips back, flat back. */
function hingePose(fig, { a, hipBack, kneeBend = 0.04, stance = 0.12, handsFn, extra = {} }) {
  const p = STAND({ ...lean(a, { head: a * 0.7 }), ankles: [V(0, 0.07, stance), V(0, 0.07, -stance)], pelvis: V(-hipBack, 0.945 - kneeBend - hipBack * 0.15, 0), ...extra });
  return { ...p, ...handsFn(fig, p) };
}
const hangFront = (fig, p) => hands(fig, p, (s, side) => toward(s, V(0.02, -1, side * 0.02), ARM * 0.98));
def('Romanian Deadlift', { muscles: ['hams', 'glutes', 'lowback'], keys: (fig) => [hingePose(fig, { a: 0.02, hipBack: 0.0, handsFn: hangFront }), hingePose(fig, { a: 1.2, hipBack: 0.2, kneeBend: 0.06, handsFn: hangFront })], equip: withBar({ plates: 2 }) });
def('Dumbbell Romanian Deadlift', { muscles: ['hams', 'glutes', 'lowback'], keys: (fig) => [hingePose(fig, { a: 0.02, hipBack: 0, handsFn: (f, p) => hands(f, p, (s, side) => toward(s, V(0.02, -1, side * 0.05), ARM * 0.98)) }), hingePose(fig, { a: 1.2, hipBack: 0.2, kneeBend: 0.06, handsFn: (f, p) => hands(f, p, (s, side) => toward(s, V(0.02, -1, side * 0.05), ARM * 0.98)) })], equip: withDBs });
def('Good Morning', { muscles: ['hams', 'glutes', 'lowback'], keys: (fig) => {
  const onBack = (f, p) => { const r = f.pose({ ...p, hands: [V(), V()] }); const b = r.C7.clone().add(r.fwdOf(p.thorax).multiplyScalar(-0.07)); return { hands: zpair(b, 0.42), handDir: pair(r.upOf(p.thorax)), elbowPole: [V(-0.4, -1, 0.5), V(-0.4, -1, -0.5)] }; };
  return [hingePose(fig, { a: 0.02, hipBack: 0, handsFn: onBack }), hingePose(fig, { a: 1.25, hipBack: 0.22, kneeBend: 0.07, handsFn: onBack })];
}, equip: withBar({ plates: 1 }) });
def('Kettlebell Deadlift', { muscles: ['glutes', 'hams', 'quads'], keys: (fig) => {
  const top = hingePose(fig, { a: 0.02, hipBack: 0, stance: 0.2, extra: { toeOut: deg(20) }, handsFn: (f, p) => hands(f, p, (s, side) => toward(s, V(0.03, -1, side * -0.2), ARM * 0.98)) });
  const bottom = hingePose(fig, { a: 0.85, hipBack: 0.2, kneeBend: 0.28, stance: 0.2, extra: { toeOut: deg(20), kneePole: [V(1, 0.1, 0.5), V(1, 0.1, -0.5)] }, handsFn: (f, p) => hands(f, p, (s, side) => toward(s, V(0.04, -1, side * -0.22), ARM * 0.99)) });
  return [top, bottom];
}, equip: withKB });

/** Single-leg hinge: stand on the left leg, the right leg lifts back in line with the trunk. */
function singleLegHinge(fig, which = 'L') {
  const top = STAND({ ankles: [V(0, 0.07, 0.09), V(-0.05, 0.07, -0.11)] });
  const a = 1.3;
  const p = STAND({ ...lean(a, { head: 1 }), pelvis: V(-0.06, 0.9, 0) });
  const back = p.pelvis.clone().add(V(-Math.sin(a), -Math.cos(a), 0).multiplyScalar(0.86));
  p.ankles = [V(0.02, 0.07, 0.09), back.setZ(-0.1)];
  p.footDir = [V(1, 0, 0), V(0, -1, 0)];
  p.kneePole = [V(1, 0.1, 0), V(0, -1, 0)];
  const hand = (f, q) => hands(f, q, (s, side) => toward(s, V(0.02, -1, side * 0.0), ARM * 0.98));
  return [{ ...top, ...hand(fig, top) }, { ...p, ...hand(fig, p) }].map((q) => (which === 'L' ? q : q));
}
def('Single-Leg Romanian Deadlift', { muscles: ['hams', 'glutes', 'lowback'], keys: (fig) => singleLegHinge(fig), equip: withDBs });
def('Kettlebell Single-Leg Deadlift', { muscles: ['hams', 'glutes', 'lowback'], keys: (fig) => singleLegHinge(fig), equip: withKBs });

/** Lunges: front foot at x = +front, back foot behind on its toes; trunk upright. */
function lungePose(fig, { front = 0.42, back = -0.5, down = 0.42, which = 'L', backOn, hold = 'side', a = 0.05 }) {
  const fz = which === 'L' ? 0.11 : -0.11;
  const ank = which === 'L' ? [V(front, 0.07, fz), backOn ?? V(back, 0.1, -fz)] : [backOn ?? V(back, 0.1, -fz), V(front, 0.07, fz)];
  const p = STAND({ ...lean(a), ankles: ank, pelvis: V((front + back) / 2 - 0.02, 0.945 - down, 0), footDir: which === 'L' ? [V(1, 0, 0), V(1, -0.9, 0)] : [V(1, -0.9, 0), V(1, 0, 0)],
    kneePole: [V(1, 0.1, 0), V(1, -0.4, 0)] });
  const h = hold === 'rack' ? hands(fig, { ...p, elbowPole: [V(0.3, -1, 0.4), V(0.3, -1, -0.4)] }, (s, side) => s.clone().add(V(0.12, 0.0, side * -0.06))) : hands(fig, p, (s, side) => toward(s, V(0.02, -1, side * 0.1), ARM * 0.98));
  return { ...p, ...h, handDir: hold === 'rack' ? UP : DOWN };
}
const legReachY = (ank, x) => Math.min(...ank.map((a) => a.y + Math.sqrt(Math.max(0, 0.875 ** 2 - (a.x - x) ** 2))));
const standFrom = (fig, l) => { const p = { ...l, pelvis: V(l.pelvis.x, Math.min(0.93, legReachY(l.ankles, l.pelvis.x) - 0.01), 0) }; return { ...p, ...(l.handDir === UP ? hands(fig, p, (s, side) => s.clone().add(V(0.12, 0, side * -0.06))) : hands(fig, p, (s, side) => toward(s, V(0.02, -1, side * 0.1), ARM * 0.98))) }; };
def('Split Squat', { muscles: ['quads', 'glutes'], keys: (fig) => { const lo = lungePose(fig, { front: 0.36, back: -0.46, down: 0.4 }); return [standFrom(fig, lo), lo]; } });
def('Bulgarian Split Squat', { muscles: ['quads', 'glutes'], keys: (fig) => {
  const lo = lungePose(fig, { front: 0.32, down: 0.4, backOn: V(-0.62, 0.5, -0.11), a: 0.18 }); lo.footDir = [V(1, 0, 0), V(0.2, 1, 0)]; lo.kneePole = [V(1, 0.1, 0), V(0.2, -1, 0)];
  const hi = { ...lo, pelvis: V(lo.pelvis.x - 0.02, 0.82, 0) }; Object.assign(hi, hands(fig, hi, (s, side) => toward(s, V(0.02, -1, side * 0.1), ARM * 0.98)));
  return [hi, lo];
}, equip: all(withDBs, boxes([0.4, 0.42, 0.36, -0.68, 0.24, 0])) });
def('Reverse Lunge', { muscles: ['quads', 'glutes'], keys: (fig) => { const lo = lungePose(fig, { front: 0.05, back: -0.75, down: 0.42 }); const st = STAND(); return [{ ...st, ...hands(fig, st, (s, side) => toward(s, V(0.02, -1, side * 0.1), ARM * 0.98)) }, lo]; }, equip: withDBs });
def('Walking Lunge', { muscles: ['quads', 'glutes'], keys: (fig) => {
  const st = STAND(); const s0 = { ...st, ...hands(fig, st, (s, side) => toward(s, V(0.02, -1, side * 0.1), ARM * 0.98)) };
  return [s0, lungePose(fig, { front: 0.48, back: -0.32, down: 0.42, which: 'L' }), s0, lungePose(fig, { front: 0.48, back: -0.32, down: 0.42, which: 'R' })];
}, equip: withDBs, loop: true });
def('Kettlebell Front Rack Lunge', { muscles: ['quads', 'glutes', 'abs'], keys: (fig) => { const lo = lungePose(fig, { front: 0.05, back: -0.75, down: 0.42, hold: 'rack' }); return [standFrom(fig, lo), lo]; }, equip: withKBs });
def('Step-Up', { muscles: ['quads', 'glutes'], keys: (fig) => {
  const lo = STAND({ ankles: [V(0.34, 0.07 + 0.42, 0.11), V(-0.02, 0.07, -0.11)], pelvis: V(0.06, 0.93, 0), ...lean(0.25) });
  const hi = STAND({ ankles: [V(0.34, 0.49, 0.11), V(0.3, 0.6, -0.11)], pelvis: V(0.3, 1.36, 0), kneePole: [V(1, 0, 0), V(1, 0.5, 0)], footDir: [V(1, 0, 0), V(1, -0.5, 0)] });
  const h = (q) => ({ ...q, ...hands(fig, q, (s, side) => toward(s, V(0.02, -1, side * 0.1), ARM * 0.98)) });
  return [h(lo), h(hi)];
}, equip: all(withDBs, boxes([0.4, 0.42, 0.5, 0.36, 0.21, 0])) });

// ================= PRESSES (lying, push-ups, dips) =================
/** Lying on a bench (or the floor): back flat, feet on the floor; `incline` raises the head end. */
function lying(fig, { incline = 0, floor = false, bench = 0.44 } = {}) {
  const a = deg(-90 + incline);
  const pelvisY = floor ? 0.1 : bench + 0.115;
  return STAND({ pelvis: V(0.25, pelvisY, 0), pelvisLean: a + deg(8), lumbar: a + deg(14), thorax: a - deg(4), head: a,
    ankles: floor ? [V(0.62, 0.07, 0.2), V(0.62, 0.07, -0.2)] : [V(0.66, 0.07, 0.24), V(0.66, 0.07, -0.24)], toeOut: deg(20),
    kneePole: [V(0.3, 1, 0.4), V(0.3, 1, -0.4)], handDir: UP });
}
const benchBox = (incline = 0) => incline ? boxes([0.5, 0.07, 0.3, 0.2, 0.41, 0], [0.75, 0.07, 0.3, -0.25, 0.62, 0, deg(-incline)], [0.06, 0.38, 0.06, 0.25, 0.19, 0], [0.06, 0.55, 0.06, -0.45, 0.28, 0]) : boxes([1.2, 0.07, 0.3, -0.15, 0.405, 0], [0.06, 0.37, 0.06, -0.6, 0.185, 0], [0.06, 0.37, 0.06, 0.3, 0.185, 0]);
/** Press from the chest to straight arms over the shoulders; elbows ~60° from the body. */
function pressKeys(fig, base, { z = 0.41, low = 0.06, chestAhead = 0.17, elbowsOut = 0.75 } = {}) {
  const p = { ...base, elbowPole: [V(0.35, -1, elbowsOut), V(0.35, -1, -elbowsOut)] };
  const S = shoulders(fig, p), r = S.ref;
  const up = r.fwdOf(p.thorax);
  const top = S.C.clone().add(up.clone().multiplyScalar(ARM * 0.93));
  const chest = r.T12.clone().add(r.upOf(p.thorax).multiplyScalar(0.12)).add(up.clone().multiplyScalar(chestAhead + low));
  return [{ ...p, hands: zpair(top, z) }, { ...p, hands: zpair(chest, z) }];
}
def('Incline Bench Press', { muscles: ['chest', 'shoulders', 'triceps'], keys: (fig) => pressKeys(fig, lying(fig, { incline: 35 }), { chestAhead: 0.2 }), equip: all(withBar({ plates: 1 }), benchBox(35)) });
def('Dumbbell Bench Press', { muscles: ['chest', 'shoulders', 'triceps'], keys: (fig) => pressKeys(fig, lying(fig), { z: 0.3, low: 0.02 }), equip: all(withDBs, benchBox()) });
def('Incline Dumbbell Press', { muscles: ['chest', 'shoulders', 'triceps'], keys: (fig) => pressKeys(fig, lying(fig, { incline: 35 }), { z: 0.3, chestAhead: 0.2 }), equip: all(withDBs, benchBox(35)) });
def('Kettlebell Floor Press', { muscles: ['chest', 'triceps', 'shoulders'], keys: (fig) => pressKeys(fig, lying(fig, { floor: true }), { z: 0.3, low: 0.06, elbowsOut: 1.2 }), equip: withKBs });
def('Skull Crusher', { muscles: ['triceps'], keys: (fig) => {
  const p = { ...lying(fig), elbowPole: [V(-1, 0.6, 0.1), V(-1, 0.6, -0.1)] };
  const S = shoulders(fig, p);
  const el = (s) => toward(s, V(-0.35, 1, 0), SEG.upper);
  const at = (a) => ({ ...p, hands: [1, -1].map((side) => { const e = el(side > 0 ? S.L : S.R); return toward(e, V(-Math.sin(deg(a)), Math.cos(deg(a)), 0), SEG.fore + SEG.grip).setZ(side * 0.14); }) });
  return [at(-20), at(115)];
}, equip: all(withBar({ len: 1.3 }), benchBox()) });
def('Machine Chest Press', { muscles: ['chest', 'shoulders', 'triceps'], keys: (fig) => {
  const p = STAND({ pelvis: V(-0.02, 0.56, 0), ...lean(-0.12), ankles: [V(0.42, 0.07, 0.15), V(0.42, 0.07, -0.15)], kneePole: [V(1, 0.4, 0.1), V(1, 0.4, -0.1)], handDir: UP, elbowPole: [V(0, -1, 0.9), V(0, -1, -0.9)] });
  const S = shoulders(fig, p);
  return [{ ...p, hands: zpair(S.C.clone().add(V(0.1, -0.05, 0)), 0.32) }, { ...p, hands: zpair(S.C.clone().add(V(ARM * 0.92, -0.05, 0)), 0.26) }];
}, equip: boxes([0.38, 0.07, 0.4, 0.02, 0.47, 0], [0.07, 0.62, 0.4, -0.2, 0.82, 0], [0.06, 0.45, 0.06, 0.0, 0.23, 0]) });

/** Push-up: body in a straight line from heels to head, hands under the shoulders. */
function plankLine(fig, { shoulderY, handsZ = 0.24, pelvisX = 0, feetZ = 0.1, arms = 'straight', hip = 0 }) {
  const p = STAND({ pelvis: V(pelvisX, 0.4, 0), handDir: FWD, footDir: [V(1, -1.2, 0), V(1, -1.2, 0)], kneePole: [V(0, -1, 0.1), V(0, -1, -0.1)], elbowPole: [V(-1, 0.2, 0.25), V(-1, 0.2, -0.25)] });
  // find the body angle that puts the shoulders at the wanted height, with the legs straight back to the toes
  const set = (a) => { Object.assign(p, lean(a, { head: a - 0.1 })); p.pelvisLean = a + hip; const back = V(-Math.sin(a + hip), -Math.cos(a + hip), 0); const ank = p.pelvis.clone().add(back.multiplyScalar(0.875)); p.ankles = [ank.clone().setZ(feetZ), ank.clone().setZ(-feetZ)]; };
  const a = bisect((x) => { set(x); p.pelvis.y = 0.07 + Math.cos(Math.PI - x - hip) * -0.875 * -1; p.pelvis.y = 0.07 + 0.875 * Math.cos(x + hip - Math.PI) * -1; return shoulders(fig, p).C.y - shoulderY; }, deg(40), deg(89));
  set(a);
  const S = shoulders(fig, p);
  return { ...p, hands: arms === 'straight' ? [V(S.L.x, 0.04, handsZ), V(S.R.x, 0.04, -handsZ)] : [V(S.L.x + 0.02, 0.04, handsZ), V(S.R.x + 0.02, 0.04, -handsZ)] };
}
function pushKeys(fig, { z = 0.25, elbows = 0.4, top = 0.66 } = {}) {
  const hi = plankLine(fig, { shoulderY: top, handsZ: z });
  const lo = { ...hi, elbowPole: [V(-1, 0.4, elbows), V(-1, 0.4, -elbows)] };
  // lower as one piece: rotate about the toes until the chest is a fist above the floor, hands stay put
  const lo2 = plankLine(fig, { shoulderY: 0.2, handsZ: z });
  return [{ ...hi, elbowPole: lo.elbowPole }, { ...lo2, hands: hi.hands, elbowPole: lo.elbowPole }];
}
def('Push-Up', { muscles: ['chest', 'triceps', 'shoulders', 'abs'], keys: (fig) => pushKeys(fig) });
def('Diamond Push-Up', { muscles: ['triceps', 'chest'], keys: (fig) => pushKeys(fig, { z: 0.05, elbows: 0.1, top: 0.6 }) });
def('Pike Push-Up', { muscles: ['shoulders', 'triceps'], keys: (fig) => {
  // hips high, trunk pointing down to the hands, head lowers between the hands
  const mk = (sy) => { const a = deg(150); const p = STAND({ pelvis: V(0, 0.95, 0), ...lean(a, { head: a + 0.2 }), pelvisLean: a, ankles: [V(-0.3, 0.07, 0.12), V(-0.3, 0.07, -0.12)], footDir: [V(1, -0.6, 0), V(1, -0.6, 0)], kneePole: [V(1, 0, 0), V(1, 0, 0)], elbowPole: [V(-0.6, 0.3, 0.5), V(-0.6, 0.3, -0.5)], handDir: FWD });
    p.pelvis.y = sy; const S = shoulders(fig, p); return { ...p, _hx: S.C.x }; };
  const hi = mk(0.86), lo = mk(0.81);
  const h = [V(hi._hx + 0.05, 0.04, 0.22), V(hi._hx + 0.05, 0.04, -0.22)];
  return [{ ...hi, hands: h }, { ...lo, hands: h }];
} });
def('Dips', { muscles: ['chest', 'triceps', 'shoulders'], keys: (fig) => {
  // parallel bars at about hip height: arms straight at the top, shoulders just below elbow height at the bottom
  const mk = (py, a) => STAND({ pelvis: V(-0.05, py, 0), ...lean(a), ankles: [V(-0.32, py - 0.6, 0.08), V(-0.32, py - 0.6, -0.08)], kneePole: [V(1, -0.3, 0.1), V(1, -0.3, -0.1)], footDir: [V(0.3, -1, 0), V(0.3, -1, 0)], elbowPole: [V(-1, 0.1, 0.2), V(-1, 0.1, -0.2)], handDir: DOWN });
  const hi = mk(1.12, 0.1), lo = mk(0.9, 0.36);
  const S = shoulders(fig, hi);
  const h = [V(S.C.x + 0.03, S.C.y - ARM * 0.96, 0.27), V(S.C.x + 0.03, S.C.y - ARM * 0.96, -0.27)];
  const barY = h[0].y - 0.02;
  return [{ ...hi, hands: h, _bar: barY }, { ...lo, hands: h }];
}, equip: boxes([0.7, 0.05, 0.05, 0.05, 1.03, 0.3], [0.7, 0.05, 0.05, 0.05, 1.03, -0.3], [0.06, 1.03, 0.06, -0.28, 0.515, 0.3]) });
// ================= PULLS & ROWS =================
/** Hanging from a bar: hands fixed overhead; the body rises until the chin clears the bar. */
function hangKeys(fig, { z = 0.4, supine = false }) {
  const mk = (py) => STAND({ pelvis: V(0, py, 0), ...lean(-0.06), ankles: [V(0.08, py - 0.86, 0.08), V(0.08, py - 0.86, -0.08)], kneePole: [V(1, 0, 0.1), V(1, 0, -0.1)], footDir: [V(0.4, -1, 0), V(0.4, -1, 0)], handDir: UP,
    elbowPole: supine ? [V(1, -1, 0.2), V(1, -1, -0.2)] : [V(0.1, -1, 0.9), V(0.1, -1, -0.9)] });
  const lo = mk(0.95);
  const S = shoulders(fig, lo);
  const barY = S.C.y + Math.sqrt(Math.max(0.1, (ARM * 0.98) ** 2 - (z - SH) ** 2));
  const h = [V(S.C.x + 0.03, barY, z), V(S.C.x + 0.03, barY, -z)];
  const hi = mk(0.95 + (barY - 0.02 - (S.C.y + 0.2)));
  return [{ ...lo, hands: h }, { ...hi, hands: h, shrug: -0.03 }];
}
const pullBar = (y = 2.2) => boxes([0.06, 0.06, 1.3, 0.04, y, 0], [0.06, y, 0.06, -0.5, y / 2, 0.6]);
def('Pull-Up', { muscles: ['back', 'biceps', 'forearms'], keys: (fig) => hangKeys(fig, { z: 0.4 }), equip: (scene, fig) => { const ks = hangKeys(fig, { z: 0.4 }); return pullBar(ks[0].hands[0].y + 0.02)(scene); } });
def('Chin-Up', { muscles: ['back', 'biceps', 'forearms'], keys: (fig) => hangKeys(fig, { z: 0.2, supine: true }), equip: (scene, fig) => { const ks = hangKeys(fig, { z: 0.2, supine: true }); return pullBar(ks[0].hands[0].y + 0.02)(scene); } });

/** Rows: from straight arms to the hands at the lower ribs, elbows driving back past the trunk. */
function rowKeys(fig, base, { z = 0.24, to = 0.14 } = {}) {
  const p = { ...base, elbowPole: [V(-1, 0.3, 0.3), V(-1, 0.3, -0.3)], handDir: DOWN };
  const S = shoulders(fig, p), r = S.ref;
  const dn = r.fwdOf(p.thorax).clone().negate().lerp(V(0, -1, 0), 0.35).normalize();
  const start = S.C.clone().add(V(0.03, -ARM * 0.97, 0));
  const end = r.T12.clone().add(r.upOf(p.thorax).multiplyScalar(to)).add(r.fwdOf(p.thorax).multiplyScalar(0.13));
  void dn;
  return [{ ...p, hands: zpair(start, z) }, { ...p, hands: zpair(end, z) }];
}
def('Barbell Row', { muscles: ['back', 'reardelts', 'biceps', 'lowback'], keys: (fig) => rowKeys(fig, STAND({ ...lean(1.05, { head: 0.75 }), pelvis: V(-0.15, 0.84, 0), ankles: [V(0, 0.07, 0.14), V(0, 0.07, -0.14)] }), { z: 0.25 }), equip: withBar({ plates: 1 }) });
def('Dumbbell Row', { muscles: ['back', 'reardelts', 'biceps'], keys: (fig) => {
  // left knee and left hand on the bench, right foot on the floor, the right arm rows
  const a = deg(84);
  const p = STAND({ ...lean(a, { head: a - 0.2 }), pelvis: V(-0.2, 0.68, 0), ankles: [V(-0.62, 0.5, 0.1), V(-0.15, 0.07, -0.3)], footDir: [V(-0.2, 1, 0), V(1, 0, 0)], kneePole: [V(0.2, -1, 0), V(1, 0.2, -0.2)] });
  const S = shoulders(fig, p);
  const support = V(S.L.x + 0.02, 0.52, 0.16);
  const lo = { ...p, elbowPole: [V(-1, 0, 0.2), V(-1, 0.6, -0.2)], hands: [support, S.R.clone().add(V(0.03, -ARM * 0.97, -0.03))] };
  const r = S.ref;
  const hi = { ...lo, hands: [support, r.T12.clone().add(r.upOf(p.thorax).multiplyScalar(0.06)).add(V(0, -0.1, -0.2))] };
  return [lo, hi];
}, equip: all((scene) => { const d = dumbbell(scene); return (fig) => d.position.copy(fig.R.grip); }, boxes([1.1, 0.07, 0.34, -0.15, 0.465, 0.05], [0.06, 0.43, 0.06, -0.6, 0.215, 0.05], [0.06, 0.43, 0.06, 0.3, 0.215, 0.05])) });
def('Seated Cable Row', { muscles: ['back', 'reardelts', 'biceps'], keys: (fig) => {
  const mk = (a) => STAND({ pelvis: V(0, 0.2, 0), ...lean(a, { head: a * 0.5 }), ankles: [V(0.78, 0.2, 0.12), V(0.78, 0.2, -0.12)], kneePole: [V(0, 1, 0.1), V(0, 1, -0.1)], footDir: [V(0.2, 1, 0), V(0.2, 1, 0)] });
  const [a] = rowKeys(fig, mk(0.38)); const S = shoulders(fig, mk(0.38));
  const ext = { ...a, hands: zpair(S.C.clone().add(V(ARM * 0.97, -0.1, 0)), 0.1), handDir: FWD };
  const p2 = mk(-0.05); const S2 = shoulders(fig, p2);
  const pull = { ...p2, elbowPole: [V(-1, 0, 0.3), V(-1, 0, -0.3)], hands: zpair(S2.C.clone().add(V(0.12, -0.3, 0)), 0.1), handDir: FWD };
  return [ext, pull];
}, equip: all((scene) => cable(scene, V(1.05, 0.32, 0)), boxes([0.9, 0.12, 0.36, 0.0, 0.06, 0], [0.08, 0.36, 0.4, 0.86, 0.18, 0])) });
def('Inverted Row', { muscles: ['back', 'biceps', 'reardelts'], keys: (fig) => {
  // under a bar at hip height, heels on the floor, body straight; pull the chest to the bar
  const mk = (a) => { const p = STAND({ ...lean(deg(-90) + a, { head: deg(-90) + a }), elbowPole: [V(-0.3, -1, 0.5), V(-0.3, -1, -0.5)], handDir: UP, footDir: [V(0.3, 1, 0), V(0.3, 1, 0)], kneePole: [V(0, 1, 0.1), V(0, 1, -0.1)] });
    const dir = V(-Math.sin(a + deg(-90)), -Math.cos(a + deg(-90)), 0); // pelvis → feet
    p.ankles = [V(0.95, 0.07, 0.12), V(0.95, 0.07, -0.12)];
    p.pelvis = p.ankles[0].clone().setZ(0).sub(dir.clone().multiplyScalar(0.875)).add(V(0, 0.02, 0)); return p; };
  const lo = mk(deg(22)); const S = shoulders(fig, lo);
  const barY = S.C.y + ARM * 0.96, h = zpair(V(S.C.x + 0.04, barY, 0), 0.38);
  const hi = mk(deg(44));
  return [{ ...lo, hands: h }, { ...hi, hands: h }];
}, equip: (scene, fig) => boxes([0.06, 0.06, 1.2, -0.15, 1.0, 0], [0.06, 1.0, 0.06, -0.15, 0.5, 0.62])(scene) });
def('Band Row', { muscles: ['back', 'reardelts', 'biceps'], keys: (fig) => {
  const base = STAND({ pelvis: V(0, 0.12, 0), ...lean(0.12, { head: 0 }), ankles: [V(0.86, 0.07, 0.11), V(0.86, 0.07, -0.11)], kneePole: [V(0, 1, 0.1), V(0, 1, -0.1)], footDir: [V(0.1, 1, 0), V(0.1, 1, 0)] });
  const S = shoulders(fig, base);
  return [{ ...base, handDir: FWD, hands: zpair(S.C.clone().add(V(ARM * 0.97, -0.12, 0)), 0.15), elbowPole: [V(-1, 0, 0.3), V(-1, 0, -0.3)] },
    { ...base, ...lean(-0.05, { head: 0 }), handDir: FWD, hands: zpair(S.C.clone().add(V(0.05, -0.3, 0)), 0.17), elbowPole: [V(-1, 0, 0.3), V(-1, 0, -0.3)] }];
}, equip: (scene) => { const b = [band(scene, V(0.93, 0.1, 0.1), (f) => f.L.grip), band(scene, V(0.93, 0.1, -0.1), (f) => f.R.grip)]; return (fig) => b.forEach((u) => u(fig)); } });
def('Cable Fly', { view: 'front', muscles: ['chest', 'shoulders'], keys: (fig) => {
  const p = STAND({ ...lean(0.2), ankles: [V(0.15, 0.07, 0.12), V(-0.15, 0.07, -0.12)], elbowPole: [V(-0.5, -0.2, 1), V(-0.5, -0.2, -1)], handDir: FWD });
  const open = hands(fig, p, (s, side) => toward(s, V(0.25, 0.1, side), ARM * 0.93));
  const close = hands(fig, p, (s, side) => toward(s, V(1, -0.35, side * -0.18), ARM * 0.93));
  return [open, close];
}, equip: (scene) => { const a = cable(scene, V(0.1, 1.95, 1.1), (f) => f.L.grip), b = cable(scene, V(0.1, 1.95, -1.1), (f) => f.R.grip); return (fig) => { a(fig); b(fig); }; } });

// ================= LEGS & GLUTES (machines, floor) =================
/** Seated upright (machine seat), thighs forward. */
const SEATED = (o = {}) => STAND({ pelvis: V(0, 0.56, 0), ...lean(-0.08), ankles: [V(0.45, 0.07, 0.14), V(0.45, 0.07, -0.14)], kneePole: [V(1, 0.3, 0.1), V(1, 0.3, -0.1)], ...o });
const seatHands = (fig, p) => hands(fig, p, (s, side) => V(p.pelvis.x + 0.05, p.pelvis.y - 0.02, side * 0.3));
/** Knee angle helper: ankle position for a knee bend `a` (0 = straight forward) with the thigh along the seat. */
function kneeAt(p, a, side) { const hip = p.pelvis.clone().add(V(0, 0, side * SEG.hipHalf)); const knee = hip.clone().add(V(SEG.thigh * 0.995, -0.01, 0)); return knee.add(V(Math.cos(a), -Math.sin(a), 0).multiplyScalar(SEG.shank)); }
def('Leg Extension', { muscles: ['quads'], keys: (fig) => {
  const mk = (a) => { const p = SEATED({ ...lean(-0.18), kneePole: [V(0, 1, 0.1), V(0, 1, -0.1)] }); p.ankles = [kneeAt(p, a, 1), kneeAt(p, a, -1)]; p.footDir = [V(Math.sin(a) * 0.4 + 1, Math.cos(a) * 0.4, 0), V(Math.sin(a) * 0.4 + 1, Math.cos(a) * 0.4, 0)]; return { ...p, ...seatHands(fig, p) }; };
  return [mk(deg(88)), mk(deg(5))];
}, equip: all(boxes([0.46, 0.08, 0.42, 0.06, 0.48, 0], [0.08, 0.6, 0.42, -0.2, 0.8, 0], [0.06, 0.44, 0.06, 0.06, 0.22, 0]), (scene) => { const w = wheel(scene); return (fig) => w.position.copy(fig.joints.Lankle.position).add(V(0.06, -0.02, 0)); }) });
def('Leg Curl', { muscles: ['hams', 'calves'], keys: (fig) => {
  const mk = (a) => { const p = SEATED({ ...lean(-0.18), kneePole: [V(0, 1, 0.1), V(0, 1, -0.1)] }); p.ankles = [kneeAt(p, a, 1), kneeAt(p, a, -1)]; return { ...p, ...seatHands(fig, p) }; };
  return [mk(deg(5)), mk(deg(95))];
}, equip: all(boxes([0.46, 0.08, 0.42, 0.06, 0.48, 0], [0.08, 0.6, 0.42, -0.2, 0.8, 0]), (scene) => { const w = wheel(scene); return (fig) => w.position.copy(fig.joints.Lankle.position).add(V(-0.02, 0.06, 0)); }) });
def('Hip Abduction Machine', { view: 'front', muscles: ['glutes'], keys: (fig) => {
  const mk = (z) => { const p = SEATED({ kneePole: [V(1, 0.4, 0.2), V(1, 0.4, -0.2)] }); p.ankles = [V(0.42, 0.12, z * 0.85), V(0.42, 0.12, -z * 0.85)]; return { ...p, ...seatHands(fig, p) }; };
  return [mk(0.12), mk(0.38)];
}, equip: boxes([0.46, 0.08, 0.5, 0.0, 0.48, 0], [0.08, 0.6, 0.5, -0.24, 0.8, 0]) });
def('Leg Press', { muscles: ['quads', 'glutes'], keys: (fig) => {
  // reclined seat; feet on a platform that slides along a 45° track
  const mk = (k) => { const p = STAND({ pelvis: V(0, 0.48, 0), pelvisLean: deg(-60), lumbar: deg(-58), thorax: deg(-55), head: deg(-45), kneePole: [V(-0.2, 1, 0.15), V(-0.2, 1, -0.15)], footDir: [V(0.7, 0.7, 0), V(0.7, 0.7, 0)] });
    const track = V(Math.cos(deg(40)), Math.sin(deg(40)), 0); const foot = p.pelvis.clone().add(track.multiplyScalar(0.34 + 0.52 * k)); p.ankles = [foot.clone().setZ(0.15), foot.clone().setZ(-0.15)]; return { ...p, ...seatHands(fig, p) }; };
  return [mk(0.98), mk(0.12)];
}, equip: (scene) => { const plat = box(scene, 0.04, 0.42, 0.5, 0, 0, 0); plat.rotation.z = deg(40); const seat = box(scene, 0.42, 0.07, 0.45, -0.05, 0.4, 0); void seat;
  const back = box(scene, 0.07, 0.66, 0.45, -0.33, 0.63, 0); back.rotation.z = deg(57);
  return (f) => plat.position.copy(f.joints.Lankle.position).add(V(0.08, 0.02, -0.15)); } });/** Bridges: shoulders supported, feet flat, hips rise until thighs and trunk line up. */
function bridgeKeys(fig, { bench = 0.42, feetX = 0.42, oneLeg = false }) {
  const mk = (hipY, a) => { const p = STAND({ pelvis: V(0, hipY, 0), pelvisLean: a, lumbar: a, thorax: a - 0.05, head: a + 0.3, ankles: [V(feetX, 0.07, 0.15), V(feetX, 0.07, -0.15)], kneePole: [V(0.2, 1, 0.15), V(0.2, 1, -0.15)], handDir: DOWN, elbowPole: [V(0, 1, 1), V(0, 1, -1)] });
    if (oneLeg) { p.ankles[1] = V(0.28, hipY + 0.42, -0.15); p.kneePole[1] = V(0.5, 1, 0); }
    return p; };
  // on a bench the shoulders sit higher than the hips at the bottom; on the floor they stay on the floor and the hips rise above them
  const lo = mk(bench ? 0.3 : 0.12, bench ? deg(-55) : deg(-92)), hi = mk(bench ? 0.53 : 0.34, bench ? deg(-88) : deg(-114));
  if (!bench) for (const q of [lo, hi]) { // upper back on the floor: tilt the trunk until the base of the neck is just above it
    const a = bisect((x) => { q.pelvisLean = x; q.lumbar = x; q.thorax = x - 0.05; return fig.pose({ ...q, hands: [V(), V()] }).C7.y - 0.13; }, deg(-140), deg(-80));
    q.pelvisLean = a; q.lumbar = a; q.thorax = a - 0.05; q.head = deg(-80); }
  const hh = (p) => (bench ? hands(fig, p, (s, side) => V(s.x + 0.1, bench + 0.02, side * 0.32)) : hands(fig, p, (s, side) => V(p.pelvis.x - 0.05, 0.04, side * 0.3)));
  return [{ ...lo, ...hh(lo) }, { ...hi, ...hh(hi) }];
}
const hipBar = (scene) => { const b = barbell(scene, { plates: 1, len: 1.8 }); return (fig) => b.position.copy(fig.ref.pel).add(V(0.02, 0.12, 0)); };
def('Hip Thrust', { muscles: ['glutes', 'hams'], keys: (fig) => bridgeKeys(fig, { bench: 0.42 }), equip: all(hipBar, boxes([0.4, 0.42, 0.9, -0.48, 0.21, 0])) });
def('Single-Leg Hip Thrust', { muscles: ['glutes', 'hams'], keys: (fig) => bridgeKeys(fig, { bench: 0.42, oneLeg: true }), equip: boxes([0.4, 0.42, 0.9, -0.48, 0.21, 0]) });
def('Glute Bridge', { muscles: ['glutes', 'hams'], keys: (fig) => bridgeKeys(fig, { bench: 0, feetX: 0.36 }) });
def('Sliding Leg Curl', { muscles: ['hams', 'glutes'], keys: (fig) => {
  const mk = (feetX, hipY, a) => { const p = STAND({ pelvis: V(0, hipY, 0), pelvisLean: a, lumbar: a, thorax: a, head: a + 0.2, ankles: [V(feetX, 0.06, 0.13), V(feetX, 0.06, -0.13)], kneePole: [V(0.2, 1, 0.15), V(0.2, 1, -0.15)], footDir: [V(0.4, 1, 0), V(0.4, 1, 0)] });
    return { ...p, ...hands(fig, p, (s, side) => V(p.pelvis.x - 0.1, 0.04, side * 0.3)) }; };
  const out = [mk(0.86, 0.24, deg(-104)), mk(0.38, 0.34, deg(-114))];
  for (const q of out) { const a = bisect((x) => { q.pelvisLean = x; q.lumbar = x; q.thorax = x; return fig.pose({ ...q, hands: [V(), V()] }).C7.y - 0.13; }, deg(-140), deg(-80)); q.pelvisLean = a; q.lumbar = a; q.thorax = a; q.head = deg(-80); Object.assign(q, hands(fig, q, (s2, side) => V(q.pelvis.x - 0.1, 0.04, side * 0.3))); }
  return out;
}, equip: (scene) => { const w = [wheel(scene)]; return (fig) => w[0].position.copy(fig.joints.Lankle.position).add(V(0, -0.04, 0)); } });
def('Cable Kickback', { muscles: ['glutes', 'hams'], keys: (fig) => {
  const mk = (back) => { const p = STAND({ ...lean(0.42), pelvis: V(-0.04, 0.92, 0), ankles: [V(0.05, 0.07, 0.1), V(-0.12 - 0.5 * back, 0.1 + 0.42 * back, -0.1)], footDir: [V(1, 0, 0), V(1, -0.5 * back, 0)], kneePole: [V(1, 0, 0), V(1, -0.3, 0)], handDir: FWD, elbowPole: [V(-1, -0.2, 0.2), V(-1, -0.2, -0.2)] });
    return { ...p, ...hands(fig, p, (s, side) => s.clone().add(V(0.42, -0.3, side * -0.02))) }; };
  return [mk(0), mk(1)];
}, equip: (scene) => cable(scene, V(0.55, 0.1, -0.1), (f) => f.joints.Rankle.position) });
def('Cable Pull-Through', { muscles: ['glutes', 'hams'], keys: (fig) => {
  const top = STAND({ ankles: [V(0, 0.07, 0.2), V(0, 0.07, -0.2)], toeOut: deg(15) });
  const bottom = STAND({ ...lean(1.15, { head: 0.8 }), pelvis: V(-0.2, 0.86, 0), ankles: top.ankles, toeOut: deg(15) });
  const h = (p, back) => hands(fig, p, (s) => toward(s, back ? V(-0.45, -1, 0) : V(0.12, -1, 0), ARM * 0.97).setZ(0)).hands;
  return [{ ...top, hands: h(top, false), handDir: DOWN }, { ...bottom, hands: h(bottom, true), handDir: pair(V(-0.6, -1, 0)) }];
}, equip: (scene) => cable(scene, V(-0.8, 0.12, 0)) });
def('45° Back Extension', { muscles: ['lowback', 'glutes', 'hams'], keys: (fig) => {
  // body on a 45° bench: legs straight along the bench, hips at the pad; the trunk hinges down and back up in line
  const bodyA = deg(45);
  const mk = (a) => { const p = STAND({ pelvis: V(0.25, 0.95, 0), pelvisLean: a, lumbar: a, thorax: a, head: a - 0.2, footDir: [V(1, -1, 0), V(1, -1, 0)], kneePole: [V(1, 0, 0.1), V(1, 0, -0.1)], handDir: DOWN, elbowPole: [V(-1, 0, 0.5), V(-1, 0, -0.5)] });
    const legs = V(-Math.sin(bodyA), -Math.cos(bodyA), 0).multiplyScalar(0.875); p.ankles = [p.pelvis.clone().add(legs).setZ(0.1), p.pelvis.clone().add(legs).setZ(-0.1)];
    return { ...p, ...hands(fig, p, (s, side) => s.clone().add(V(0.12, -0.05, side * -0.12))) }; };
  return [mk(deg(150)), mk(bodyA)];
}, equip: (scene) => { const b = box(scene, 0.85, 0.07, 0.4, -0.1, 0.62, 0); b.rotation.z = deg(45); box(scene, 0.07, 0.6, 0.07, -0.05, 0.3, 0); return () => {}; } });
def('Banded Lateral Walk', { view: 'front', muscles: ['glutes'], keys: (fig) => {
  const mk = (zl, zr, py = 0.84) => { const p = STAND({ ...lean(0.25), pelvis: V(-0.06, py, 0), ankles: [V(0, 0.07, zl), V(0, 0.07, zr)], kneePole: [V(1, 0, 0.3), V(1, 0, -0.3)], toeOut: deg(5) }); return { ...p, ...hands(fig, p, (s, side) => s.clone().add(V(0.3, -0.35, side * -0.08))) }; };
  return [mk(0.15, -0.15), mk(0.32, -0.15, 0.82), mk(0.28, -0.12), mk(0.15, -0.15)];
}, loop: true, equip: (scene) => { const l = line(scene, { band: true, front: true }); return (fig) => { l.userData.a.copy(fig.joints.Lankle.position).add(V(0, 0.1, 0)); l.userData.b.copy(fig.joints.Rankle.position).add(V(0, 0.1, 0)); }; } });

// ================= CORE =================
def('Plank (reps = seconds)', { muscles: ['abs', 'obliques', 'shoulders'], keys: (fig) => {
  // forearm plank: elbows under the shoulders, body straight; a slow breath so it doesn't look frozen
  const mk = (hip) => { const p = plankLine(fig, { shoulderY: 0.39, hip }); const S = shoulders(fig, p);
    return { ...p, elbowPole: [V(-0.6, -1, 0.1), V(-0.6, -1, -0.1)], handDir: FWD, hands: [V(S.L.x + 0.27, 0.06, 0.1), V(S.R.x + 0.27, 0.06, -0.1)] }; };
  return [mk(0), mk(0.03)];
}, tempo: [0.5, 1.5, 0.5, 1.5, 0.5] });
def('Ab Wheel Rollout', { muscles: ['abs', 'lowback', 'shoulders'], keys: (fig) => {
  // kneeling, hands on the wheel under the shoulders → roll out until the body is long, then pull back with the abs
  const mk = (a, reach) => { const p = STAND({ pelvis: V(0, 0.5, 0), ...lean(a, { head: a - 0.2 }), ankles: [V(-0.44, 0.07, 0.1), V(-0.44, 0.07, -0.1)], kneePole: [V(1, -0.2, 0.1), V(1, -0.2, -0.1)], footDir: [V(-1, 0.2, 0), V(-1, 0.2, 0)], handDir: DOWN });
    // knees stay on the floor: move the pelvis along the thigh as the body tips forward
    const k = V(0.0, 0.06, 0); p.pelvis = k.clone().add(V(Math.sin(a * 0.55), Math.cos(a * 0.55), 0).multiplyScalar(0.44));
    const S = shoulders(fig, p); const dy = S.C.y - 0.1; const maxX = Math.sqrt(Math.max(0, (ARM * 0.97) ** 2 - dy * dy)); return { ...p, hands: zpair(V(S.C.x + Math.min(reach, maxX), 0.1, 0), 0.08), elbowPole: [V(-1, 0.3, 0.3), V(-1, 0.3, -0.3)] }; };
  return [mk(0.9, 0.05), mk(1.4, 0.55)];
}, equip: (scene) => { const w = wheel(scene); return (fig) => w.position.copy(grips(fig)).setY(0.1); } });
def('Dead Bug', { muscles: ['abs', 'obliques'], keys: (fig) => {
  // on the back, arms up, hips and knees at 90°; lower the opposite arm and leg, then switch
  const mk = (lArm, rLeg, rArm, lLeg) => { const p = STAND({ pelvis: V(0, 0.11, 0), pelvisLean: deg(-90), lumbar: deg(-90), thorax: deg(-88), head: deg(-75), kneePole: [V(0.3, 1, 0.1), V(0.3, 1, -0.1)], handDir: UP });
    const hip = p.pelvis; const leg = (ext) => (ext ? V(hip.x + 0.86, 0.12, 0) : V(hip.x + 0.44, 0.52, 0));
    p.ankles = [leg(lLeg).setZ(0.11), leg(rLeg).setZ(-0.11)];
    const S = shoulders(fig, p); const arm = (s, ext) => (ext ? s.clone().add(V(-ARM * 0.95, 0.08, 0)) : s.clone().add(V(0.02, ARM * 0.97, 0)));
    return { ...p, elbowPole: [V(0, -0.2, 1), V(0, -0.2, -1)], hands: [arm(S.L, lArm), arm(S.R, rArm)] }; };
  const center = mk(false, false, false, false);
  return [center, mk(true, true, false, false), center, mk(false, false, true, true)];
}, loop: true });
def('Hanging Leg Raise', { muscles: ['abs', 'obliques'], keys: (fig) => {
  const [hangP] = hangKeys(fig, { z: 0.36 });
  const hip = hangP.pelvis;
  const down = { ...hangP, ankles: [V(hip.x + 0.06, hip.y - 0.86, 0.08), V(hip.x + 0.06, hip.y - 0.86, -0.08)] };
  const up = { ...hangP, pelvisLean: -0.18, ankles: [V(hip.x + 0.85, hip.y + 0.06, 0.08), V(hip.x + 0.85, hip.y + 0.06, -0.08)], footDir: [V(1, 0.2, 0), V(1, 0.2, 0)] };
  return [down, up];
}, equip: (scene, fig) => { const ks = hangKeys(fig, { z: 0.36 }); return pullBar(ks[0].hands[0].y + 0.02)(scene); } });
def('Cable Crunch', { muscles: ['abs', 'obliques'], keys: (fig) => {
  const mk = (a, lum) => { const p = STAND({ pelvis: V(0, 0.5, 0), pelvisLean: 0.1, lumbar: lum, thorax: a, head: a + 0.15, ankles: [V(-0.44, 0.07, 0.12), V(-0.44, 0.07, -0.12)], kneePole: [V(1, -0.2, 0.1), V(1, -0.2, -0.1)], footDir: [V(-1, 0.1, 0), V(-1, 0.1, 0)], elbowPole: [V(1, -0.6, 0.4), V(1, -0.6, -0.4)], handDir: UP });
    const r = fig.pose({ ...p, hands: [V(), V()] }); const h = r.C7.clone().add(r.upOf(a).multiplyScalar(0.12)).add(r.fwdOf(a).multiplyScalar(0.12)); return { ...p, hands: zpair(h, 0.08) }; };
  return [mk(0.3, 0.2), mk(1.6, 1.05)];
}, equip: (scene) => cable(scene, V(0.3, 2.25, 0)) });
def('Kettlebell Russian Twist', { muscles: ['obliques', 'abs'], keys: (fig) => {
  const mk = (side) => { const p = STAND({ pelvis: V(0, 0.12, 0), ...lean(-0.75, { head: -0.4 }), ankles: [V(0.52, 0.3, 0.1), V(0.52, 0.3, -0.1)], kneePole: [V(0.2, 1, 0.05), V(0.2, 1, -0.05)], footDir: [V(1, 0.3, 0), V(1, 0.3, 0)], handDir: FWD, elbowPole: [V(0, -1, 0.5), V(0, -1, -0.5)] });
    const S = shoulders(fig, p); const c = S.C.clone().add(V(0.3, -0.2, side * 0.3)); return { ...p, hands: [c.clone().add(V(0, 0, 0.06)), c.clone().add(V(0, 0, -0.06))] }; };
  return [mk(1), mk(-1)];
}, equip: withKB, tempo: [0.2, 0.9, 0.2, 0.9, 0.2] });

// ================= KETTLEBELL & OLYMPIC-STYLE =================
/** Swing: a hip hinge (not a squat) with the bell between the thighs, then snap the hips to float it to chest height. */
function swingKeys(fig, { one = false } = {}) {
  const st = { ankles: [V(0, 0.07, 0.2), V(0, 0.07, -0.2)], toeOut: deg(15) };
  const hikeP = STAND({ ...st, ...lean(1.05, { head: 0.7 }), pelvis: V(-0.18, 0.82, 0), elbowPole: [V(-1, 0, 0.2), V(-1, 0, -0.2)] });
  const S = shoulders(fig, hikeP);
  const between = V(S.C.x - 0.25, 0.5, 0);
  const topP = STAND({ ...st, ...lean(-0.04), elbowPole: [V(0, -1, 0.2), V(0, -1, -0.2)] });
  const T = shoulders(fig, topP);
  const front = T.C.clone().add(V(ARM * 0.97, -0.05, 0));
  const h = (c, dir) => (one ? [c.clone().setZ(0.02), T.R.clone().add(V(0.05, -0.55, -0.12))] : zpair(c, 0.05));
  return [{ ...hikeP, hands: h(between), handDir: one ? [V(-0.5, -1, 0), DOWN[1]] : pair(V(-0.5, -1, 0)) }, { ...topP, hands: h(front), handDir: one ? [FWD[0], DOWN[1]] : FWD }];
}
def('Kettlebell Swing', { muscles: ['glutes', 'hams', 'lowback'], keys: (fig) => swingKeys(fig), equip: withKB, tempo: [0.1, 0.55, 0.15, 0.55, 0.1] });
def('Single-Arm Kettlebell Swing', { muscles: ['glutes', 'hams', 'lowback', 'obliques'], keys: (fig) => swingKeys(fig, { one: true }), equip: withKBLeft, tempo: [0.1, 0.55, 0.15, 0.55, 0.1] });

/** Rack position: bell on the back of the forearm, elbow tucked to the ribs, wrist straight. */
const rackHand = (s, side) => s.clone().add(V(0.1, -0.02, side * -0.1));
function oneArmKeys(fig, phases) {
  const st = { ankles: [V(0, 0.07, 0.18), V(0, 0.07, -0.18)], toeOut: deg(12) };
  const hikeP = STAND({ ...st, ...lean(1.0, { head: 0.7 }), pelvis: V(-0.17, 0.83, 0), elbowPole: [V(-1, 0, 0.2), V(-1, 0, -0.2)] });
  const S = shoulders(fig, hikeP);
  const free = (s, P) => P.R.clone().add(V(0.04, -0.58, -0.1));
  const hike = { ...hikeP, hands: [toward(S.L, V(-0.4, -1, -0.25), ARM * 0.97), free(null, S)], handDir: [V(-0.5, -1, 0), DOWN[1]] };
  const top = STAND({ ...st });
  const T = shoulders(fig, top);
  const out = { hike };
  out.rack = { ...top, elbowPole: [V(0.2, -1, 0.1), V(-1, -0.3, -0.3)], hands: [rackHand(T.L, 1), free(null, T)], handDir: [V(0.2, 1, 0), DOWN[1]] };
  out.over = { ...top, shrug: 0.03, elbowPole: [V(0, -0.2, 1), V(-1, -0.3, -0.3)], hands: [T.L.clone().add(V(0.02, ARM * 0.97, -0.05)), free(null, T)], handDir: [UP[0], DOWN[1]] };
  out.pull = { ...top, ...lean(-0.05), elbowPole: [V(-0.3, 1, 0.8), V(-1, -0.3, -0.3)], hands: [T.L.clone().add(V(0.16, -0.08, -0.12)), free(null, T)], handDir: [DOWN[0], DOWN[1]] };
  return phases.map((k) => out[k]);
}
def('Kettlebell Clean', { muscles: ['glutes', 'hams', 'back', 'forearms'], keys: (fig) => oneArmKeys(fig, ['hike', 'rack']), equip: withKBLeft });
def('Kettlebell Clean and Press', { muscles: ['glutes', 'shoulders', 'triceps', 'back'], keys: (fig) => oneArmKeys(fig, ['hike', 'rack', 'over']), equip: withKBLeft });
def('Kettlebell Snatch', { muscles: ['glutes', 'hams', 'shoulders', 'back'], keys: (fig) => oneArmKeys(fig, ['hike', 'over']), equip: withKBLeft, tempo: [0.15, 0.7, 0.35, 0.7, 0.1] });
def('Kettlebell High Pull', { muscles: ['glutes', 'traps', 'reardelts', 'back'], keys: (fig) => oneArmKeys(fig, ['hike', 'pull']), equip: withKBLeft });
def('Kettlebell Single-Arm Row', { muscles: ['back', 'reardelts', 'biceps'], keys: (fig) => {
  // staggered stance, free hand on the front knee, row the bell to the hip
  const a = deg(62);
  const p = STAND({ ...lean(a, { head: a - 0.25 }), pelvis: V(-0.12, 0.83, 0), ankles: [V(0.32, 0.07, 0.13), V(-0.32, 0.07, -0.13)], kneePole: [V(1, 0.1, 0), V(1, 0.1, 0)] });
  const S = shoulders(fig, p), r = S.ref;
  const knee = V(0.42, 0.52, 0.13);
  const lo = { ...p, elbowPole: [V(-1, 0, 0.2), V(-1, 0.6, -0.3)], hands: [knee, S.R.clone().add(V(0.04, -ARM * 0.97, 0))], handDir: [DOWN[0], DOWN[1]] };
  const hi = { ...lo, hands: [knee, r.pel.clone().add(V(0.12, 0.08, -0.2))] };
  return [lo, hi];
}, equip: (scene) => { const k = kb(scene); return (fig) => k.position.copy(fig.R.grip); } });
def('Kettlebell Halo', { view: 'front', muscles: ['shoulders', 'abs', 'traps'], keys: (fig) => {
  const p = STAND({ ankles: [V(0, 0.07, 0.16), V(0, 0.07, -0.16)], handDir: UP });
  const S = shoulders(fig, p);
  const head = S.C.clone().add(V(0, 0.2, 0));
  const at = (x, y, z) => ({ ...p, elbowPole: [V(0, -1, 0.6), V(0, -1, -0.6)], hands: [head.clone().add(V(x, y, z + 0.05)), head.clone().add(V(x, y, z - 0.05))] });
  return [at(0.22, -0.08, 0), at(0.02, 0.08, 0.2), at(-0.2, 0.0, 0), at(0.02, 0.08, -0.2)];
}, equip: withKB, loop: true });
def('Kettlebell Windmill', { muscles: ['obliques', 'shoulders', 'hams', 'glutes'], keys: (fig) => {
  // bell locked out overhead in the left hand, eyes on it; hips push back and the free hand slides down to the foot
  const st = { ankles: [V(0.05, 0.07, 0.2), V(-0.05, 0.07, -0.2)], toeOut: deg(30) };
  const top = STAND(st);
  const T = shoulders(fig, top);
  const lowP = STAND({ ...st, ...lean(1.25, { head: -0.4 }), pelvis: V(-0.16, 0.9, 0), kneePole: [V(1, 0, 0.1), V(1, 0.1, -0.5)] });
  const L = shoulders(fig, lowP);
  return [{ ...top, elbowPole: [V(0, -0.2, 1), V(-1, 0, -0.2)], hands: [T.L.clone().add(V(0, ARM * 0.97, 0)), T.R.clone().add(V(0.02, -0.6, -0.05))], handDir: [UP[0], DOWN[1]] },
    { ...lowP, elbowPole: [V(0, -0.2, 1), V(-1, 0, -0.2)], hands: [L.L.clone().add(V(0, ARM * 0.97, 0)), toward(L.R, V(0.25, -1, -0.05), ARM * 0.97)], handDir: [UP[0], DOWN[1]] }];
}, equip: withKBLeft });
def('Turkish Get-Up', { muscles: ['shoulders', 'abs', 'glutes', 'quads'], keys: (fig) => {
  // the bell stays locked out over the left shoulder the whole way: lie → elbow → hand → bridge → kneel → stand
  const lockOut = (p) => { const S = shoulders(fig, p); return S.L.clone().add(V(0, ARM * 0.97, 0)); };
  const base = (o) => STAND({ handDir: [UP[0], DOWN[1]], elbowPole: [V(0, -0.2, 1), V(-1, 0.2, -0.6)], ...o });
  const lie = base({ pelvis: V(0, 0.1, 0), pelvisLean: deg(-90), lumbar: deg(-90), thorax: deg(-90), head: deg(-90), ankles: [V(0.5, 0.07, 0.15), V(0.88, 0.07, -0.25)], kneePole: [V(0.3, 1, 0.2), V(0, 1, -0.2)] });
  const elbow = base({ pelvis: V(0, 0.1, 0), pelvisLean: deg(-90), lumbar: deg(-70), thorax: deg(-45), head: deg(-35), ankles: lie.ankles, kneePole: lie.kneePole });
  const hand = base({ pelvis: V(0, 0.1, 0), pelvisLean: deg(-80), lumbar: deg(-40), thorax: deg(-20), head: deg(-15), ankles: lie.ankles, kneePole: lie.kneePole });
  const bridge = base({ pelvis: V(0.05, 0.42, 0), pelvisLean: deg(-60), lumbar: deg(-40), thorax: deg(-25), head: deg(-15), ankles: [V(0.5, 0.07, 0.15), V(0.75, 0.07, -0.25)], kneePole: [V(0.3, 1, 0.2), V(0.3, 1, -0.2)] });
  const kneel = base({ pelvis: V(0.0, 0.52, 0), ...lean(0.02), ankles: [V(0.46, 0.07, 0.13), V(-0.44, 0.07, -0.13)], kneePole: [V(1, 0.2, 0), V(1, -0.3, 0)], footDir: [V(1, 0, 0), V(-1, 0.2, 0)] });
  const stand = base({ ankles: [V(0.05, 0.07, 0.13), V(-0.05, 0.07, -0.13)] });
  const floorHand = (p, x) => { const S = shoulders(fig, p); const h = V(x ?? S.R.x - 0.05, 0.04, -0.42); const d = h.clone().sub(S.R); return d.length() > ARM * 0.97 ? S.R.clone().add(d.setLength(ARM * 0.97)) : h; };
  const fin = (p, other) => ({ ...p, hands: [lockOut(p), other] });
  const sideHand = (p) => { const S = shoulders(fig, p); return S.R.clone().add(V(0.05, -0.58, -0.08)); };
  return [fin(lie, floorHand(lie, 0.1)), fin(elbow, floorHand(elbow)), fin(hand, floorHand(hand)), fin(bridge, floorHand(bridge)), fin(kneel, sideHand(kneel)), fin(stand, sideHand(stand))];
}, equip: withKBLeft });
def('Power Clean', { muscles: ['glutes', 'hams', 'quads', 'traps', 'back'], keys: (fig) => {
  const st = { ankles: [V(0, 0.07, 0.13), V(0, 0.07, -0.13)], toeOut: deg(10) };
  const floor = STAND({ ...st, ...lean(0.8, { head: 0.5 }), pelvis: V(-0.21, 0.66, 0), elbowPole: [V(-1, 0, 0.3), V(-1, 0, -0.3)], kneePole: [V(1, 0.1, 0.3), V(1, 0.1, -0.3)] });
  // like the deadlift: shoulders just in front of the bar over mid-foot, arms straight down to the bar on the floor
  for (let it = 0; it < 3; it++) {
    floor.pelvis.y = bisect((y) => { floor.pelvis.y = y; return shoulders(fig, floor).C.y - ARM * 0.98 - 0.235; }, 0.4, 0.95);
    floor.pelvis.x = bisect((x) => { floor.pelvis.x = x; return shoulders(fig, floor).C.x - (MID + 0.04); }, -0.6, 0.3);
  }
  const Sf = shoulders(fig, floor);
  const ext = STAND({ ...st, ...lean(-0.12), shrug: 0.06, ankles: [V(-0.04, 0.16, 0.13), V(-0.04, 0.16, -0.13)], pelvis: V(0.0, 1.03, 0), footDir: pair(V(1, -0.8, 0)), elbowPole: [V(-0.3, 1, 0.6), V(-0.3, 1, -0.6)] });
  const Se = shoulders(fig, ext);
  const catchP = STAND({ ...st, ...lean(0.25), pelvis: V(-0.1, 0.78, 0), ankles: [V(0, 0.07, 0.18), V(0, 0.07, -0.18)], elbowPole: [V(1, 0.4, 0.3), V(1, 0.4, -0.3)], handDir: pair(V(-0.3, 1, 0).normalize()) });
  const Sc = shoulders(fig, catchP), rc = Sc.ref;
  const rackC = rc.shoulderC.clone().add(rc.fwdOf(catchP.thorax).multiplyScalar(0.11));
  const stand = STAND({ ...st, elbowPole: catchP.elbowPole, handDir: catchP.handDir }); const Ss = shoulders(fig, stand);
  return [{ ...floor, hands: zpair(V(Sf.C.x - 0.03, 0.235, 0), 0.25), handDir: DOWN }, { ...ext, hands: zpair(Se.C.clone().add(V(0.08, -0.38, 0)), 0.25), handDir: DOWN },
    { ...catchP, hands: zpair(rackC, 0.25) }, { ...stand, hands: zpair(Ss.C.clone().add(V(0.11, 0.02, 0)), 0.25) }];
}, equip: withBar({ plates: 2 }) });
def('Trap Bar Deadlift', { muscles: ['quads', 'glutes', 'hams', 'traps'], keys: (fig) => {
  // standing inside the bar: handles at the sides, so the trunk can stay more upright and the knees bend more
  const st = { ankles: [V(0, 0.07, 0.13), V(0, 0.07, -0.13)], toeOut: deg(8), elbowPole: [V(-1, 0, 0.2), V(-1, 0, -0.2)], handDir: DOWN };
  const lo = STAND({ ...st, ...lean(0.55, { head: 0.3 }), pelvis: V(-0.14, 0.62, 0), kneePole: [V(1, 0.1, 0), V(1, 0.1, 0)] });
  const hi = STAND(st);
  const h = (p) => { const S = shoulders(fig, p); return [V(S.L.x, S.C.y - ARM * 0.98, 0.29), V(S.R.x, S.C.y - ARM * 0.98, -0.29)]; };
  return [{ ...lo, hands: h(lo) }, { ...hi, hands: h(hi) }];
}, equip: withBar({ plates: 2, len: 1.6 }) });
def('Sumo Deadlift', { muscles: ['glutes', 'adductors', 'quads', 'hams'], keys: (fig) => {
  // wide stance, toes out, hands inside the knees, chest up: the hips start lower and the back more upright
  const st = { ankles: [V(0, 0.07, 0.36), V(0, 0.07, -0.36)], toeOut: deg(40), kneePole: [V(1, 0.1, 0.9), V(1, 0.1, -0.9)], elbowPole: [V(-1, 0, 0.1), V(-1, 0, -0.1)], handDir: DOWN };
  const lo = STAND({ ...st, ...lean(0.52, { head: 0.25 }), pelvis: V(-0.12, 0.6, 0) });
  const hi = STAND({ ...st, pelvis: V(0, 0.9, 0) });
  const h = (p, y) => { const S = shoulders(fig, p); return zpair(V(S.C.x + 0.02, y ?? S.C.y - ARM * 0.98, 0), 0.17); };
  return [{ ...lo, hands: h(lo, 0.24) }, { ...hi, hands: h(hi) }];
}, equip: withBar({ plates: 2 }) });
def("Farmer's Carry (reps = metres)", { muscles: ['forearms', 'traps', 'abs'], keys: (fig) => {
  // tall walk with heavy weights at the sides
  const step = (l, r, py) => { const p = STAND({ pelvis: V(0, py, 0), ankles: [V(l, 0.07 + (l > 0.1 ? 0.0 : 0), 0.12), V(r, 0.07, -0.12)], kneePole: [V(1, 0, 0), V(1, 0, 0)] });
    return { ...p, ...hands(fig, p, (s, side) => toward(s, V(0.02, -1, side * 0.12), ARM * 0.98)) }; };
  return [step(0.25, -0.25, 0.9), step(0.02, 0.0, 0.94), step(-0.25, 0.25, 0.9), step(0.0, 0.02, 0.94)];
}, equip: withKBs, loop: true });

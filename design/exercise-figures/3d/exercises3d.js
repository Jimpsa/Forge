// Exercises for the 3D android. Each one builds its equipment and returns frame(t) for t in [0, 1).
// Key positions are solved from technique rules (bar over mid-foot, shins to the bar, arms vertical,
// elbows under the bar...) instead of being drawn by hand, so the movement stays physically right.
import * as THREE from 'three';
import { Android, SEG, barbell, box, dumbbell } from './figure3d.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const deg = (d) => (d * Math.PI) / 180;
const ease = (x) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
function bisect(f, lo, hi, n = 40) { let a = lo, b = hi, fa = f(a); for (let i = 0; i < n; i++) { const m = (a + b) / 2, fm = f(m); if (Math.sign(fm) === Math.sign(fa)) { a = m; fa = fm; } else b = m; } return (a + b) / 2; }
function lerp(a, b, k) {
  if (typeof a === 'number') return a + (b - a) * k;
  if (a instanceof THREE.Vector3) return a.clone().lerp(b, k);
  if (Array.isArray(a)) return a.map((x, i) => lerp(x, b[i], k));
  const o = {}; for (const key in a) o[key] = key in b ? lerp(a[key], b[key], k) : a[key]; return o;
}
/** phases: [[seconds, keyA, keyB], ...] played in order; returns params at loop position t. */
function timeline(phases) {
  const total = phases.reduce((s, p) => s + p[0], 0);
  return (t) => {
    let x = (t % 1) * total;
    for (const [d, a, b] of phases) { if (x <= d) return lerp(a, b, ease(d ? x / d : 1)); x -= d; }
    const l = phases.at(-1); return lerp(l[1], l[2], 1);
  };
}
const MID = 0.075; // mid-foot, in front of the ankle joint
const both = (z) => [z, -z];

// ---------------- Back squat ----------------
function squat(scene, fig) {
  const ank = [V(0, 0.07, 0.17), V(0, 0.07, -0.17)];
  const base = { ankles: ank, toeOut: deg(22), elbowPole: [V(-0.4, -1, 0.5), V(-0.4, -1, -0.5)], shrug: -0.01 };
  const barOn = (ref, p) => ref.C7.clone().add(ref.fwdOf(p.thorax).multiplyScalar(-0.07)).add(ref.upOf(p.thorax).multiplyScalar(-0.025));
  const solve = (pelvisY, kneeFwd) => {
    const p = { ...base, pelvis: V(0, pelvisY, 0), thorax: 0, lumbar: 0, hands: [V(), V()] };
    p.pelvis.x = kneeFwd === null ? 0 : bisect((x) => { p.pelvis.x = x; fig.pose(p); return fig.joints.Lknee.position.x - kneeFwd; }, -0.5, 0.3);
    // trunk lean so the bar sits over mid-foot (balance)
    const th = bisect((a) => { p.thorax = a; p.lumbar = a - 0.04; p.pelvisLean = a - 0.08; return barOn(fig.pose(p), p).x - MID; }, -0.3, 1.3);
    p.thorax = th; p.lumbar = th - 0.04; p.pelvisLean = th - 0.08; p.head = th * 0.35 - 0.05;
    const bar = barOn(fig.pose(p), p);
    p.hands = both(0.43).map((z) => V(bar.x, bar.y, z)); p.handDir = [V(0.15, 1, 0).normalize(), V(0.15, 1, 0).normalize()];
    p.bar = bar; return p;
  };
  const top = solve(0.935, null), bottom = solve(0.47, 0.215);
  const bar = barbell(scene, { plates: 2 });
  const tl = timeline([[0.35, top, top], [1.3, top, bottom], [0.15, bottom, bottom], [1.0, bottom, top], [0.3, top, top]]);
  return { muscles: ['quads', 'glutes', 'adductors'], cam: { pos: V(2.35, 1.15, 3.4), look: V(0.0, 0.82, 0) },
    frame(t) { const p = tl(t); fig.pose(p); const g = fig.L.grip.clone().add(fig.R.grip).multiplyScalar(0.5); bar.position.set(p.bar.x, p.bar.y, 0); void g; } };
}

// ---------------- Deadlift ----------------
function deadlift(scene, fig) {
  const ank = [V(0, 0.07, 0.125), V(0, 0.07, -0.125)];
  const ARM = SEG.upper + SEG.fore + SEG.grip;
  const base = { ankles: ank, toeOut: deg(10), elbowPole: [V(-1, 0, 0.3), V(-1, 0, -0.3)], handDir: [V(0, -1, 0), V(0, -1, 0)], shrug: 0, protract: 0.0 };
  const hands = (bar) => both(0.235).map((z) => V(bar.x, bar.y, z));
  // shoulders a little in front of the bar, arms straight, shins at the bar: solve hip height, hip position, back angle
  const solve = (barY, kneeX, shoulderAhead) => {
    const p = { ...base, pelvis: V(-0.2, 0.7, 0), thorax: 0.8, lumbar: 0.76, pelvisLean: 0.72, hands: hands(V(MID, barY, 0)) };
    const fit = (py) => {
      p.pelvis.y = py;
      p.pelvis.x = bisect((x) => { p.pelvis.x = x; fig.pose(p); return fig.joints.Lknee.position.x - kneeX; }, -0.6, 0.3);
      const th = bisect((a) => { p.thorax = a; p.lumbar = a - 0.03; p.pelvisLean = a - 0.06; return fig.pose(p).shoulderC.x - (MID + shoulderAhead); }, -0.2, 1.5);
      p.thorax = th; p.lumbar = th - 0.03; p.pelvisLean = th - 0.06;
      const sh = fig.pose(p).shoulderC;
      return sh.y - Math.sqrt(ARM * ARM - shoulderAhead * shoulderAhead) * 0.985 - barY;
    };
    bisect(fit, 0.5, 0.95); fit(p.pelvis.y);
    p.head = p.thorax * 0.55; p.bar = V(MID, barY, 0); return p;
  };
  const floor = solve(0.225, MID + 0.07, 0.045);
  const knee = solve(0.52, 0.02, 0.03);
  const top = { ...base, pelvis: V(-0.0, 0.94, 0), thorax: -0.04, lumbar: -0.02, pelvisLean: 0, head: -0.02, shrug: 0.0, hands: hands(V(0, 0, 0)) };
  const sh = fig.pose(top).shoulderC; top.bar = V(sh.x + 0.035, sh.y - ARM * 0.985, 0); top.hands = hands(top.bar);
  const bar = barbell(scene, { plates: 2 });
  const tl = timeline([[0.4, floor, floor], [0.7, floor, knee], [0.6, knee, top], [0.45, top, top], [0.6, top, knee], [0.55, knee, floor]]);
  return { muscles: ['glutes', 'hams', 'lowback', 'back', 'traps', 'forearms'], cam: { pos: V(2.4, 1.1, 3.4), look: V(0.05, 0.8, 0) },
    frame(t) { const p = tl(t); fig.pose(p); bar.position.copy(p.bar); } };
}

// ---------------- Bench press ----------------
function bench(scene, fig) {
  box(scene, 1.2, 0.07, 0.3, -0.15, 0.405, 0, undefined).material = fig.constructor.padMat ?? scene.userData.pad;
  box(scene, 0.06, 0.37, 0.06, -0.6, 0.185, 0); box(scene, 0.06, 0.37, 0.06, 0.3, 0.185, 0);
  box(scene, 0.06, 0.04, 0.4, -0.6, 0.02, 0); box(scene, 0.06, 0.04, 0.4, 0.3, 0.02, 0);
  for (const z of [0.55, -0.55]) { box(scene, 0.05, 1.15, 0.05, -0.68, 0.575, z); box(scene, 0.12, 0.035, 0.05, -0.64, 1.02, z); }
  const base = { pelvis: V(0.25, 0.555, 0), pelvisLean: deg(-82), lumbar: deg(-76), thorax: deg(-96), head: deg(-92), neckLean: 0,
    ankles: [V(0.68, 0.07, 0.24), V(0.68, 0.07, -0.24)], toeOut: deg(25), kneePole: [V(0.3, 1, 0.5), V(0.3, 1, -0.5)], protract: -0.015,
    elbowPole: [V(0.35, -1, 0.75), V(0.35, -1, -0.75)], handDir: [V(0, 1, 0), V(0, 1, 0)] };
  const ref = fig.pose({ ...base, hands: [V(), V()] });
  const sh = ref.shoulderC;
  const chest = ref.T12.clone().add(ref.upOf(base.thorax).multiplyScalar(0.12)).add(ref.fwdOf(base.thorax).multiplyScalar(0.175));
  const topBar = V(sh.x + 0.02, sh.y + 0.585, 0), lowBar = V(chest.x, chest.y + 0.03, 0);
  const at = (bar) => ({ ...base, bar, hands: both(0.41).map((z) => V(bar.x, bar.y, z)) });
  const top = at(topBar), low = at(lowBar), mid = at(V(lowBar.x - 0.035, (lowBar.y + topBar.y) / 2, 0));
  const bar = barbell(scene, { plates: 1, len: 2.0 });
  const tl = timeline([[0.35, top, top], [0.7, top, mid], [0.55, mid, low], [0.15, low, low], [0.5, low, mid], [0.55, mid, top], [0.3, top, top]]);
  return { muscles: ['chest', 'triceps', 'shoulders'], cam: { pos: V(1.9, 2.55, 2.2), look: V(-0.18, 0.62, 0) },
    frame(t) { const p = tl(t); fig.pose(p); bar.position.copy(p.bar); } };
}

// ---------------- Lat pulldown ----------------
function pulldown(scene, fig) {
  box(scene, 0.4, 0.07, 0.36, 0.0, 0.445, 0); box(scene, 0.07, 0.41, 0.07, 0.0, 0.205, 0); box(scene, 0.5, 0.04, 0.45, 0.05, 0.02, 0);
  box(scene, 0.12, 0.11, 0.42, 0.37, 0.69, 0); box(scene, 0.05, 0.3, 0.05, 0.37, 0.52, 0); // thigh pad
  box(scene, 0.1, 2.35, 0.1, -0.42, 1.175, 0); box(scene, 0.75, 0.08, 0.1, -0.09, 2.33, 0);
  const pulley = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.03, 24), scene.userData.frame); pulley.rotation.x = Math.PI / 2; pulley.position.set(0.22, 2.27, 0); scene.add(pulley);
  const base = { pelvis: V(0, 0.565, 0), ankles: [V(0.46, 0.07, 0.15), V(0.46, 0.07, -0.15)], toeOut: deg(8), kneePole: [V(0.4, 1, 0.1), V(0.4, 1, -0.1)], handDir: [V(0, 1, 0), V(0, 1, 0)] };
  const topP = { ...base, thorax: deg(-6), lumbar: deg(-4), pelvisLean: deg(-4), head: deg(-4), shrug: 0.05, elbowPole: [V(0.1, 0.2, 1), V(0.1, 0.2, -1)] };
  const lowP = { ...base, thorax: deg(-22), lumbar: deg(-14), pelvisLean: deg(-10), head: deg(-8), shrug: -0.02, protract: -0.03, elbowPole: [V(-0.6, -1, 0.5), V(-0.6, -1, -0.5)] };
  const r1 = fig.pose({ ...topP, hands: [V(), V()] });
  const topBar = V(r1.shoulderC.x + 0.07, r1.shoulderC.y + 0.585, 0);
  const r2 = fig.pose({ ...lowP, hands: [V(), V()] });
  const lowBar = r2.C7.clone().add(r2.upOf(lowP.thorax).multiplyScalar(-0.05)).add(r2.fwdOf(lowP.thorax).multiplyScalar(0.19));
  const at = (p, b) => ({ ...p, bar: b, hands: both(0.46).map((z) => V(b.x, b.y, z)) });
  const top = at(topP, topBar), low = at(lowP, lowBar);
  const bar = new THREE.Group(); bar.userData.kind = 'lpbar'; scene.add(bar);
  const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 1.2, 16), scene.userData.steel); rod.rotation.x = Math.PI / 2; rod.castShadow = true; bar.add(rod);
  for (const s of [-1, 1]) { const tip = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.18, 16), scene.userData.frame); tip.rotation.x = Math.PI / 2 + s * 0.35; tip.position.set(0, -0.025, s * 0.62); bar.add(tip); }
  const cable = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, 1, 8), scene.userData.steel); cable.userData.kind = 'cable'; scene.add(cable);
  pulley.userData.kind = 'pulley';
  const tl = timeline([[0.35, top, top], [0.9, top, low], [0.25, low, low], [1.2, low, top], [0.25, top, top]]);
  return { muscles: ['back', 'biceps', 'forearms'], cam: { pos: V(1.3, 1.4, 3.9), look: V(0.0, 1.05, 0) },
    frame(t) {
      const p = tl(t); fig.pose(p); bar.position.copy(p.bar);
      const a = p.bar, b = V(0.22, 2.24, 0); cable.position.copy(a).add(b).multiplyScalar(0.5); cable.scale.y = a.distanceTo(b); cable.quaternion.setFromUnitVectors(V(0, 1, 0), b.clone().sub(a).normalize());
    } };
}

// ---------------- Dumbbell curl ----------------
function curl(scene, fig) {
  const base = { pelvis: V(0, 0.945, 0), thorax: deg(1), lumbar: 0, pelvisLean: 0, head: 0, ankles: [V(0, 0.07, 0.12), V(0, 0.07, -0.12)], toeOut: deg(10), elbowPole: [V(-1, -0.1, 0.05), V(-1, -0.1, -0.05)] };
  const ref = fig.pose({ ...base, hands: [V(), V()] });
  const pose = (flex, elbowFwd) => {
    const hands = [], handDir = [];
    for (const s of [1, -1]) {
      const sh = ref.shoulderC.clone().add(V(0, 0, s * SEG.shoulderHalf));
      const el = sh.clone().add(V(elbowFwd, -SEG.upper, s * 0.05).normalize().multiplyScalar(SEG.upper));
      const dir = V(Math.sin(flex), -Math.cos(flex), s * 0.07).normalize();
      hands.push(el.clone().add(dir.clone().multiplyScalar(SEG.fore + SEG.grip))); handDir.push(dir);
    }
    return { ...base, hands, handDir };
  };
  const down = pose(deg(8), 0.02), up = pose(deg(138), 0.085);
  const bells = [dumbbell(scene), dumbbell(scene)];
  const tl = timeline([[0.3, down, down], [0.9, down, up], [0.25, up, up], [1.5, up, down], [0.2, down, down]]);
  return { muscles: ['biceps', 'forearms'], cam: { pos: V(1.4, 1.2, 3.7), look: V(0.03, 0.92, 0) },
    frame(t) { const p = tl(t); fig.pose(p); bells[0].position.copy(fig.L.grip); bells[1].position.copy(fig.R.grip); } };
}

// ---------------- Overhead press ----------------
function ohp(scene, fig) {
  const base = { pelvis: V(-0.01, 0.945, 0), lumbar: 0, pelvisLean: 0, ankles: [V(0, 0.07, 0.15), V(0, 0.07, -0.15)], toeOut: deg(12), handDir: [V(0.05, 1, 0).normalize(), V(0.05, 1, 0).normalize()] };
  const rackP = { ...base, thorax: deg(-4), lumbar: deg(-2), head: deg(-4), elbowPole: [V(1, -0.6, 0.35), V(1, -0.6, -0.35)] };
  const passP = { ...base, thorax: deg(-6), lumbar: deg(-3), head: deg(-16), elbowPole: [V(0.6, -1, 0.6), V(0.6, -1, -0.6)] };
  const topP = { ...base, thorax: deg(2), lumbar: deg(0), head: deg(3), shrug: 0.045, elbowPole: [V(-0.2, -0.2, 1), V(-0.2, -0.2, -1)] };
  const r = fig.pose({ ...rackP, hands: [V(), V()] });
  const rackBar = r.shoulderC.clone().add(r.fwdOf(rackP.thorax).multiplyScalar(0.105)).add(V(0, 0.02, 0));
  const r3 = fig.pose({ ...topP, hands: [V(), V()] });
  const topBar = V(r3.shoulderC.x + 0.01, r3.shoulderC.y + 0.6, 0);
  const passBar = V(rackBar.x - 0.01, r.C7.y + 0.2, 0);
  const at = (p, b) => ({ ...p, bar: b, hands: both(0.255).map((z) => V(b.x, b.y, z)) });
  const rack = at(rackP, rackBar), pass = at(passP, passBar), top = at(topP, topBar);
  const bar = barbell(scene, { plates: 1 });
  const tl = timeline([[0.3, rack, rack], [0.45, rack, pass], [0.55, pass, top], [0.35, top, top], [0.55, top, pass], [0.45, pass, rack], [0.15, rack, rack]]);
  return { muscles: ['shoulders', 'triceps', 'traps'], cam: { pos: V(2.4, 1.3, 3.7), look: V(0.0, 1.1, 0) },
    frame(t) { const p = tl(t); fig.pose(p); bar.position.copy(p.bar); } };
}

export const EXERCISES = { 'Back Squat': squat, 'Bench Press': bench, 'Deadlift': deadlift, 'Lat Pulldown': pulldown, 'Dumbbell Curl': curl, 'Overhead Press': ohp };
export { Android };

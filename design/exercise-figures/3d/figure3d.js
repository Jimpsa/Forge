// Voimo 3D exercise figure: an ivory android "host" with anatomically proportioned segments
// (Drillis & Contini segment lengths for a 1.80 m body), sculpted muscle bodies that glow orange
// when they are the ones working, and movement driven by joint targets + two-bone IK so the
// bar paths, knee tracking and balance (bar over mid-foot) follow real lifting technique.
import * as THREE from 'three';
import { EffectComposer } from './vendor/addons/postprocessing/EffectComposer.js';
import { RenderPass } from './vendor/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from './vendor/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from './vendor/addons/postprocessing/OutputPass.js';
import { RoomEnvironment } from './vendor/addons/environments/RoomEnvironment.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const H = 1.8;
// Segment lengths (m) — Drillis & Contini proportions of body height
export const SEG = {
  thigh: 0.245 * H, shank: 0.246 * H, ankleH: 0.039 * H, foot: 0.152 * H,
  upper: 0.186 * H, fore: 0.146 * H, grip: 0.055,
  hipHalf: 0.088, shoulderHalf: 0.195, lumbar: 0.235, thorax: 0.275, neck: 0.09,
};

// ---------------- materials ----------------
function stripeTexture() {
  const c = document.createElement('canvas'); c.width = 256; c.height = 64;
  const g = c.getContext('2d');
  g.fillStyle = '#ff7a2e'; g.fillRect(0, 0, 256, 64);
  for (let x = 0; x < 256; x += 8) { g.fillStyle = 'rgba(255,214,150,.85)'; g.fillRect(x, 0, 2, 64); g.fillStyle = 'rgba(140,30,0,.35)'; g.fillRect(x + 4, 0, 2, 64); }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; return t;
}
export const MAT = {};
const BULK = 1.2; // muscularity: scales muscle thickness (1 = lean, 1.2 = athletic, 1.35 = bodybuilder)
function materials() {
  if (MAT.ivory) return MAT;
  MAT.ivory = new THREE.MeshPhysicalMaterial({ color: 0xe4dbd2, roughness: 0.42, clearcoat: 0.7, clearcoatRoughness: 0.25, sheen: 0.3, sheenColor: 0xffe8d8 });
  MAT.joint = new THREE.MeshPhysicalMaterial({ color: 0x2b2629, metalness: 0.75, roughness: 0.3 });
  MAT.seam = new THREE.MeshStandardMaterial({ color: 0x1a1517, roughness: 0.6 });
  const s = stripeTexture();
  MAT.glow = new THREE.MeshStandardMaterial({ color: 0xff6a2b, map: s, emissive: 0xff5a1f, emissiveMap: s, emissiveIntensity: 2.6, roughness: 0.45 });
  MAT.eye = new THREE.MeshStandardMaterial({ color: 0x1b1412, roughness: 0.3 });
  MAT.steel = new THREE.MeshPhysicalMaterial({ color: 0x8f8a87, metalness: 1, roughness: 0.38 });
  MAT.plate = new THREE.MeshStandardMaterial({ color: 0x1d191b, roughness: 0.55, metalness: 0.1 });
  MAT.plateRim = new THREE.MeshStandardMaterial({ color: 0xff6a2b, roughness: 0.4, emissive: 0x3a1000 });
  MAT.frame = new THREE.MeshStandardMaterial({ color: 0x2a2427, roughness: 0.5, metalness: 0.4 });
  MAT.pad = new THREE.MeshStandardMaterial({ color: 0x3b3236, roughness: 0.8 });
  return MAT;
}

// ---------------- geometry helpers ----------------
/** Limb shell along +Y from 0 to 1 with a radius profile [[t, r], ...] (lathe). */
function limbGeo(profile) {
  const pts = [V(0.0001, 0)];
  for (const [t, r] of profile) pts.push(new THREE.Vector2(r, t));
  pts.push(new THREE.Vector2(0.0001, 1));
  return new THREE.LatheGeometry(pts.map((p) => new THREE.Vector2(p.x, p.y)), 40);
}
const SPHERE = new THREE.SphereGeometry(1, 40, 28);
function put(m, o) { if (o.position) m.position.copy(o.position); if (o.rotation) m.rotation.copy(o.rotation); return m; }
function ell(rx, ry, rz, mat) { const m = new THREE.Mesh(SPHERE, mat); m.scale.set(rx, ry, rz); m.castShadow = true; return m; }

/** A limb segment: group whose local +Y runs proximal → distal (length 1, scaled by the bone length),
 *  local +Z = anterior. Muscle bodies are children positioned in metres (the group is not scaled). */
class Segment {
  constructor(profile, len, scene) {
    this.len = len;
    this.g = new THREE.Group(); scene.add(this.g);
    this.profile = profile;
    this.shell = new THREE.Mesh(limbGeo(profile), materials().ivory); this.shell.castShadow = true;
    // keep a small gap at each end, so the dark joint balls show (android look)
    this.shell.scale.set(1, len - 0.03, 1); this.shell.position.y = 0.015;
    this.g.add(this.shell);
    this.muscles = {};
  }
  muscle(name, t, ant, lat, rx, ry, rz) {
    const m = ell(rx * BULK, ry, rz * BULK, materials().ivory); m.position.set(lat * (1 + (BULK - 1) * 0.6), t * this.len, ant * (1 + (BULK - 1) * 0.8)); this.g.add(m); (this.muscles[name] ??= []).push(m); return m;
  }
  /** Place from a to b; anterior hint gives the roll. */
  place(a, b, anterior) {
    const y = b.clone().sub(a).normalize();
    const z = anterior.clone().sub(y.clone().multiplyScalar(anterior.dot(y))).normalize();
    const x = new THREE.Vector3().crossVectors(y, z);
    this.g.position.copy(a);
    this.g.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z));
  }
}

// ---------------- the android ----------------
export class Android {
  constructor(scene) {
    const M = materials();
    this.scene = scene;
    this.joints = {};
    const J = (name, r) => { const m = new THREE.Mesh(SPHERE, M.joint); m.scale.setScalar(r); m.castShadow = true; scene.add(m); this.joints[name] = m; };
    this.L = {}; this.R = {};
    for (const side of ['L', 'R']) {
      const S = this[side];
      const lt = side === 'L' ? 1 : -1; // local +x is lateral on the left side, medial on the right
      // thigh: slim shell, the quadriceps / hamstrings / adductors give it its shape
      S.thigh = new Segment([[0, 0.06], [0.1, 0.062], [0.5, 0.05], [0.85, 0.042], [1, 0.044]], SEG.thigh, scene);
      S.thigh.muscle('quads', 0.42, 0.046, 0.004 * lt, 0.032, 0.17, 0.03);          // rectus femoris
      S.thigh.muscle('quads', 0.48, 0.016, 0.043 * lt, 0.034, 0.18, 0.04);          // vastus lateralis
      S.thigh.muscle('quads', 0.79, 0.027, -0.03 * lt, 0.033, 0.075, 0.032);        // vastus medialis (teardrop)
      S.thigh.muscle('adductors', 0.26, 0.0, -0.042 * lt, 0.036, 0.14, 0.045);
      S.thigh.muscle('hams', 0.5, -0.037, 0.02 * lt, 0.03, 0.17, 0.032);            // biceps femoris
      S.thigh.muscle('hams', 0.52, -0.035, -0.022 * lt, 0.03, 0.17, 0.031);         // semitendinosus
      S.thigh.muscle('patella', 0.985, 0.042, 0, 0.022, 0.026, 0.014);
      // shank: two gastrocnemius heads, soleus, tibialis anterior
      S.shank = new Segment([[0, 0.042], [0.15, 0.04], [0.6, 0.03], [0.9, 0.024], [1, 0.026]], SEG.shank, scene);
      S.shank.muscle('calves', 0.22, -0.033, -0.018 * lt, 0.027, 0.1, 0.03);
      S.shank.muscle('calves', 0.2, -0.03, 0.019 * lt, 0.025, 0.09, 0.027);
      S.shank.muscle('calves', 0.46, -0.022, 0, 0.032, 0.12, 0.022);
      S.shank.muscle('shins', 0.3, 0.023, 0.014 * lt, 0.016, 0.13, 0.016);
      // upper arm: three deltoid heads, biceps, brachialis, triceps long + lateral head
      S.upper = new Segment([[0, 0.04], [0.3, 0.036], [0.85, 0.03], [1, 0.032]], SEG.upper, scene);
      S.upper.muscle('shoulders', 0.1, 0.032, 0.014 * lt, 0.037, 0.088, 0.032);
      S.upper.muscle('shoulders', 0.12, 0.0, 0.043 * lt, 0.038, 0.095, 0.035);
      S.upper.muscle('reardelts', 0.1, -0.03, 0.014 * lt, 0.033, 0.075, 0.028);
      S.upper.muscle('biceps', 0.56, 0.029, 0, 0.026, 0.11, 0.028);
      S.upper.muscle('biceps', 0.72, 0.012, 0.021 * lt, 0.021, 0.06, 0.02);         // brachialis
      S.upper.muscle('triceps', 0.46, -0.031, -0.008 * lt, 0.026, 0.13, 0.026);
      S.upper.muscle('triceps', 0.4, -0.022, 0.023 * lt, 0.022, 0.1, 0.022);
      // forearm: extensor / brachioradialis group and flexors
      S.fore = new Segment([[0, 0.032], [0.3, 0.03], [0.8, 0.022], [1, 0.02]], SEG.fore, scene);
      S.fore.muscle('forearms', 0.24, 0.01, 0.021 * lt, 0.026, 0.09, 0.024);
      S.fore.muscle('forearms', 0.3, 0.004, -0.018 * lt, 0.024, 0.1, 0.024);
      // foot (local +z = toward the toes): heel, arch, forefoot
      S.foot = new THREE.Group(); scene.add(S.foot);
      S.foot.add(put(ell(0.032, 0.034, 0.042, M.ivory), { position: V(0, -0.025, -0.025) }));
      S.foot.add(put(ell(0.038, 0.028, 0.07, M.ivory), { position: V(0, -0.035, 0.06) }));
      S.foot.add(put(ell(0.045, 0.018, 0.055, M.ivory), { position: V(0, -0.052, 0.15) }));
      // hand (local +y = wrist → grip): palm, closed fist, thumb
      S.hand = new THREE.Group(); scene.add(S.hand);
      S.hand.add(put(ell(0.03, 0.042, 0.017, M.ivory), { position: V(0, 0.035, 0) }));
      S.hand.add(put(ell(0.033, 0.022, 0.024, M.ivory), { position: V(0, 0.072, 0.012) }));
      S.hand.add(put(ell(0.012, 0.03, 0.012, M.ivory), { position: V(0.024 * lt, 0.05, 0.016) }));
      for (const j of ['hip', 'knee', 'ankle', 'shoulder', 'elbow', 'wrist']) J(side + j, { hip: 0.06, knee: 0.05, ankle: 0.035, shoulder: 0.05, elbow: 0.04, wrist: 0.028 }[j]);
    }
    // torso: pelvis, abdomen (lumbar frame), thorax (thoracic frame)
    const T = (this.T = { pelvis: new THREE.Group(), abdomen: new THREE.Group(), thorax: new THREE.Group(), head: new THREE.Group() });
    for (const g of Object.values(T)) scene.add(g);
    this.tm = {}; // torso muscles
    const tmus = (name, grp, mesh) => { if (name !== 'abs') { mesh.scale.x *= 1 + (BULK - 1) * 0.6; mesh.scale.z *= 1 + (BULK - 1) * 0.9; } grp.add(mesh); (this.tm[name] ??= []).push(mesh); return mesh; };
    // pelvis (origin = hip-joint centre): core, gluteus maximus and medius
    T.pelvis.add(put(ell(0.14, 0.09, 0.1, M.ivory), { position: V(0, 0.05, -0.005) }));
    for (const s of [-1, 1]) {
      tmus('glutes', T.pelvis, put(ell(0.07, 0.085, 0.064, M.ivory), { position: V(s * 0.07, 0.0, -0.07) }));
      tmus('glutes', T.pelvis, put(ell(0.04, 0.05, 0.04, M.ivory), { position: V(s * 0.112, 0.07, -0.03) }));
    }
    // abdomen: core, six-pack, obliques, spinal erectors
    T.abdomen.add(put(ell(0.108, 0.14, 0.08, M.ivory), { position: V(0, 0.12, 0) }));
    for (const s of [-1, 1]) {
      for (const y of [0.05, 0.11, 0.17]) tmus('abs', T.abdomen, put(ell(0.026, 0.027, 0.018, M.ivory), { position: V(s * 0.028, y, 0.071) }));
      tmus('obliques', T.abdomen, put(ell(0.03, 0.1, 0.055, M.ivory), { position: V(s * 0.103, 0.1, 0.02) }));
      tmus('lowback', T.abdomen, put(ell(0.026, 0.15, 0.028, M.ivory), { position: V(s * 0.04, 0.13, -0.068) }));
    }
    // thorax: ribcage, shoulder girdle, clavicles, pecs, lats, serratus, traps
    T.thorax.add(put(ell(0.135, 0.17, 0.1, M.ivory), { position: V(0, 0.14, 0) }));
    for (const s of [-1, 1]) {
      T.thorax.add(put(ell(0.065, 0.055, 0.058, M.ivory), { position: V(s * 0.155, 0.255, 0) }));
      T.thorax.add(put(ell(0.07, 0.012, 0.014, M.ivory), { position: V(s * 0.08, 0.275, 0.05), rotation: new THREE.Euler(0, 0, s * 0.15) }));
      tmus('chest', T.thorax, put(ell(0.082, 0.052, 0.024, M.ivory), { position: V(s * 0.068, 0.205, 0.088), rotation: new THREE.Euler(0, 0, s * 0.22) }));
      tmus('back', T.thorax, put(ell(0.055, 0.15, 0.045, M.ivory), { position: V(s * 0.115, 0.12, -0.04), rotation: new THREE.Euler(0, 0, -s * 0.3) }));
      T.thorax.add(put(ell(0.025, 0.06, 0.025, M.ivory), { position: V(s * 0.12, 0.12, 0.035) }));
      tmus('traps', T.thorax, put(ell(0.075, 0.05, 0.045, M.ivory), { position: V(s * 0.058, 0.295, -0.028), rotation: new THREE.Euler(0, 0, s * 0.55) }));
    }
    tmus('traps', T.thorax, put(ell(0.07, 0.08, 0.025, M.ivory), { position: V(0, 0.2, -0.08) }));
    // neck + head: a chiselled, heavy-jawed host (square jaw, strong chin, brow ridge, cheekbones, thick neck)
    this.neck = new Segment([[0, 0.072], [0.6, 0.062], [1, 0.05]], SEG.neck, scene);
    const hd = T.head;
    const F = (rx, ry, rz, x, y, z, k = 0.012, rot) => { const m = put(ell(rx, ry, rz, M.ivory), { position: V(x, y, z), rotation: rot }); m.userData.k = k; hd.add(m); return m; };
    const B = (hx, hy, hz, x, y, z, round, k, rot) => { const m = F(hx, hy, hz, x, y, z, k, rot); m.userData.box = round; m.visible = false; return m; };
    F(0.07, 0.088, 0.085, 0, 0.13, -0.014, 0.03);                          // cranium
    F(0.052, 0.055, 0.046, 0, 0.088, 0.03, 0.028);                         // face mass
    B(0.027, 0.02, 0.016, 0, 0.026, 0.058, 0.013, 0.02, new THREE.Euler(0.25, 0, 0));                 // square chin
    F(0.054, 0.009, 0.012, 0, 0.123, 0.07, 0.025);                         // brow ridge
    F(0.009, 0.02, 0.012, 0, 0.093, 0.079, 0.015, new THREE.Euler(-0.25, 0, 0)); // nose
    for (const s of [-1, 1]) {
      B(0.013, 0.024, 0.048, s * 0.042, 0.047, 0.016, 0.012, 0.022, new THREE.Euler(0.22, -s * 0.38, 0)); // jawline, converging on the chin
      F(0.016, 0.011, 0.016, s * 0.045, 0.094, 0.05, 0.022);               // cheekbones
      F(0.007, 0.022, 0.014, s * 0.07, 0.102, -0.01, 0.01);                // ears
    }
    F(0.077, 0.066, 0.092, 0, 0.162, -0.024, 0.008).userData.region = 'hair';  // short hair
    this.allMuscles = () => {
      const out = [];
      for (const S of [this.L, this.R]) for (const seg of [S.thigh, S.shank, S.upper, S.fore]) for (const [n, ms] of Object.entries(seg.muscles)) out.push([n, ms]);
      for (const [n, ms] of Object.entries(this.tm)) out.push([n, ms]);
      return out;
    };
  }

  highlight(list) {
    const M = materials();
    for (const [n, ms] of this.allMuscles()) for (const m of ms) m.material = list.includes(n) ? M.glow : M.ivory;
  }

  /** Pose from targets. p: { pelvis: V, lumbar, thorax, head (radians, sagittal lean from vertical, + = forward),
   *   ankles: [V, V], toeOut, hands: [V, V], elbowPole: [V, V], shrug } — figure faces +X, Z = left/right. */
  pose(p) {
    const fwdOf = (a) => V(Math.cos(a), -Math.sin(a), 0); // trunk "anterior" for lean a
    const upOf = (a) => V(Math.sin(a), Math.cos(a), 0);
    const frame = (grp, origin, lean, yaw = 0) => {
      const y = upOf(lean), z = fwdOf(lean), x = new THREE.Vector3().crossVectors(y, z);
      // local axes: X = lateral (to figure's left), Y = up the spine, Z = forward
      grp.position.copy(origin); grp.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z));
      void yaw;
    };
    const pel = p.pelvis;
    const pelvisLean = p.pelvisLean ?? p.lumbar;
    frame(this.T.pelvis, pel, pelvisLean);
    const L5 = pel.clone().add(upOf(pelvisLean).multiplyScalar(0.07)).add(fwdOf(pelvisLean).multiplyScalar(-0.03));
    frame(this.T.abdomen, L5, p.lumbar);
    const T12 = L5.clone().add(upOf(p.lumbar).multiplyScalar(SEG.lumbar));
    frame(this.T.thorax, T12, p.thorax);
    const C7 = T12.clone().add(upOf(p.thorax).multiplyScalar(SEG.thorax));
    const shrug = p.shrug ?? 0;
    const shoulderC = C7.clone().add(fwdOf(p.thorax).multiplyScalar(-0.005 + (p.protract ?? 0))).add(upOf(p.thorax).multiplyScalar(-0.035 + shrug));
    const neckTop = C7.clone().add(upOf((p.thorax + (p.head ?? 0)) / 2 + (p.neckLean ?? 0)).multiplyScalar(SEG.neck)).add(fwdOf(p.thorax).multiplyScalar(0.01));
    this.neck.place(C7.clone().add(fwdOf(p.thorax).multiplyScalar(0.01)), neckTop, fwdOf(p.thorax));
    frame(this.T.head, neckTop.clone().add(fwdOf(p.head ?? 0).multiplyScalar(-0.01)), p.head ?? p.thorax);
    this.ref = { C7, shoulderC, T12, pel, upOf, fwdOf };
    // trunk lateral axis (figure's left = +Z in world for an upright body facing +X)
    const lat = V(0, 0, 1);
    const ik = (A, C, l1, l2, pole) => {
      const d0 = C.clone().sub(A); let d = d0.length(); const dir = d0.clone().normalize();
      d = Math.min(Math.max(d, Math.abs(l1 - l2) + 1e-3), (l1 + l2) * 0.9995);
      const a = (l1 * l1 - l2 * l2 + d * d) / (2 * d), h = Math.sqrt(Math.max(0, l1 * l1 - a * a));
      const n = pole.clone().sub(dir.clone().multiplyScalar(pole.dot(dir))).normalize();
      return { B: A.clone().add(dir.clone().multiplyScalar(a)).add(n.multiplyScalar(h)), C: A.clone().add(dir.multiplyScalar(d)) };
    };
    const pelvisLat = lat.clone();
    ['L', 'R'].forEach((side, i) => {
      const s = side === 'L' ? 1 : -1, S = this[side];
      // legs
      const hip = pel.clone().add(pelvisLat.clone().multiplyScalar(s * SEG.hipHalf));
      const ankle = p.ankles[i].clone();
      const toe = V(Math.cos(p.toeOut ?? 0), 0, s * Math.sin(p.toeOut ?? 0));
      const kneePole = (p.kneePole ? p.kneePole[i].clone() : toe.clone().add(V(0, 0.15, 0))).normalize();
      const { B: knee, C: ank } = ik(hip, ankle, SEG.thigh, SEG.shank, kneePole);
      S.thigh.place(hip, knee, kneePole);
      const shinAnt = toe.clone().add(knee.clone().sub(ank).normalize().multiplyScalar(-0.2));
      S.shank.place(knee, ank, shinAnt);
      S.foot.position.copy(ank); S.foot.lookAt(ank.clone().add(p.footDir ? p.footDir[i] : toe));
      this.joints[side + 'hip'].position.copy(hip); this.joints[side + 'knee'].position.copy(knee); this.joints[side + 'ankle'].position.copy(ank);
      // arms
      const sh = shoulderC.clone().add(lat.clone().multiplyScalar(s * SEG.shoulderHalf));
      const handT = p.hands[i].clone();
      const wristT = handT.clone().add((p.handDir ? p.handDir[i] : V(0, 1, 0)).clone().multiplyScalar(-SEG.grip));
      const pole = p.elbowPole[i].clone().normalize();
      const { B: el, C: wr } = ik(sh, wristT, SEG.upper, SEG.fore, pole);
      S.upper.place(sh, el, pole.clone().negate());
      S.fore.place(el, wr, pole.clone().negate());
      S.hand.position.copy(wr);
      const hd = (p.handDir ? p.handDir[i] : wr.clone().sub(el)).clone().normalize();
      S.hand.quaternion.setFromUnitVectors(V(0, 1, 0), hd);
      this.joints[side + 'shoulder'].position.copy(sh); this.joints[side + 'elbow'].position.copy(el); this.joints[side + 'wrist'].position.copy(wr);
      S.grip = wr.clone().add(hd.multiplyScalar(SEG.grip));
    });
    return this.ref;
  }
}

// ---------------- equipment ----------------
export function barbell(scene, { plates = 1, len = 2.0 } = {}) {
  const M = materials(), g = new THREE.Group();
  const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.0145, 0.0145, len, 24), M.steel); bar.rotation.x = Math.PI / 2; bar.castShadow = true; g.add(bar);
  for (const s of [-1, 1]) {
    const sleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.42, 24), M.steel); sleeve.rotation.x = Math.PI / 2; sleeve.position.z = s * (len / 2 - 0.21); g.add(sleeve);
    for (let k = 0; k < plates; k++) {
      const pl = new THREE.Mesh(new THREE.CylinderGeometry(0.225, 0.225, 0.05, 56), M.plate); pl.rotation.x = Math.PI / 2; pl.position.z = s * (0.53 + k * 0.055); pl.castShadow = true; g.add(pl);
      const rim = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.006, 8, 64), M.plateRim); rim.position.z = s * (0.53 + k * 0.055 + 0.026); g.add(rim);
    }
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.03, 24), M.steel); col.rotation.x = Math.PI / 2; col.position.z = s * 0.49; g.add(col);
  }
  g.userData.kind = 'barbell'; scene.add(g); return g;
}
export function dumbbell(scene) {
  const M = materials(), g = new THREE.Group();
  const h = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.14, 16), M.steel); h.rotation.x = Math.PI / 2; g.add(h);
  g.userData.kind = 'dumbbell';
  for (const s of [-1, 1]) { const b = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.052, 0.06, 6), M.plate); b.rotation.x = Math.PI / 2; b.position.z = s * 0.1; b.castShadow = true; g.add(b); }
  scene.add(g); return g;
}
export function box(scene, w, h, d, x, y, z, mat) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat ?? materials().frame); m.userData.kind = 'box'; m.userData.size = [w, h, d]; m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true; scene.add(m); return m;
}

// ---------------- stage ----------------
export function stage(canvas, size) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
  renderer.setPixelRatio(1); renderer.setSize(size, size, false);
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 0.95;
  const scene = new THREE.Scene();
  // minimal dark gym: charcoal backdrop with a soft lighter band near the floor
  const bc = document.createElement('canvas'); bc.width = 4; bc.height = 256; const bg = bc.getContext('2d');
  const bgr = bg.createLinearGradient(0, 0, 0, 256); bgr.addColorStop(0, '#0b0b0d'); bgr.addColorStop(0.62, '#1c1c20'); bgr.addColorStop(1, '#111114');
  bg.fillStyle = bgr; bg.fillRect(0, 0, 4, 256);
  const bgt = new THREE.CanvasTexture(bc); bgt.colorSpace = THREE.SRGBColorSpace; scene.background = bgt;
  scene.fog = new THREE.Fog(0x16161a, 4.5, 9);
  const pm = new THREE.PMREMGenerator(renderer);
  scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.35;
  // soft studio light: large key from the front, two rim lights from behind, low fill
  const key = new THREE.DirectionalLight(0xfff6ee, 1.7); key.position.set(2.2, 4.0, 3.2); key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048); Object.assign(key.shadow.camera, { left: -2, right: 2, top: 2.5, bottom: -1, near: 0.5, far: 12 }); key.shadow.bias = -0.0004; key.shadow.radius = 8;
  scene.add(key);
  const rimL = new THREE.DirectionalLight(0xe8f0ff, 2.6); rimL.position.set(-3, 2.6, -2.2); scene.add(rimL);
  const rimR = new THREE.DirectionalLight(0xfff0e2, 2.0); rimR.position.set(-1.5, 2.2, 3.2); scene.add(rimR);
  const fill = new THREE.DirectionalLight(0xffffff, 0.35); fill.position.set(3, 0.8, 0.5); scene.add(fill);
  // matte rubber gym floor: speckled black rubber tiles (1 m) that fade into the dark
  const fc = document.createElement('canvas'); fc.width = fc.height = 512; const g = fc.getContext('2d');
  g.fillStyle = '#1f1f22'; g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 9000; i++) { const c = 24 + Math.random() * 26; g.fillStyle = `rgb(${c},${c},${c + 2})`; g.fillRect(Math.random() * 512, Math.random() * 512, 1.6, 1.6); }
  g.strokeStyle = 'rgba(0,0,0,.55)'; g.lineWidth = 3; g.strokeRect(0, 0, 512, 512);
  const floorTex = new THREE.CanvasTexture(fc); floorTex.colorSpace = THREE.SRGBColorSpace; floorTex.wrapS = floorTex.wrapT = THREE.RepeatWrapping; floorTex.repeat.set(18, 18); floorTex.anisotropy = 8;
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(18, 18), new THREE.MeshStandardMaterial({ map: floorTex, roughness: 0.96, metalness: 0 }));
  floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor);
  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 50);
  const composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera));
  composer.addPass(new UnrealBloomPass(new THREE.Vector2(size, size), 0.2, 0.4, 1.4));
  composer.addPass(new OutputPass());
  return { renderer, scene, camera, composer };
}

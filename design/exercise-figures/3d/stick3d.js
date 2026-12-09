// Stick-figure style: the same technique-driven rig drawn as clean rounded lines and a round head,
// with only the working muscles shown, as glowing red muscle bellies on the bones.
import * as THREE from 'three';
import { MAT } from './figure3d.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

export class StickFigure {
  constructor(scene, fig, { radius = 0.026, color = 0xf2ece8 } = {}) {
    this.fig = fig; this.scene = scene; this.r = radius;
    this.mat = new THREE.MeshStandardMaterial({ color, roughness: 0.45, metalness: 0.05 });
    this.red = new THREE.MeshStandardMaterial({ color: 0xff2d1f, emissive: 0xff1a0a, emissiveIntensity: 1.4, roughness: 0.4, transparent: true, opacity: 0.92 });
    this.cyl = new THREE.CylinderGeometry(1, 1, 1, 24);
    this.sph = new THREE.SphereGeometry(1, 24, 16);
    this.bones = []; this.balls = [];
    this.head = new THREE.Mesh(this.sph, this.mat); this.head.castShadow = true; scene.add(this.head);
    // the rig's own body is hidden; its worked muscles are re-skinned in red and kept
    scene.traverse((o) => {
      if (!o.isMesh) return;
      if (o.material === MAT.glow) { o.material = this.red; o.visible = true; o.userData.keep = true; }
      else if (o.material === MAT.ivory || o.material === MAT.joint || o.material === MAT.eye || o.material === MAT.seam) o.userData.hide = true;
    });
  }
  bone(i, a, b, r = this.r) {
    let m = this.bones[i];
    if (!m) { m = this.bones[i] = new THREE.Mesh(this.cyl, this.mat); m.castShadow = true; this.scene.add(m); }
    const d = b.clone().sub(a), L = d.length();
    m.position.copy(a).addScaledVector(d, 0.5); m.scale.set(r, L, r);
    m.quaternion.setFromUnitVectors(V(0, 1, 0), d.normalize());
  }
  ball(i, p, r = this.r) {
    let m = this.balls[i];
    if (!m) { m = this.balls[i] = new THREE.Mesh(this.sph, this.mat); m.castShadow = true; this.scene.add(m); }
    m.position.copy(p); m.scale.setScalar(r);
  }
  update() {
    const f = this.fig, J = f.joints, ref = f.ref;
    this.scene.traverse((o) => { if (o.userData.hide) o.visible = false; });
    const pel = ref.pel, neckBase = ref.C7;
    const headC = f.T.head.position.clone().add(V(0, 0.115, 0.02).applyQuaternion(f.T.head.quaternion));
    const shL = J.Lshoulder.position, shR = J.Rshoulder.position, hipL = J.Lhip.position, hipR = J.Rhip.position;
    const lines = [
      [pel, ref.T12], [ref.T12, neckBase], [neckBase, headC.clone().lerp(neckBase, 0.55)],
      [shL, shR], [hipL, hipR],
    ];
    for (const s of ['L', 'R']) {
      const S = f[s];
      lines.push([J[s + 'hip'].position, J[s + 'knee'].position], [J[s + 'knee'].position, J[s + 'ankle'].position]);
      const toe = S.foot.position.clone().add(V(0, -0.045, 0.17).applyQuaternion(S.foot.quaternion));
      lines.push([J[s + 'ankle'].position, toe]);
      lines.push([J[s + 'shoulder'].position, J[s + 'elbow'].position], [J[s + 'elbow'].position, J[s + 'wrist'].position]);
      lines.push([J[s + 'wrist'].position, S.grip]);
    }
    lines.forEach(([a, b], i) => this.bone(i, a, b));
    const pts = [pel, ref.T12, neckBase, shL, shR, hipL, hipR, ...['L', 'R'].flatMap((s) => ['hip', 'knee', 'ankle', 'shoulder', 'elbow', 'wrist'].map((j) => J[s + j].position)), f.L.grip, f.R.grip];
    pts.forEach((p, i) => this.ball(i, p, i >= pts.length - 2 ? this.r * 1.25 : this.r * 1.08));
    this.head.position.copy(headC); this.head.scale.setScalar(0.105);
  }
}

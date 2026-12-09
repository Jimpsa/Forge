// One continuous sculpted body: every limb shell and muscle of the rig becomes a signed-distance
// primitive, blended with smooth unions (soft where body parts join, tight between muscles so the
// muscle grooves stay), then meshed with marching cubes. Worked muscles colour the surface orange and glow.
import * as THREE from 'three';
import { MarchingCubes } from './vendor/addons/MarchingCubes.js';
import { MAT } from './figure3d.js';

const tmpM = new THREE.Matrix4(), tmpV = new THREE.Vector3();

export class SdfBody {
  constructor(scene, fig, res = 150) {
    this.fig = fig; this.res = res;
    const mat = new THREE.MeshPhysicalMaterial({ color: 0xffffff, vertexColors: true, roughness: 0.4, clearcoat: 0.55, clearcoatRoughness: 0.3, sheen: 0.35, sheenColor: 0xffe6d6 });
    mat.onBeforeCompile = (sh) => {
      sh.fragmentShader = sh.fragmentShader.replace('vec3 totalEmissiveRadiance = emissive;',
        'float gl0 = clamp((vColor.r - vColor.b - 0.2) * 1.6, 0.0, 1.0); vec3 totalEmissiveRadiance = emissive + vec3(1.0, 0.22, 0.03) * gl0 * 0.95;');
    };
    this.mc = new MarchingCubes(res, mat, false, true, 700000);
    this.mc.isolation = 0; this.mc.castShadow = true; this.mc.receiveShadow = true; this.mc.frustumCulled = false;
    scene.add(this.mc);
    this.sdf = new Float32Array(res ** 3); this.glow = new Float32Array(res ** 3);
    // hide the rig's own meshes (the sculpted body replaces them); keep eyes and face seam
    scene.traverse((o) => { if (o.isMesh && (o.material === MAT.ivory || o.material === MAT.joint || o.material === MAT.glow)) o.userData.rig = true; });
  }

  /** Collect primitives from the posed rig. */
  primitives() {
    const fig = this.fig, P = [];
    const isGlow = (m) => m.material === MAT.glow;
    fig.scene.updateMatrixWorld(true);
    // limb shells: piecewise rounded cones following the segment's radius profile
    const segs = [];
    for (const S of [fig.L, fig.R]) segs.push(S.thigh, S.shank, S.upper, S.fore);
    segs.push(fig.neck);
    for (const seg of segs) {
      const a = seg.g.position, y = tmpV.set(0, 1, 0).applyQuaternion(seg.g.quaternion).clone();
      const pr = seg.profile;
      for (let i = 0; i < pr.length - 1; i++) {
        const p0 = a.clone().add(y.clone().multiplyScalar(pr[i][0] * seg.len)), p1 = a.clone().add(y.clone().multiplyScalar(pr[i + 1][0] * seg.len));
        P.push({ type: 'cone', a: p0, b: p1, r1: pr[i][1], r2: pr[i + 1][1], k: seg === fig.neck ? 0.02 : 0.045, glow: 0 });
      }
    }
    // every ellipsoid (muscles, torso masses, head, hands, feet)
    fig.scene.traverse((o) => {
      if (!o.isMesh || !o.userData.rig || o.geometry.type !== 'SphereGeometry') return;
      if (Object.values(fig.joints).includes(o)) return;
      const parentSeg = o.parent && o.parent !== fig.scene;
      const muscle = parentSeg && (isGlow(o) || this.isMuscle(o));
      P.push({ type: o.userData.box ? 'box' : 'ell', round: o.userData.box ?? 0, inv: tmpM.copy(o.matrixWorld).invert().clone(), r: o.scale.clone(), k: o.userData.k ?? (muscle ? 0.009 : 0.05), glow: isGlow(o) ? 1 : 0 });
    });
    return P;
  }
  isMuscle(o) { for (const [, ms] of this.fig.allMuscles()) if (ms.includes(o)) return true; return false; }

  update(bounds) {
    this.fig.scene.traverse((o) => { if (o.userData.rig) o.visible = false; });
    const res = this.res, sdf = this.sdf, glow = this.glow, mc = this.mc;
    // grid box
    const c = bounds.getCenter(new THREE.Vector3()), h = bounds.getSize(new THREE.Vector3()).multiplyScalar(0.5);
    mc.position.copy(c); mc.scale.copy(h);
    sdf.fill(1e3); glow.fill(0);
    const half = res / 2, toW = (i, ax) => c.getComponent(ax) + ((i - half) / half) * h.getComponent(ax);
    const toI = (w, ax) => ((w - c.getComponent(ax)) / h.getComponent(ax)) * half + half;
    const xs = new Float32Array(res), ys = new Float32Array(res), zs = new Float32Array(res);
    for (let i = 0; i < res; i++) { xs[i] = toW(i, 0); ys[i] = toW(i, 1); zs[i] = toW(i, 2); }
    for (const p of this.primitives()) {
      // bounding box of the primitive in voxel indices
      let lo, hi;
      if (p.type === 'cone') { const r = Math.max(p.r1, p.r2) + p.k + 0.02; lo = p.a.clone().min(p.b).subScalar(r); hi = p.a.clone().max(p.b).addScalar(r); }
      else {
        const m = p.inv.clone().invert(), ctr = new THREE.Vector3().setFromMatrixPosition(m), r = Math.max(p.r.x, p.r.y, p.r.z) + p.k + 0.02;
        lo = ctr.clone().subScalar(r); hi = ctr.clone().addScalar(r);
      }
      const x0 = Math.max(0, Math.floor(toI(lo.x, 0))), x1 = Math.min(res - 1, Math.ceil(toI(hi.x, 0)));
      const y0 = Math.max(0, Math.floor(toI(lo.y, 1))), y1 = Math.min(res - 1, Math.ceil(toI(hi.y, 1)));
      const z0 = Math.max(0, Math.floor(toI(lo.z, 2))), z1 = Math.min(res - 1, Math.ceil(toI(hi.z, 2)));
      const k = p.k, g = p.glow;
      if (p.type === 'cone') {
        const ax = p.a.x, ay = p.a.y, az = p.a.z, bx = p.b.x - ax, by = p.b.y - ay, bz = p.b.z - az, bb = bx * bx + by * by + bz * bz || 1e-9;
        for (let z = z0; z <= z1; z++) for (let y = y0; y <= y1; y++) {
          const row = z * res * res + y * res;
          for (let x = x0; x <= x1; x++) {
            const px = xs[x] - ax, py = ys[y] - ay, pz = zs[z] - az;
            let t = (px * bx + py * by + pz * bz) / bb; t = t < 0 ? 0 : t > 1 ? 1 : t;
            const dx = px - bx * t, dy = py - by * t, dz = pz - bz * t;
            const d = Math.sqrt(dx * dx + dy * dy + dz * dz) - (p.r1 + (p.r2 - p.r1) * t);
            blend(row + x, d, k, g);
          }
        }
      } else {
        const e = p.inv.elements, rx = p.r.x, ry = p.r.y, rz = p.r.z;
        for (let z = z0; z <= z1; z++) for (let y = y0; y <= y1; y++) {
          const row = z * res * res + y * res;
          for (let x = x0; x <= x1; x++) {
            const wx = xs[x], wy = ys[y], wz = zs[z];
            // to unit-sphere space (matrixWorld includes the radii as scale)
            const ux = e[0] * wx + e[4] * wy + e[8] * wz + e[12], uy = e[1] * wx + e[5] * wy + e[9] * wz + e[13], uz = e[2] * wx + e[6] * wy + e[10] * wz + e[14];
            if (p.type === 'box') {
              // rounded box in metres: unit coords × half-sizes
              const rr = p.round, qx = Math.abs(ux * rx) - (rx - rr), qy = Math.abs(uy * ry) - (ry - rr), qz = Math.abs(uz * rz) - (rz - rr);
              const mx = Math.max(qx, 0), my = Math.max(qy, 0), mz = Math.max(qz, 0);
              blend(row + x, Math.sqrt(mx * mx + my * my + mz * mz) + Math.min(Math.max(qx, qy, qz), 0) - rr, k, g);
              continue;
            }
            const k0 = Math.sqrt(ux * ux + uy * uy + uz * uz);
            const k1 = Math.sqrt((ux / rx) ** 2 + (uy / ry) ** 2 + (uz / rz) ** 2) || 1e-9;
            blend(row + x, (k0 * (k0 - 1)) / k1, k, g);
          }
        }
      }
    }
    function blend(i, d, k, g) {
      const a = sdf[i];
      if (a > 0.5 && d > 0.5) return;
      const hh = Math.min(1, Math.max(0, 0.5 + (0.5 * (d - a)) / k)); // weight of the old value
      sdf[i] = d + (a - d) * hh - k * hh * (1 - hh);
      glow[i] = g + (glow[i] - g) * hh;
    }
    // field: inside positive; colours: ivory → Voimo orange
    const f = mc.field, pal = mc.palette;
    for (let i = 0; i < f.length; i++) {
      f[i] = -sdf[i];
      const g0 = Math.min(1, Math.max(0, (glow[i] - 0.12) / 0.45)), gl = g0 * g0 * (3 - 2 * g0);
      pal[i * 3] = 0.74 + (0.92 - 0.74) * gl; pal[i * 3 + 1] = 0.70 + (0.2 - 0.70) * gl; pal[i * 3 + 2] = 0.66 + (0.03 - 0.66) * gl;
    }
    mc.normal_cache.fill(0);
    mc.update();
  }
}

// One continuous sculpted body: every limb shell and muscle of the rig becomes a signed-distance
// primitive, blended with smooth unions (soft where body parts join, tight between muscles so the
// muscle grooves stay), then meshed with marching cubes. Worked muscles colour the surface orange and glow.
import * as THREE from 'three';
import { MarchingCubes } from './vendor/addons/MarchingCubes.js';
import { MAT } from './figure3d.js';

const tmpM = new THREE.Matrix4(), tmpV = new THREE.Vector3();
// Apparel look: skin, fitted charcoal t-shirt, black shorts, white socks, dark trainers (white sole added by height)
export const COL = { skin: [0.5, 0.29, 0.19], shirt: [0.07, 0.075, 0.085], shorts: [0.008, 0.008, 0.009], sock: [0.62, 0.62, 0.6], shoe: [0.018, 0.018, 0.02], hair: [0.012, 0.008, 0.006] };

export class SdfBody {
  constructor(scene, fig, res = 150) {
    this.fig = fig; this.res = res;
    const mat = new THREE.MeshPhysicalMaterial({ color: 0xffffff, vertexColors: true, roughness: 0.62, clearcoat: 0.12, clearcoatRoughness: 0.5, sheen: 0.5, sheenColor: 0x9a8c86 });
    this.mc = new MarchingCubes(res, mat, false, true, 700000);
    this.mc.isolation = 0; this.mc.castShadow = true; this.mc.receiveShadow = true; this.mc.frustumCulled = false;
    scene.add(this.mc);
    this.sdf = new Float32Array(res ** 3); this.cr = new Float32Array(res ** 3); this.cg = new Float32Array(res ** 3); this.cb = new Float32Array(res ** 3);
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
        const t0 = pr[i][0], thigh = fig.L.thigh === seg || fig.R.thigh === seg, upper = fig.L.upper === seg || fig.R.upper === seg, shank = fig.L.shank === seg || fig.R.shank === seg;
        const col = thigh && t0 < 0.5 ? COL.shorts : upper && t0 < 0.3 ? COL.shirt : shank && t0 >= 0.6 ? COL.sock : COL.skin;
        const cut = this.cutOf(seg);
        const inflate = col === COL.shorts ? 0.008 : col === COL.shirt ? 0.004 : 0;
        P.push({ type: 'cone', a: p0, b: p1, r1: pr[i][1] + inflate, r2: pr[i + 1][1] + inflate, k: seg === fig.neck ? 0.02 : 0.045, col, cut });
      }
    }
    // every ellipsoid (muscles, torso masses, head, hands, feet)
    fig.scene.traverse((o) => {
      if (!o.isMesh || !o.userData.rig || o.geometry.type !== 'SphereGeometry') return;
      if (Object.values(fig.joints).includes(o)) return;
      const parentSeg = o.parent && o.parent !== fig.scene;
      const muscle = parentSeg && (isGlow(o) || this.isMuscle(o));
      const col = this.regionOf(o);
      const segOf = [fig.L, fig.R].flatMap((S) => [S.thigh, S.upper, S.shank]).find((sg) => sg.g === o.parent);
      const cut = segOf ? this.cutOf(segOf) : undefined;
      const soft = col === COL.shirt || col === COL.shorts || (cut && cut.top !== COL.skin); // fabric smooths over muscle detail
      P.push({ type: o.userData.box ? 'box' : 'ell', round: o.userData.box ?? 0, inv: tmpM.copy(o.matrixWorld).invert().clone(), r: o.scale.clone(), k: o.userData.k ?? (muscle ? (soft ? 0.045 : 0.009) : 0.05), col, cut });
    });
    return P;
  }
  /** Clothing edge along a limb: colour above/below a fraction of its length (shorts hem, sleeve, socks). */
  cutOf(seg) {
    const f = this.fig;
    const a = seg.g.position.clone(), dir = new THREE.Vector3(0, 1, 0).applyQuaternion(seg.g.quaternion);
    if (seg === f.L.thigh || seg === f.R.thigh) return { a, dir, at: 0.5 * seg.len, top: COL.shorts, bottom: COL.skin };
    if (seg === f.L.upper || seg === f.R.upper) return { a, dir, at: 0.33 * seg.len, top: COL.shirt, bottom: COL.skin };
    if (seg === f.L.shank || seg === f.R.shank) return { a, dir, at: 0.66 * seg.len, top: COL.skin, bottom: COL.sock };
    return undefined;
  }
  regionOf(o) {
    const f = this.fig, par = o.parent;
    if (o.userData.region) return COL[o.userData.region];
    if (par === f.T.thorax || par === f.T.abdomen) return COL.shirt;
    if (par === f.T.pelvis) return COL.shorts;
    if (par === f.L.foot || par === f.R.foot) return COL.shoe;
    for (const S of [f.L, f.R]) {
      if (par === S.thigh.g) return o.position.y / S.thigh.len < 0.6 ? COL.shorts : COL.skin;
      if (par === S.upper.g) return o.position.y / S.upper.len < 0.3 ? COL.shirt : COL.skin;
    }
    return COL.skin;
  }
  isMuscle(o) { for (const [, ms] of this.fig.allMuscles()) if (ms.includes(o)) return true; return false; }

  update(bounds) {
    this.fig.scene.traverse((o) => { if (o.userData.rig) o.visible = false; });
    const res = this.res, sdf = this.sdf, cr = this.cr, cg = this.cg, cb = this.cb, mc = this.mc;
    // grid box
    const c = bounds.getCenter(new THREE.Vector3()), h = bounds.getSize(new THREE.Vector3()).multiplyScalar(0.5);
    mc.position.copy(c); mc.scale.copy(h);
    sdf.fill(1e3);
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
      const k = p.k, g = p.col;
      if (p.type === 'cone') {
        const ax = p.a.x, ay = p.a.y, az = p.a.z, bx = p.b.x - ax, by = p.b.y - ay, bz = p.b.z - az, bb = bx * bx + by * by + bz * bz || 1e-9;
        for (let z = z0; z <= z1; z++) for (let y = y0; y <= y1; y++) {
          const row = z * res * res + y * res;
          for (let x = x0; x <= x1; x++) {
            const px = xs[x] - ax, py = ys[y] - ay, pz = zs[z] - az;
            let t = (px * bx + py * by + pz * bz) / bb; t = t < 0 ? 0 : t > 1 ? 1 : t;
            const dx = px - bx * t, dy = py - by * t, dz = pz - bz * t;
            const d = Math.sqrt(dx * dx + dy * dy + dz * dz) - (p.r1 + (p.r2 - p.r1) * t);
            blend(row + x, d, k, p.cut ? cutCol(p.cut, xs[x], ys[y], zs[z]) : g);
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
              blend(row + x, Math.sqrt(mx * mx + my * my + mz * mz) + Math.min(Math.max(qx, qy, qz), 0) - rr, k, p.cut ? cutCol(p.cut, wx, wy, wz) : g);
              continue;
            }
            const k0 = Math.sqrt(ux * ux + uy * uy + uz * uz);
            const k1 = Math.sqrt((ux / rx) ** 2 + (uy / ry) ** 2 + (uz / rz) ** 2) || 1e-9;
            blend(row + x, (k0 * (k0 - 1)) / k1, k, p.cut ? cutCol(p.cut, wx, wy, wz) : g);
          }
        }
      }
    }
    function cutCol(c, x, y, z) { return (x - c.a.x) * c.dir.x + (y - c.a.y) * c.dir.y + (z - c.a.z) * c.dir.z < c.at ? c.top : c.bottom; }
    function blend(i, d, k, g) {
      const a = sdf[i];
      if (a > 0.5 && d > 0.5) return;
      const hh = Math.min(1, Math.max(0, 0.5 + (0.5 * (d - a)) / k)); // weight of the old value
      sdf[i] = d + (a - d) * hh - k * hh * (1 - hh);
      if (a >= 1e3) { cr[i] = g[0]; cg[i] = g[1]; cb[i] = g[2]; return; }
      // colour follows the nearer surface with a narrow band, so seams (sleeve, shorts hem, socks) stay crisp
      const w = Math.min(1, Math.max(0, 0.5 + (0.5 * (d - a)) / 0.005));
      cr[i] = g[0] + (cr[i] - g[0]) * w; cg[i] = g[1] + (cg[i] - g[1]) * w; cb[i] = g[2] + (cb[i] - g[2]) * w;
    }
    // field: inside positive; colours from the blended regions, white rubber sole on the shoes
    const f = mc.field, pal = mc.palette, n2 = res * res;
    for (let i = 0; i < f.length; i++) {
      f[i] = -sdf[i];
      const wy = ys[Math.floor(i / res) % res];
      const shoe = cr[i] < 0.05 && wy < 0.028;
      pal[i * 3] = shoe ? 0.7 : cr[i]; pal[i * 3 + 1] = shoe ? 0.7 : cg[i]; pal[i * 3 + 2] = shoe ? 0.68 : cb[i];
    }
    void n2;
    mc.normal_cache.fill(0);
    mc.update();
  }
}

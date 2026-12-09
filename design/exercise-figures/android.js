// Voimo exercise figure: a sleek ivory android (side view) with sculpted, shaded limbs, dark joint seams and
// worked muscles glowing orange. Pure function: renderFigure(exercise, t) → SVG string; t in [0, 1) loops.
// Prototype for the app; the same code moves into src/ once the style is approved.
(function (root) {
  const IVORY = ['#b8ada7', '#f7f2ed', '#ddd3cd'];      // shadow edge, highlight, mid
  const IVORY_FAR = ['#6f6662', '#a59a95', '#8c827d'];
  const SEAM = '#3a3236', SEAM_FAR = '#221d20';
  const GLOW = ['#ff6a2b', '#ffb547'];
  const W = { thigh: [9.5, 6.5], shin: [6.5, 4.2], upper: [6, 4.8], fore: [4.8, 3.6], neck: [4, 4] };
  let gid = 0;
  const f = (n) => n.toFixed(2);
  const ease = (x) => 0.5 - Math.cos(Math.PI * x) / 2;
  const mix = (a, b, k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k];

  // Pose at time t: keyframes A → B → A with easing (and an optional hold at each end).
  function pose(ex, t) {
    const k = ease(t < 0.5 ? Math.min(1, t / 0.42) : Math.min(1, (1 - t) / 0.42));
    const P = {};
    for (const j in ex.A) P[j] = mix(ex.A[j], ex.B[j] ?? ex.A[j], k);
    return P;
  }
  // A tapered capsule from p (radius r1) to q (radius r2), shaded like a cylinder lit from the upper left.
  function limb(p, q, r1, r2, tones, defs) {
    const dx = q[0] - p[0], dy = q[1] - p[1], L = Math.hypot(dx, dy) || 1, nx = -dy / L, ny = dx / L;
    const a = Math.atan2(dy, dx);
    const id = 'g' + gid++;
    // gradient across the limb, from the shadow side to the lit side
    const s = nx * -0.7 + ny * -0.7 > 0 ? 1 : -1;
    defs.push(`<linearGradient id="${id}" gradientUnits="userSpaceOnUse" x1="${f(p[0] - nx * r1 * s)}" y1="${f(p[1] - ny * r1 * s)}" x2="${f(p[0] + nx * r1 * s)}" y2="${f(p[1] + ny * r1 * s)}"><stop offset="0" stop-color="${tones[0]}"/><stop offset=".62" stop-color="${tones[1]}"/><stop offset="1" stop-color="${tones[2]}"/></linearGradient>`);
    const P1 = [p[0] + nx * r1, p[1] + ny * r1], P2 = [q[0] + nx * r2, q[1] + ny * r2], P3 = [q[0] - nx * r2, q[1] - ny * r2], P4 = [p[0] - nx * r1, p[1] - ny * r1];
    const d = `M${f(P1[0])} ${f(P1[1])} L${f(P2[0])} ${f(P2[1])} A${r2} ${r2} 0 0 1 ${f(P3[0])} ${f(P3[1])} L${f(P4[0])} ${f(P4[1])} A${r1} ${r1} 0 0 1 ${f(P1[0])} ${f(P1[1])}Z`;
    void a;
    return `<path d="${d}" fill="url(#${id})"/>`;
  }
  // A ball joint: dark seam ring with a shaded sphere inside.
  function joint(c, r, far, defs) {
    const id = 'j' + gid++;
    defs.push(`<radialGradient id="${id}" cx="35%" cy="30%" r="75%"><stop offset="0" stop-color="${far ? '#b4a9a4' : '#fffaf5'}"/><stop offset="1" stop-color="${far ? '#6a615d' : '#b3a8a2'}"/></radialGradient>`);
    return `<circle cx="${f(c[0])}" cy="${f(c[1])}" r="${f(r + 1.3)}" fill="${far ? SEAM_FAR : SEAM}"/><circle cx="${f(c[0])}" cy="${f(c[1])}" r="${f(r)}" fill="url(#${id})"/>`;
  }
  function ring(p, q, k, r, far) {
    const dx = q[0] - p[0], dy = q[1] - p[1], L = Math.hypot(dx, dy) || 1, nx = -dy / L, ny = dx / L, c = mix(p, q, k);
    return `<path d="M${f(c[0] + nx * r)} ${f(c[1] + ny * r)} L${f(c[0] - nx * r)} ${f(c[1] - ny * r)}" stroke="${far ? SEAM_FAR : SEAM}" stroke-width=".6" opacity=".5"/>`;
  }
  // Glowing muscle on a segment: an orange core with fibre lines, softly blurred.
  function muscle(p, q, r, t0, t1, shift, defs) {
    const dx = q[0] - p[0], dy = q[1] - p[1], L = Math.hypot(dx, dy) || 1, nx = -dy / L, ny = dx / L;
    const a = mix(p, q, t0), b = mix(p, q, t1);
    const o = (pt, k) => [pt[0] + nx * k, pt[1] + ny * k];
    const id = 'm' + gid++;
    defs.push(`<linearGradient id="${id}" gradientUnits="userSpaceOnUse" x1="${f(a[0])}" y1="${f(a[1])}" x2="${f(b[0])}" y2="${f(b[1])}"><stop offset="0" stop-color="${GLOW[0]}"/><stop offset=".5" stop-color="${GLOW[1]}"/><stop offset="1" stop-color="${GLOW[0]}"/></linearGradient>`);
    const c1 = o(a, shift), c2 = o(b, shift);
    let s = `<g filter="url(#vglow)"><path d="M${f(c1[0])} ${f(c1[1])} L${f(c2[0])} ${f(c2[1])}" stroke="url(#${id})" stroke-width="${f(r * 2)}" stroke-linecap="round" opacity=".92"/>`;
    for (const k of [-0.45, 0, 0.45]) {
      const u = o(a, shift + r * k), v = o(b, shift + r * k);
      s += `<path d="M${f(u[0])} ${f(u[1])} L${f(v[0])} ${f(v[1])}" stroke="#ffe2b8" stroke-width=".55" stroke-linecap="round" opacity=".75"/>`;
    }
    return s + '</g>';
  }
  // Torso: a sculpted shell (wide chest, narrow waist) with plate seams, then a dark hip housing.
  function torso(J, far, defs, hl) {
    const sh = J.sh, hip = J.hip, dx = sh[0] - hip[0], dy = sh[1] - hip[1], L = Math.hypot(dx, dy) || 1;
    const ux = dx / L, uy = dy / L, nx = -uy, ny = ux;            // u: hip→shoulder, n: front
    const at = (k, w) => [hip[0] + ux * L * k + nx * w, hip[1] + uy * L * k + ny * w];
    const front = [at(0.08, 9.5), at(0.42, 10.5), at(0.76, 14.5), at(0.97, 11.5)];
    const back = [at(0.97, -10.5), at(0.74, -12.5), at(0.42, -10.5), at(0.08, -11)];
    const pts = [...front, ...back];
    const id = 't' + gid++;
    defs.push(`<linearGradient id="${id}" gradientUnits="userSpaceOnUse" x1="${f(at(0.5, -12)[0])}" y1="${f(at(0.5, -12)[1])}" x2="${f(at(0.5, 12)[0])}" y2="${f(at(0.5, 12)[1])}"><stop offset="0" stop-color="${far ? IVORY_FAR[0] : IVORY[0]}"/><stop offset=".55" stop-color="${far ? IVORY_FAR[1] : IVORY[1]}"/><stop offset="1" stop-color="${far ? IVORY_FAR[2] : IVORY[2]}"/></linearGradient>`);
    const d = 'M' + pts.map((p) => `${f(p[0])} ${f(p[1])}`).join(' L') + 'Z';
    let s = `<path d="${d}" fill="url(#${id})" stroke="${SEAM}" stroke-width=".8" stroke-linejoin="round"/>`;
    // plate seams: collarbone, chest plate, abdominal plates
    const seam = (k1, w1, k2, w2) => { const a = at(k1, w1), b = at(k2, w2); return `<path d="M${f(a[0])} ${f(a[1])} L${f(b[0])} ${f(b[1])}" stroke="${SEAM}" stroke-width=".7" opacity=".55"/>`; };
    s += seam(0.62, 12.5, 0.66, -2) + seam(0.44, 10, 0.46, 0) + seam(0.3, 9.6, 0.31, 1) + seam(0.18, 9.2, 0.18, 1);
    for (const m of hl) {
      if (m === 'chest') s += muscle(at(0.6, 9.5), at(0.92, 9), 3.2, 0, 1, 0, defs);
      if (m === 'abs') s += muscle(at(0.15, 7.5), at(0.55, 7.5), 2.8, 0, 1, 0, defs);
      if (m === 'back') s += muscle(at(0.35, -8), at(0.9, -8.5), 3.4, 0, 1, 0, defs);
      if (m === 'lowback') s += muscle(at(0.08, -7.5), at(0.4, -7.5), 2.8, 0, 1, 0, defs);
    }
    // hip housing
    s += `<circle cx="${f(hip[0])}" cy="${f(hip[1])}" r="9.6" fill="${SEAM}"/><circle cx="${f(hip[0])}" cy="${f(hip[1])}" r="7.6" fill="url(#hipg)"/>`;
    defs.push('<radialGradient id="hipg" cx="38%" cy="30%" r="80%"><stop offset="0" stop-color="#efe7e1"/><stop offset="1" stop-color="#9d928d"/></radialGradient>');
    if (hl.includes('glutes')) s += muscle(at(0.16, -7.5), at(-0.12, -6), 3.6, 0, 1, 0, defs);
    return s;
  }
  function head(J, defs) {
    const sh = J.sh, hip = J.hip, dx = sh[0] - hip[0], dy = sh[1] - hip[1], L = Math.hypot(dx, dy) || 1;
    const ux = dx / L, uy = dy / L;
    const neckTop = [sh[0] + ux * 9, sh[1] + uy * 9];
    const c = J.head ?? [sh[0] + ux * 17 + 2, sh[1] + uy * 17];
    const id = 'h' + gid++;
    defs.push(`<radialGradient id="${id}" cx="40%" cy="28%" r="85%"><stop offset="0" stop-color="#fffaf5"/><stop offset=".65" stop-color="#e2d8d2"/><stop offset="1" stop-color="#a39893"/></radialGradient>`);
    // up = direction hip→shoulder; the face looks along the torso's front
    const ang = Math.atan2(uy, ux) * 180 / Math.PI + 90;
    const face = 'M-6.8 3 C-8.6 -4 -6.4 -10.6 0.2 -11 C5.6 -11.2 8 -7.6 7.9 -3.6 L8.3 -2.4 L7.6 -1.6 L9.2 1.6 L7.7 2.3 L7.9 4.2 L7.2 5 L7.4 6.6 C6.6 8.6 4.2 9.4 1.4 9.2 C-2.6 8.8 -5.6 7.4 -6.8 3Z';
    return limb(sh, neckTop, 3.8, 3.2, IVORY, defs) +
      `<g transform="translate(${f(c[0])} ${f(c[1])}) rotate(${f(ang)})">` +
      `<path d="${face}" fill="url(#${id})" stroke="${SEAM}" stroke-width=".8" stroke-linejoin="round"/>` +
      // faceplate seam (Westworld host: a clean mask edge in front of the ear), ear disc, temple line, eye slit
      `<path d="M2.6 -10.6 C1.2 -5 1.4 2 3.4 8.9" stroke="${SEAM}" stroke-width=".65" fill="none" opacity=".55"/>` +
      `<circle cx="-0.6" cy="-0.4" r="2.1" fill="none" stroke="${SEAM}" stroke-width=".6" opacity=".6"/>` +
      `<path d="M4.6 -3.4 L7.2 -3.1" stroke="#ff8a3d" stroke-width=".9" stroke-linecap="round" filter="url(#vglow)" opacity=".9"/>` +
      `<path d="M-5.8 -6.5 C-3 -9.6 2 -10.4 5.6 -8.2" stroke="#fff" stroke-width=".7" fill="none" opacity=".55"/></g>`;
  }
  function side(J, far, defs, hl) {
    const T = far ? IVORY_FAR : IVORY;
    let s = '';
    // leg
    s += limb(J.hip, J.kn, W.thigh[0], W.thigh[1], T, defs);
    if (!far) for (const m of hl) {
      if (m === 'quads') s += muscle(J.hip, J.kn, 3.6, 0.15, 0.85, 3, defs);
      if (m === 'hams') s += muscle(J.hip, J.kn, 3.4, 0.15, 0.85, -3.5, defs);
    }
    s += ring(J.hip, J.kn, 0.42, 8.4, far);
    s += limb(J.kn, J.an, W.shin[0], W.shin[1], T, defs) + ring(J.kn, J.an, 0.62, 4.9, far);
    if (!far && hl.includes('calves')) s += muscle(J.kn, J.an, 2.6, 0.12, 0.55, -1.5, defs);
    s += limb(J.an, J.toe, 3.6, 2.6, T, defs) + joint(J.kn, 4.2, far, defs) + joint(J.an, 2.9, far, defs);
    return s;
  }
  function arm(J, far, defs, hl) {
    const T = far ? IVORY_FAR : IVORY;
    let s = joint(J.sh, 5.4, far, defs) + limb(J.sh, J.el, W.upper[0], W.upper[1], T, defs);
    if (!far) for (const m of hl) {
      if (m === 'shoulders') s += muscle(J.sh, J.el, 3.3, 0.0, 0.32, 0, defs);
      if (m === 'biceps') s += muscle(J.sh, J.el, 2.7, 0.3, 0.88, 1.8, defs);
      if (m === 'triceps') s += muscle(J.sh, J.el, 2.7, 0.3, 0.88, -1.8, defs);
    }
    s += limb(J.el, J.wr, W.fore[0], W.fore[1], T, defs) + joint(J.el, 3.6, far, defs);
    const hd = [J.wr[0] + (J.wr[0] - J.el[0]) * 0.18, J.wr[1] + (J.wr[1] - J.el[1]) * 0.18];
    s += limb(J.wr, hd, 3.2, 3.6, T, defs) + joint(J.wr, 2.2, far, defs);
    return s;
  }
  const farOf = (J) => Object.fromEntries(Object.entries(J).map(([k, v]) => [k, [v[0] - 4.5, v[1] - 1.5]]));
  function plate(c, r = 16) {
    return `<circle cx="${f(c[0])}" cy="${f(c[1])}" r="${r}" fill="#2b2428" stroke="#141013" stroke-width="2"/><circle cx="${f(c[0])}" cy="${f(c[1])}" r="${r * 0.62}" fill="none" stroke="#3d3539" stroke-width="2.2"/><circle cx="${f(c[0])}" cy="${f(c[1])}" r="3.2" fill="#8a7f7a"/>`;
  }
  function dumbbell(c) {
    return `<circle cx="${f(c[0])}" cy="${f(c[1])}" r="7.5" fill="#2b2428" stroke="#141013" stroke-width="1.6"/><circle cx="${f(c[0])}" cy="${f(c[1])}" r="2.4" fill="#8a7f7a"/>`;
  }

  function fit(ex) {
    const pts = [...Object.values(ex.A), ...Object.values(ex.B)].concat(ex.extent ?? []);
    let x0 = Math.min(...pts.map((p) => p[0])) - 22, x1 = Math.max(...pts.map((p) => p[0])) + 22;
    let y0 = Math.min(...pts.map((p) => p[1])) - 34, y1 = 186;
    const size = Math.max(x1 - x0, y1 - y0, 120), cx = (x0 + x1) / 2;
    return `${f(cx - size / 2)} ${f(y1 - size)} ${f(size)} ${f(size)}`;
  }
  function renderFigure(ex, t) {
    gid = 0;
    const J = pose(ex, t), F = farOf(J), defs = [], hl = ex.muscles;
    const props = ex.props ? ex.props(J) : { back: '', front: '' };
    let body = props.back || '';
    body += arm(F, true, defs, hl) + side(F, true, defs, hl);
    if (props.mid) body += props.mid;
    body += torso(J, false, defs, hl) + head(J, defs) + side(J, false, defs, hl);
    if (props.beforeArm) body += props.beforeArm;
    body += arm(J, false, defs, hl) + (props.front || '');
    const vb = ex._vb ?? (ex._vb = fit(ex));
    return `<svg viewBox="${vb}" xmlns="http://www.w3.org/2000/svg"><defs><filter id="vglow" x="-60%" y="-60%" width="220%" height="220%"><feGaussianBlur stdDeviation="1.6" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>${defs.join('')}</defs>` +
      `<ellipse cx="100" cy="181" rx="52" ry="5" fill="#000" opacity=".45"/>${body}</svg>`;
  }

  // ---------------- exercises (side view, facing right; floor at y = 178) ----------------
  const stand = (o = {}) => ({ sh: [100, 62], el: [100, 86], wr: [100, 108], hip: [100, 108], kn: [101, 143], an: [100, 176], toe: [113, 177], ...o });
  const EX = {
    'Back Squat': {
      muscles: ['quads', 'glutes'],
      A: stand({ el: [86, 74], wr: [95, 60] }),
      B: { sh: [97, 92], el: [82, 100], wr: [91, 89], hip: [74, 132], kn: [111, 141], an: [100, 176], toe: [113, 177] },
      props: (J) => ({ beforeArm: plate([J.sh[0] - 3, J.sh[1] - 3]) }),
    },
    'Bench Press': {
      muscles: ['chest', 'triceps', 'shoulders'],
      extent: [[36, 178], [166, 178]],
      A: { head: [48, 121], sh: [66, 124], el: [68, 101], wr: [70, 79], hip: [121, 124], kn: [148, 146], an: [148, 176], toe: [160, 177] },
      B: { head: [48, 121], sh: [66, 124], el: [78, 131], wr: [82, 110], hip: [121, 124], kn: [148, 146], an: [148, 176], toe: [160, 177] },
      props: (J) => ({
        back: '<rect x="40" y="133" width="98" height="9" rx="4.5" fill="#3d3539"/><rect x="48" y="142" width="7" height="36" rx="2" fill="#2b2428"/><rect x="123" y="142" width="7" height="36" rx="2" fill="#2b2428"/>',
        front: plate([J.wr[0], J.wr[1] - 2]),
      }),
    },
    'Deadlift': {
      muscles: ['hams', 'glutes', 'lowback', 'back'],
      A: { sh: [106, 110], el: [106, 134], wr: [106, 157], hip: [79, 128], kn: [111, 150], an: [100, 176], toe: [113, 177] },
      B: stand({ sh: [101, 62], el: [101, 87], wr: [101, 110] }),
      props: (J) => ({ front: plate([J.wr[0], J.wr[1] + 2]) }),
    },
    'Lat Pulldown': {
      muscles: ['back', 'biceps'],
      extent: [[70, 4], [162, 178]],
      A: { sh: [100, 96], el: [104, 72], wr: [108, 48], hip: [100, 140], kn: [131, 142], an: [131, 176], toe: [143, 177] },
      B: { sh: [100, 96], el: [90, 116], wr: [108, 103], hip: [100, 140], kn: [131, 142], an: [131, 176], toe: [143, 177] },
      props: (J) => ({
        back: '<rect x="150" y="8" width="8" height="170" rx="3" fill="#2b2428"/><rect x="104" y="8" width="54" height="7" rx="3.5" fill="#2b2428"/><circle cx="110" cy="17" r="5" fill="#3d3539"/><rect x="76" y="143" width="48" height="8" rx="4" fill="#3d3539"/><rect x="95" y="151" width="7" height="27" fill="#2b2428"/><circle cx="131" cy="128" r="6.5" fill="#3d3539"/>' +
          `<path d="M110 20 L${J.wr[0]} ${J.wr[1]}" stroke="#7d716c" stroke-width="1.4"/>`,
        front: `<rect x="${J.wr[0] - 3}" y="${J.wr[1] - 2}" width="18" height="4" rx="2" fill="#4a4146"/>`,
      }),
    },
    'Dumbbell Curl': {
      muscles: ['biceps'],
      A: stand({ el: [99, 87], wr: [100, 111] }),
      B: stand({ el: [99, 87], wr: [117, 69] }),
      props: (J) => ({ front: dumbbell(J.wr) }),
    },
    'Overhead Press': {
      muscles: ['shoulders', 'triceps'],
      A: stand({ el: [95, 82], wr: [106, 64], head: [103, 45] }),
      B: stand({ el: [102, 40], wr: [102, 16], head: [99, 46] }),
      props: (J) => ({ front: plate([J.wr[0], J.wr[1] - 1]) }),
    },
  };
  root.VoimoFigure = { renderFigure, EX };
})(typeof window !== 'undefined' ? window : globalThis);

/* heroes.js : personnages héroïques de face (esprit D&D / Maîtres de l'Univers).
   Chaque membre a un PROFIL anatomique (biceps, mollet, avant-bras qui s'évase…) et suit un squelette d'articulations :
   on obtient l'anatomie d'un dessin ET l'animation d'un squelette. */
(function (root) {
  'use strict';
  const { Spr, mix, ramp } = root.PixLib;
  const rad = d => d * Math.PI / 180;
  const dir = t => [Math.sin(rad(t)), Math.cos(rad(t))];       // 0 = bas, 90 = côté, 180 = haut (positif = vers l'extérieur)
  const W = 80, H = 100, CX = 40, GY = 95;

  // polygone suivant un segment avec un profil de demi-largeurs [[t,hw],…]
  function limbPoly(x1, y1, x2, y2, prof) {
    const dx = x2 - x1, dy = y2 - y1, L = Math.hypot(dx, dy) || 1, nx = -dy / L, ny = dx / L;
    const at = t => { for (let i = 1; i < prof.length; i++) if (t <= prof[i][0]) { const a = prof[i - 1], b = prof[i], k = (t - a[0]) / (b[0] - a[0] || 1); return a[1] + (b[1] - a[1]) * k; } return prof[prof.length - 1][1]; };
    const A = [], B = [];
    for (let i = 0; i <= 14; i++) { const t = i / 14, w = at(t), px = x1 + dx * t, py = y1 + dy * t; A.push([px + nx * w, py + ny * w]); B.push([px - nx * w, py - ny * w]); }
    return A.concat(B.reverse());
  }
  const mir = (pts, cx) => pts.map(([x, y]) => [2 * cx - x, y]);

  // ---------- armes ----------
  function broadsword(s, x, y, t, len, c) {
    const d = dir(t), n = [-d[1], d[0]], hw = 3.2;
    const tip = [x + d[0] * len, y + d[1] * len], b0 = [x + d[0] * 5, y + d[1] * 5];
    const L = [[b0[0] + n[0] * hw, b0[1] + n[1] * hw], [tip[0] + d[0] * 0, tip[1]], b0];
    const Rr = [[b0[0] - n[0] * hw, b0[1] - n[1] * hw], tip, b0];
    const mL = s.M().poly([[b0[0] + n[0] * hw, b0[1] + n[1] * hw], [tip[0] - d[0] * 3 + n[0] * .8, tip[1] - d[1] * 3 + n[1] * .8], tip, b0]);
    const mR = s.M().poly([[b0[0] - n[0] * hw, b0[1] - n[1] * hw], [tip[0] - d[0] * 3 - n[0] * .8, tip[1] - d[1] * 3 - n[1] * .8], tip, b0]);
    const u = s.M(); u.each((px, py) => { if (mL.get(px, py) || mR.get(px, py)) u.set(px, py, 1); }); s.ring(u);
    s.commit(mL, c.bladeL || '#e4ecf4', { noRing: 1, flat: 1 }); s.commit(mR, c.bladeR || '#8e9db0', { noRing: 1, flat: 1 });
    s.line(x + d[0] * 6, y + d[1] * 6, tip[0] - d[0] * 4, tip[1] - d[1] * 4, c.fuller || '#6a7a90');
    s.cap(x + n[0] * 6.5, y + n[1] * 6.5, x - n[0] * 6.5, y - n[1] * 6.5, 3, 3, c.guard || '#d8a840', { deep: 1 });
    s.cap(x + d[0] * 5.5, y + d[1] * 5.5, x - d[0] * 5, y - d[1] * 5, 3, 3, c.grip || '#6a3a22', { flat: 1 });
    s.ell(x - d[0] * 6.5, y - d[1] * 6.5, 2.4, 2.4, c.guard || '#d8a840');
  }
  function axe2(s, x, y, t, len, c) {
    const d = dir(t), n = [-d[1], d[0]];
    s.cap(x - d[0] * 8, y - d[1] * 8, x + d[0] * len, y + d[1] * len, 3.4, 3.4, c.wood || '#6a4226', { flat: 1 });
    const bx = x + d[0] * (len - 7), by = y + d[1] * (len - 7);
    s.pol([[bx + n[0] * 2, by + n[1] * 2], [bx + n[0] * 14 + d[0] * 5, by + n[1] * 14 + d[1] * 5], [bx + n[0] * 15 - d[0] * 8, by + n[1] * 15 - d[1] * 8], [bx + n[0] * 2 - d[0] * 7, by + n[1] * 2 - d[1] * 7]], c.head || '#9fb0c4', { deep: 1 });
    s.pol([[bx - n[0] * 2, by - n[1] * 2], [bx - n[0] * 10 + d[0] * 3, by - n[1] * 10 + d[1] * 3], [bx - n[0] * 2 - d[0] * 6, by - n[1] * 2 - d[1] * 6]], c.head || '#9fb0c4', { deep: 1 });
  }
  function staff(s, x, y, t, len, c) {
    const d = dir(t);
    s.cap(x - d[0] * 14, y - d[1] * 14, x + d[0] * len, y + d[1] * len, 3, 2.6, c.wood || '#5a3a24', { flat: 1 });
    const ox = x + d[0] * (len + 3), oy = y + d[1] * (len + 3);
    s.cap(ox - 4, oy + 3, ox - 5, oy - 3, 2, 2, c.wood || '#5a3a24', { flat: 1 }); s.cap(ox + 4, oy + 3, ox + 5, oy - 3, 2, 2, c.wood || '#5a3a24', { flat: 1 });
    s.ell(ox, oy - 1, 4.2, 4.2, c.orb || '#6ae8ff', { deep: 1 }); s.put(ox - 1, oy - 3, '#ffffff');
    for (let i = 0; i < 6; i++) { const a = i * 1.05 + (c.t || 0); s.put(ox + Math.cos(a) * 8, oy - 1 + Math.sin(a) * 8, c.orb || '#6ae8ff'); }
  }
  function cleaver(s, x, y, t, len, c) {
    const d = dir(t), n = [-d[1], d[0]];
    s.cap(x - d[0] * 6, y - d[1] * 6, x + d[0] * 12, y + d[1] * 12, 3.4, 3.4, c.grip || '#3a2418', { flat: 1 });
    const b = [x + d[0] * 10, y + d[1] * 10], e = [x + d[0] * len, y + d[1] * len];
    const pts = [[b[0] - n[0] * 3, b[1] - n[1] * 3], [b[0] + n[0] * 11, b[1] + n[1] * 11], [e[0] + n[0] * 10, e[1] + n[1] * 10], [e[0] - n[0] * 3 + d[0] * 5, e[1] - n[1] * 3 + d[1] * 5]];
    s.pol(pts, c.blade || '#7d8794', { deep: 1 });
    for (let i = 0; i < 3; i++) { const k = .25 + i * .22; s.put(b[0] + (e[0] - b[0]) * k + n[0] * 8, b[1] + (e[1] - b[1]) * k + n[1] * 8, OUTC); }
  }
  const OUTC = '#1b1022';

  // ---------- le rig ----------
  const POSE = {
    idle0: { bob: 0, legs: [[8, 4], [8, 4]], armL: [10, 14], armR: [14, 38], w: 168, fs: 1 },
    idle1: { bob: 1, legs: [[8, 4], [8, 4]], armL: [12, 16], armR: [16, 40], w: 166, fs: 1, sw: 0 },
    windup: { bob: 1, legs: [[14, 6], [4, 2]], armL: [28, 40], armR: [150, 175], w: 215, fs: 1 },
    strike: { bob: 3, legs: [[20, 8], [6, 2]], armL: [40, 20], armR: [75, 62], w: 78, fs: .72, sway: 3 },
    follow: { bob: 4, legs: [[22, 8], [8, 2]], armL: [50, 20], armR: [35, 28], w: 30, fs: .8, sway: 4 },
    hit: { bob: 1, legs: [[4, 0], [12, 6]], armL: [-5, 10], armR: [-10, 20], w: 150, fs: 1, sway: -4, flash: .55 },
  };

  function hero(def, pose) {
    const p = typeof pose === 'string' ? POSE[pose] : pose, b = def.b, c = def.c, s = new Spr(W, H);
    const sway = p.sway || 0;
    const legA = p.legs;
    const th = b.thigh, ca = b.calf;
    const dA = dir(legA[0][0]), dB = dir(legA[0][1]), dC = dir(legA[1][0]), dD = dir(legA[1][1]);
    const drop = Math.max(th * dA[1] + ca * dB[1], th * dC[1] + ca * dD[1]);
    const hipY = GY - 4 - drop + (p.bob ? 0 : 0), bob = p.bob || 0;
    const hipYb = hipY + bob * .0;                                           // les pieds restent au sol
    const waistY = hipYb - 2, shY = waistY - b.torso + bob * .6, nkY = shY - 1;
    const J = { cx: CX, hipY: hipYb, shY, c, b, p, headY: nkY - b.neck - b.headR + bob * .3 + 0, sway };
    J.headX = CX + sway * .6;
    const sx = [CX - b.shW + sway * .3, CX + b.shW + sway * .3];
    const ay = shY + 5;
    const arm = (side, a) => {
      const k = side < 0 ? -1 : 1, fs = p.fs;
      const d1 = dir(a[0]), d2 = dir(a[1]);
      const ex = sx[side < 0 ? 0 : 1] + k * d1[0] * b.upper * fs, ey = ay + d1[1] * b.upper * fs;
      const hx = ex + k * d2[0] * b.fore * fs, hy = ey + d2[1] * b.fore * fs;
      return { sx: sx[side < 0 ? 0 : 1], sy: ay, ex, ey, hx, hy };
    };
    const AL = arm(-1, p.armL), AR = arm(1, p.armR);
    J.AL = AL; J.AR = AR;
    if (def.before) def.before(s, J);

    // jambes
    const legs = [[-1, legA[0]], [1, legA[1]]].map(([k, a]) => {
      const x0 = CX + k * b.hipGap, d1 = dir(a[0]), d2 = dir(a[1]);
      const kx = x0 + k * d1[0] * th, ky = hipYb + d1[1] * th, ax = kx + k * d2[0] * ca, ay2 = ky + d2[1] * ca;
      return { x0, kx, ky, ax, ay2, k };
    });
    if (def.legs !== 'robe') {
      legs.forEach(L => {
        s.commit(s.M().poly(limbPoly(L.x0, hipYb - 3, L.kx, L.ky, b.pThigh)), c.pants || c.skin, { deep: 1 });
        s.commit(s.M().poly(limbPoly(L.kx, L.ky, L.ax, L.ay2, b.pCalf)), c.pants || c.skin, { deep: 1 });
        if (def.bareLegs) { s.line(L.kx - 1, L.ky - 6, L.kx - 1, L.ky - 2, ramp(c.skin).s); }
        // botte
        const bt = s.M().poly([[L.ax - 6, L.ay2 - 8], [L.ax + 6, L.ay2 - 8], [L.ax + 6.5, L.ay2 + 1], [L.ax + L.k * 8, L.ay2 + 4], [L.ax + L.k * 8, GY + 1], [L.ax - L.k * 6, GY + 1], [L.ax - L.k * 6, L.ay2 - 2]]);
        s.commit(bt, c.boot || '#4a3020', { deep: 1 });
        if (def.cuff) s.commit(s.M().poly([[L.ax - 7, L.ay2 - 11], [L.ax + 7, L.ay2 - 11], [L.ax + 7.5, L.ay2 - 5], [L.ax - 7.5, L.ay2 - 5]]), def.cuff, { deep: 1 });
      });
    }
    // robe / kilt
    if (def.skirt) def.skirt(s, J);
    // tronc
    const tp = [[CX - b.hipW, waistY], [CX + b.hipW, waistY], [CX + b.waistW, waistY - b.torso * .3], [CX + b.ribW, waistY - b.torso * .62], [CX + b.chW, shY + 3], [CX + b.chW - 2, shY - 1], [CX + 4, nkY], [CX - 4, nkY], [CX - b.chW + 2, shY - 1], [CX - b.chW, shY + 3], [CX - b.ribW, waistY - b.torso * .62], [CX - b.waistW, waistY - b.torso * .3]];
    const tm = s.commit(s.M().poly(tp.map(([x, y]) => [x + sway * .3 * ((waistY - y) / b.torso), y])), def.torsoMat || c.skin, { deep: 1 });
    if (def.torso) def.torso(s, J);
    // bras (derrière les épaulières)
    [[-1, AL], [1, AR]].forEach(([k, A]) => {
      const sleeve = def.sleeve ? c.sleeve : c.skin;
      s.commit(s.M().poly(limbPoly(A.sx, A.sy - 1, A.ex, A.ey, b.pUpper)), sleeve, { deep: 1 });
      s.commit(s.M().poly(limbPoly(A.ex, A.ey, A.hx, A.hy, b.pFore)), def.forearmMat || c.skin, { deep: 1 });
      if (def.bracer) { const m = limbPoly(A.ex + (A.hx - A.ex) * .45, A.ey + (A.hy - A.ey) * .45, A.hx, A.hy, [[0, b.pFore[1][1] + .8], [1, b.pFore[2][1] + .6]]); s.commit(s.M().poly(m), def.bracer, { deep: 1 }); }
    });
    // arme dans la main droite (écran) ; poing devant
    const wl = def.weapon;
    if (wl) wl(s, AR.hx, AR.hy, p.w, def.wlen || 34, def.wc || {}, J);
    [[AL, -1], [AR, 1]].forEach(([A, k]) => {
      s.ell(A.hx, A.hy + 1, b.fist, b.fist, def.glove || c.skin, { deep: 1 });
      if (!def.glove) { s.line(A.hx - 2, A.hy + 1, A.hx + 1, A.hy + 1, ramp(c.skin).s); }
    });
    if (def.offhand) def.offhand(s, J);
    // épaulières
    if (def.pauldron) [[-1, AL], [1, AR]].forEach(([k, A]) => def.pauldron(s, A.sx + k * 1, A.sy - 3, k, J));
    // tête
    def.head(s, J);
    if (def.after) def.after(s, J);
    // contour extérieur global
    const u = s.M(); u.each((x, y) => { if (s.px[y * s.w + x] && s.px[y * s.w + x] !== OUTC) u.set(x, y, 1); }); s.ring(u);
    s.flash = p.flash || 0;
    return s;
  }

  /* ================== LES TROIS CHAMPIONS ================== */
  const bx = (o) => Object.assign({ thigh: 17, calf: 16, torso: 29, neck: 2, headR: 8, shW: 19, hipW: 9, waistW: 9, ribW: 13, chW: 16, hipGap: 7, upper: 14, fore: 14, fist: 4.3,
    pThigh: [[0, 8], [.35, 8.6], [.8, 6.4], [1, 5.4]], pCalf: [[0, 5.4], [.3, 6.4], [.55, 5.6], [1, 4.2]], pUpper: [[0, 6.6], [.35, 7.2], [.7, 6], [1, 4.8]], pFore: [[0, 4.9], [.25, 5.4], [1, 3.8]] }, o);

  // ----- BARBARE : torse nu, harnais, kilt de fourrure, épée large -----
  const barbarian = {
    b: bx(), c: { skin: '#d49a68', pants: '#d49a68', boot: '#5a3a22', hair: '#e6b830' },
    bareLegs: 1, cuff: '#a89070', glove: '#6a3a22',
    skirt(s, J) {
      const y0 = J.hipY - 8, y1 = J.hipY + 14, hw = 12;
      const pts = [[CX - hw - 2, y0], [CX + hw + 2, y0], [CX + hw + 3, y1 - 3], [CX + hw - 1, y1 + 2], [CX + hw - 4, y1 - 2], [CX + 7, y1 + 3], [CX + 3, y1 - 2], [CX, y1 + 3], [CX - 4, y1 - 2], [CX - 8, y1 + 3], [CX - hw + 1, y1 - 2], [CX - hw - 3, y1 + 1]];
      s.commit(s.M().poly(pts), '#9a6a3a', { deep: 1 });
      for (let i = 0; i < 6; i++) s.line(CX - 10 + i * 4, y0 + 3, CX - 11 + i * 4 + (i % 2), y1 - 2, '#6a4222');
      for (let i = 0; i < 4; i++) s.line(CX - 9 + i * 5, y0 + 6, CX - 9 + i * 5 + 1, y0 + 8, '#d8b878');
    },
    torso(s, J) {
      const sk = ramp(J.c.skin), y = J.shY, cx = CX + J.sway * .3;
      // pectoraux et abdominaux dessinés à la main
      s.line(cx, y + 5, cx, y + 21, sk.s);
      for (let i = 0; i < 3; i++) { s.line(cx - 5, y + 14 + i * 5, cx - 1, y + 14 + i * 5, sk.s); s.line(cx + 1, y + 14 + i * 5, cx + 5, y + 14 + i * 5, sk.s); s.line(cx - 4, y + 13 + i * 5, cx - 2, y + 13 + i * 5, sk.l); s.line(cx + 2, y + 13 + i * 5, cx + 4, y + 13 + i * 5, sk.l); }
      s.line(cx - 11, y + 11, cx - 3, y + 12, sk.s); s.line(cx + 3, y + 12, cx + 11, y + 11, sk.s);
      s.line(cx - 10, y + 6, cx - 4, y + 6, sk.l); s.line(cx - 12, y + 7, cx - 11, y + 9, sk.l);
      s.line(cx - 12, y + 25, cx - 8, y + 20, sk.s); s.line(cx + 12, y + 25, cx + 8, y + 20, sk.s);
      // harnais de cuir en X, anneau d'or
      s.line(cx - 12, y + 2, cx + 7, y + 24, '#5a3a22'); s.line(cx - 11, y + 2, cx + 8, y + 24, '#7a4a2a'); s.line(cx + 12, y + 2, cx - 7, y + 24, '#5a3a22'); s.line(cx + 11, y + 2, cx - 8, y + 24, '#7a4a2a');
      s.ell(cx, y + 13, 3.3, 3.3, '#e0b030', { deep: 1 }); s.ell(cx, y + 13, 1.3, 1.3, '#5a3a22', { outline: false });
      // ceinture
      s.commit(s.M().rect(CX - 10, J.hipY - 11, CX + 10, J.hipY - 6), '#5a3a22', { deep: 1 }); s.commit(s.M().rect(CX - 3, J.hipY - 11, CX + 3, J.hipY - 6), '#e0b030', { deep: 1 });
    },
    pauldron(s, x, y, k, J) {
      s.ell(x, y + 5, 7.5, 7, J.c.skin, { deep: 1 });                                                  // deltoïde
      s.commit(s.M().poly([[x - 7, y + 1], [x + 7, y + 1], [x + 8, y + 4], [x - 8, y + 4]]), '#a8a0a0', { deep: 1 }); // bracelet de fourrure
      for (let i = -3; i <= 3; i++) s.put(x + i * 2, y + 5, '#e8e0d0');
    },
    head(s, J) {
      const x = J.headX, y = J.headY, hair = ramp(J.c.hair), sk = ramp(J.c.skin);
      // crinière derrière la tête
      s.commit(s.M().poly([[x - 9, y - 6], [x + 9, y - 6], [x + 12, y + 8], [x + 10, y + 18], [x + 6, y + 12], [x - 6, y + 12], [x - 10, y + 18], [x - 12, y + 8]]), J.c.hair, { deep: 1 });
      // cou
      s.commit(s.M().rect(x - 4, y + 5, x + 4, y + 11), J.c.skin, { deep: 1 });
      // visage : mâchoire carrée
      s.commit(s.M().poly([[x - 7.5, y - 6], [x + 7.5, y - 6], [x + 8, y + 2], [x + 6.5, y + 7.5], [x + 4, y + 9.5], [x - 4, y + 9.5], [x - 6.5, y + 7.5], [x - 8, y + 2]]), J.c.skin, { deep: 1 });
      // mèche de cheveux
      s.commit(s.M().poly([[x - 9, y - 6], [x + 9, y - 6], [x + 8, y - 2], [x + 3, y - 3.5], [x - 2, y - 2], [x - 7, y - 3], [x - 8.5, y + 1]]), J.c.hair, { deep: 1 });
      s.line(x - 5, y - 1, x - 2, y - 1, '#4a2a18'); s.line(x + 2, y - 1, x + 5, y - 1, '#4a2a18');           // sourcils
      s.put(x - 4, y + 1, '#2a2a6a'); s.put(x - 3, y + 1, '#2a2a6a'); s.put(x + 3, y + 1, '#2a2a6a'); s.put(x + 4, y + 1, '#2a2a6a');
      s.put(x - 4, y + 0, '#f4f0e8'); s.put(x + 3, y + 0, '#f4f0e8');
      s.line(x, y + 2, x, y + 4, sk.s); s.line(x - 1, y + 5, x + 1, y + 5, sk.s);
      s.line(x - 3, y + 7, x + 3, y + 7, '#8a3a2a');
      s.line(x - 7, y + 3, x - 5, y + 6, sk.s);
      // casque à cornes
      s.commit(s.M().poly([[x - 9, y - 4], [x + 9, y - 4], [x + 8, y - 8], [x + 4, y - 11], [x - 4, y - 11], [x - 8, y - 8]]), '#8e9db0', { deep: 1 });
      s.commit(s.M().rect(x - 1.2, y - 11, x + 1.2, y - 4), '#d8a840', { deep: 1 });
      [-1, 1].forEach(k => s.commit(s.M().poly([[x + k * 8, y - 5], [x + k * 14, y - 8], [x + k * 17, y - 16], [x + k * 18, y - 22], [x + k * 14, y - 17], [x + k * 11, y - 11], [x + k * 7, y - 9]]), '#efe4c8', { deep: 1 }));
    },
    weapon: broadsword, wlen: 44, wc: {},
  };

  // ----- SORCIÈRE : chapeau pointu, longue robe, bâton orbe -----
  const witch = {
    b: bx({ torso: 25, shW: 14, hipW: 8, waistW: 6.5, ribW: 8.5, chW: 11, headR: 7.5, upper: 12, fore: 12, fist: 3.2, thigh: 17, calf: 16,
      pUpper: [[0, 4.6], [.4, 4.8], [1, 3.8]], pFore: [[0, 3.8], [.4, 4.6], [1, 3.4]] }),
    c: { skin: '#b8d89a', sleeve: '#4a2a8a', boot: '#2a1a30' }, legs: 'robe', sleeve: 1, forearmMat: '#4a2a8a', glove: '#b8d89a',
    skirt(s, J) {
      const hy = J.hipY - 4, gy = GY, hw = 9;
      s.commit(s.M().poly([[CX - hw, hy], [CX + hw, hy], [CX + hw + 11, gy - 2], [CX + hw + 8, gy + 1], [CX + 4, gy - 1], [CX - 2, gy + 1], [CX - hw - 6, gy - 1], [CX - hw - 12, gy - 2]]), '#4a2a8a', { deep: 1 });
      const r = ramp('#4a2a8a');
      for (const dx of [-12, -6, 0, 6, 12]) s.line(CX + dx * .5, hy + 8, CX + dx * 1.3, gy - 2, r.s);
      s.line(CX - 6, hy + 10, CX - 15, gy - 6, r.l); s.line(CX - 20, gy - 2, CX + 20, gy - 2, '#d8a840'); s.line(CX - 21, gy - 3, CX + 21, gy - 3, '#e8c860');
      s.put(CX - 5, gy + 1, '#2a1a30'); s.put(CX + 5, gy + 1, '#2a1a30');
    },
    torso(s, J) {
      const y = J.shY, cx = CX + J.sway * .3;
      s.commit(s.M().poly([[cx - 9, y + 1], [cx, y + 8], [cx + 9, y + 1], [cx + 8, y + 5], [cx, y + 12], [cx - 8, y + 5]]), '#2a1a50', { deep: 1 });   // décolleté sombre
      s.commit(s.M().rect(CX - 8, J.hipY - 9, CX + 8, J.hipY - 5), '#d8a840', { deep: 1 });
      s.ell(CX, J.hipY - 7, 2.2, 2.2, '#6ae8ff');
      s.line(cx - 3, y + 6, cx - 3, y + 17, ramp('#4a2a8a').l); s.line(cx, y + 12, cx + 6, J.hipY - 10, ramp('#4a2a8a').s);
    },
    pauldron(s, x, y, k, J) {
      s.ell(x, y + 4, 5.5, 5, '#4a2a8a', { deep: 1 });
      s.line(x - 4, y + 7, x + 4, y + 7, '#d8a840');
    },
    head(s, J) {
      const x = J.headX, y = J.headY, sk = ramp(J.c.skin);
      // cheveux longs noirs-violets
      s.commit(s.M().poly([[x - 8, y - 4], [x + 8, y - 4], [x + 11, y + 8], [x + 12, y + 24], [x + 7, y + 20], [x + 6, y + 8], [x - 6, y + 8], [x - 7, y + 20], [x - 12, y + 24], [x - 11, y + 8]]), '#2a1840', { deep: 1 });
      s.commit(s.M().rect(x - 3, y + 5, x + 3, y + 10), J.c.skin, { deep: 1 });
      // visage fin, menton pointu
      s.commit(s.M().poly([[x - 6.5, y - 5], [x + 6.5, y - 5], [x + 7, y + 1], [x + 5, y + 6], [x + 1.5, y + 10], [x - 1.5, y + 10], [x - 5, y + 6], [x - 7, y + 1]]), J.c.skin, { deep: 1 });
      s.line(x - 5, y - 1, x - 2, y - 2, '#1a1020'); s.line(x + 2, y - 2, x + 5, y - 1, '#1a1020');
      s.put(x - 4, y + 0, '#ffe14a'); s.put(x - 3, y + 0, '#ffe14a'); s.put(x + 3, y + 0, '#ffe14a'); s.put(x + 4, y + 0, '#ffe14a');
      s.put(x - 4, y + 1, '#1a1020'); s.put(x + 4, y + 1, '#1a1020');
      s.line(x, y + 1, x, y + 5, sk.s); s.put(x + 1, y + 5, sk.s); s.put(x - 1, y + 5, sk.l);                // long nez
      s.line(x - 2, y + 8, x + 2, y + 7, '#5a1a3a');
      // frange puis chapeau
      s.commit(s.M().poly([[x - 7, y - 6], [x + 7, y - 6], [x + 6, y - 3], [x + 2, y - 4], [x - 3, y - 3], [x - 6, y - 4]]), '#2a1840', { deep: 1 });
      s.commit(s.M().poly([[x - 17, y - 6], [x - 7, y - 9], [x + 7, y - 9], [x + 17, y - 6], [x + 14, y - 3], [x + 6, y - 5], [x - 6, y - 5], [x - 14, y - 3]]), '#2a1a4a', { deep: 1 });           // bord
      s.commit(s.M().poly([[x - 7, y - 8], [x + 7, y - 8], [x + 5, y - 16], [x + 7, y - 24], [x + 14, y - 31], [x + 18, y - 36], [x + 9, y - 33], [x + 1, y - 27], [x - 3, y - 18]]), '#2a1a4a', { deep: 1 }); // cône plié
      s.commit(s.M().poly([[x - 7, y - 8], [x + 7, y - 8], [x + 6.5, y - 11], [x - 6, y - 11]]), '#d8a840', { deep: 1 });
      s.rct && s.commit(s.M().rect(x - 1.5, y - 11, x + 1.5, y - 8), '#ffe9a0', { deep: 1 });
    },
    weapon(s, x, y, t, len, c) { staff(s, x, y, t, 46, { orb: '#6ae8ff', t: J_T }); },
    wlen: 46,
  };
  let J_T = 0;

  // ----- SEIGNEUR DE GUERRE MONSTRUEUX : peau rouge, cornes, armure noire, hachoir -----
  const warlord = {
    b: bx({ torso: 31, shW: 24, chW: 20, ribW: 15, waistW: 10, hipW: 11, thigh: 18, calf: 17, headR: 7, fist: 5.6, upper: 15, fore: 15, hipGap: 9,
      pThigh: [[0, 9.6], [.4, 10], [.8, 7.5], [1, 6.2]], pCalf: [[0, 6.2], [.3, 7.6], [.6, 6.4], [1, 5]], pUpper: [[0, 8.4], [.4, 9], [.75, 7], [1, 5.6]], pFore: [[0, 6], [.3, 6.8], [1, 4.6]] }),
    c: { skin: '#b83a34', pants: '#2c2a38', boot: '#262431' }, glove: '#3a3848', bracer: '#4a4858', torsoMat: '#3a3848',
    skirt(s, J) {
      const y0 = J.hipY - 9, y1 = J.hipY + 12;
      s.commit(s.M().poly([[CX - 11, y0], [CX + 11, y0], [CX + 13, y1], [CX + 7, y1 - 4], [CX + 2, y1 + 3], [CX - 3, y1 - 3], [CX - 8, y1 + 2], [CX - 13, y1 - 1]]), '#6a1a24', { deep: 1 });
      s.line(CX, y0 + 3, CX, y1 - 2, '#3a0a14'); s.line(CX - 6, y0 + 3, CX - 7, y1 - 3, '#3a0a14'); s.line(CX + 6, y0 + 3, CX + 7, y1 - 3, '#3a0a14');
    },
    torso(s, J) {
      const y = J.shY, cx = CX + J.sway * .3, st = ramp('#3a3848');
      // plastron : crête centrale, plaques, crâne d'or
      s.line(cx, y + 3, cx, y + 26, st.l); s.line(cx - 1, y + 3, cx - 1, y + 26, st.s);
      s.line(cx - 14, y + 12, cx - 2, y + 17, st.s); s.line(cx + 14, y + 12, cx + 2, y + 17, st.s);
      s.line(cx - 12, y + 4, cx - 3, y + 7, st.l); s.line(cx + 4, y + 7, cx + 12, y + 4, st.l);
      for (let i = 0; i < 3; i++) { s.line(cx - 8, y + 20 + i * 3, cx - 2, y + 20 + i * 3, st.s); s.line(cx + 2, y + 20 + i * 3, cx + 8, y + 20 + i * 3, st.s); }
      s.ell(cx, y + 10, 4.6, 4.8, '#e0b030', { deep: 1 }); s.rct(cx - 2.5, y + 8.5, cx - 1, y + 10, '#1a1020', { outline: false }); s.rct(cx + 1, y + 8.5, cx + 2.5, y + 10, '#1a1020', { outline: false });
      s.line(cx - 2, y + 13, cx + 2, y + 13, '#1a1020');
      s.commit(s.M().rect(CX - 11, J.hipY - 12, CX + 11, J.hipY - 6), '#5a3a22', { deep: 1 }); s.commit(s.M().rect(CX - 4, J.hipY - 13, CX + 4, J.hipY - 5), '#e0b030', { deep: 1 });
    },
    pauldron(s, x, y, k, J) {
      // énorme épaulière hérissée de pointes
      const sp = [[x - k * 2, y - 1], [x + k * 11, y - 3], [x + k * 14, y + 3], [x + k * 12, y + 10], [x + k * 4, y + 14], [x - k * 6, y + 10], [x - k * 7, y + 3]];
      s.commit(s.M().poly(sp), '#3a3848', { deep: 1 });
      s.commit(s.M().poly([[x + k * 6, y - 2], [x + k * 8, y - 12], [x + k * 11, y - 3]]), '#d8d0b8', { deep: 1 });
      s.commit(s.M().poly([[x + k * 11, y + 1], [x + k * 21, y - 2], [x + k * 14, y + 6]]), '#d8d0b8', { deep: 1 });
      s.line(x - k * 4, y + 6, x + k * 8, y + 4, ramp('#3a3848').l); s.put(x + k * 3, y + 9, '#e0b030'); s.put(x - k * 1, y + 6, '#e0b030');
    },
    head(s, J) {
      const x = J.headX, y = J.headY, sk = ramp(J.c.skin);
      s.commit(s.M().rect(x - 5, y + 5, x + 5, y + 10), J.c.skin, { deep: 1 });
      // mâchoire de brute avec défenses
      s.commit(s.M().poly([[x - 8, y - 6], [x + 8, y - 6], [x + 9, y + 3], [x + 7, y + 8], [x + 3, y + 10], [x - 3, y + 10], [x - 7, y + 8], [x - 9, y + 3]]), J.c.skin, { deep: 1 });
      s.line(x - 6, y + 6, x + 6, y + 6, '#2a0a12'); s.line(x - 5, y + 7, x + 5, y + 7, '#2a0a12');
      for (const dx of [-5, -2, 2, 5]) s.line(x + dx, y + 6, x + dx, y + 8, '#f1ead0');
      [-1, 1].forEach(k => s.commit(s.M().poly([[x + k * 6, y + 5], [x + k * 8, y - 1], [x + k * 9, y + 5]]), '#f1ead0', { deep: 1 }));  // défenses
      // heaume noir avec fentes d'yeux enflammées
      s.commit(s.M().poly([[x - 9, y - 9], [x + 9, y - 9], [x + 9.5, y + 1], [x + 3, y + 1.5], [x, y - 1], [x - 3, y + 1.5], [x - 9.5, y + 1]]), '#3a3848', { deep: 1 });
      s.line(x - 7, y - 3, x - 2, y - 1, '#ff7a2a'); s.line(x + 7, y - 3, x + 2, y - 1, '#ff7a2a'); s.line(x - 7, y - 2, x - 2, y, '#ffe14a'); s.line(x + 7, y - 2, x + 2, y, '#ffe14a');
      s.line(x, y - 9, x, y - 2, ramp('#3a3848').l);
      // grandes cornes recourbées
      [-1, 1].forEach(k => s.commit(s.M().poly([[x + k * 8, y - 6], [x + k * 15, y - 8], [x + k * 21, y - 15], [x + k * 22, y - 24], [x + k * 19, y - 19], [x + k * 15, y - 14], [x + k * 9, y - 12]]), '#e8dcc0', { deep: 1 }));
    },
    weapon: cleaver, wlen: 40, wc: {},
  };

  root.Heroes = { hero, POSE, barbarian, witch, warlord, W, H };
})(typeof window !== 'undefined' ? window : globalThis);

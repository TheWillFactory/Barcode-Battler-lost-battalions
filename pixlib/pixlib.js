/* pixlib : prototype de bibliothèque de micropixels pour Lost Battalions.
   Principe : chaque personnage = squelette (articulations + angles) + pièces (têtes, casques, armes, cornes, ailes…).
   Tout est re-rasterisé à chaque image : jamais de rotation de pixels, donc jamais de bouillie.
   Ombres, lumières et contours sont calculés automatiquement à partir d'UNE couleur de base par matière. */
(function (root) {
  'use strict';
  const OUT = '#1b1022';
  const hex2rgb = h => [1, 3, 5].map(i => parseInt(h.substr(i, 2), 16));
  const rgb2hex = c => '#' + c.map(v => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('');
  const mix = (a, b, t) => { const A = hex2rgb(a), B = hex2rgb(b); return rgb2hex(A.map((v, i) => v + (B[i] - v) * t)); };
  const rampCache = {};
  // une couleur de base -> 3 teintes (ombre froide, base, lumière chaude), comme en pixel art classique
  function ramp(base) {
    return rampCache[base] || (rampCache[base] = { s: mix(mix(base, '#2a1648', .5), '#000000', .12), b: base, l: mix(base, '#fff1b8', .42) });
  }

  class Mask {
    constructor(w, h) { this.w = w; this.h = h; this.d = new Uint8Array(w * h); }
    get(x, y) { return x >= 0 && y >= 0 && x < this.w && y < this.h && this.d[y * this.w + x] === 1; }
    each(fn) { for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w; x++) fn(x, y, this.d[y * this.w + x] === 1); }
    set(x, y, v) { if (x >= 0 && y >= 0 && x < this.w && y < this.h) this.d[y * this.w + x] = v ? 1 : 0; }
    shape(test) { this.each((x, y) => { if (test(x + .5, y + .5)) this.d[y * this.w + x] = 1; }); return this; }
    ellipse(cx, cy, rx, ry) { return this.shape((x, y) => ((x - cx) / rx) ** 2 + ((y - cy) / (ry || rx)) ** 2 <= 1); }
    rect(x0, y0, x1, y1) { return this.shape((x, y) => x >= x0 && x <= x1 && y >= y0 && y <= y1); }
    capsule(x1, y1, x2, y2, w1, w2) {
      w2 = w2 === undefined ? w1 : w2;
      const dx = x2 - x1, dy = y2 - y1, L = dx * dx + dy * dy || 1e-6;
      return this.shape((x, y) => {
        let t = ((x - x1) * dx + (y - y1) * dy) / L; t = Math.max(0, Math.min(1, t));
        const px = x1 + dx * t, py = y1 + dy * t, r = (w1 + (w2 - w1) * t) / 2;
        return (x - px) ** 2 + (y - py) ** 2 <= r * r;
      });
    }
    poly(pts) {
      return this.shape((x, y) => {
        let inside = false;
        for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
          const [xi, yi] = pts[i], [xj, yj] = pts[j];
          if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) inside = !inside;
        }
        return inside;
      });
    }
    clip(fn) { this.each((x, y, on) => { if (on && !fn(x + .5, y + .5)) this.d[y * this.w + x] = 0; }); return this; }
  }

  class Spr {
    constructor(w, h) { this.w = w; this.h = h; this.px = new Array(w * h).fill(null); this.flip = false; }
    put(x, y, c) { x = Math.round(x); y = Math.round(y); if (x >= 0 && y >= 0 && x < this.w && y < this.h) this.px[y * this.w + x] = c; }
    M() { return new Mask(this.w, this.h); }
    // dépose une pièce : contour automatique + lumière en haut à gauche + ombre en bas à droite
    commit(m, base, o) {
      o = o || {};
      if (o.dim) base = mix(base, OUT, o.dim);
      const r = ramp(base);
      if (o.outline !== false && !o.noRing) m.each((x, y, on) => {
        if (!on && (m.get(x - 1, y) || m.get(x + 1, y) || m.get(x, y - 1) || m.get(x, y + 1))) this.put(x, y, o.outCol || OUT);
      });
      m.each((x, y, on) => {
        if (!on) return;
        let c = r.b;
        if (o.flat) c = r.b;
        else if (!m.get(x - 1, y) || !m.get(x, y - 1)) c = r.l;
        else if (!m.get(x + 1, y) || !m.get(x, y + 1) || (!m.get(x + 2, y + 1) && !m.get(x + 1, y + 2)) || (o.deep && (!m.get(x + 2, y) || !m.get(x + 1, y + 1) || !m.get(x, y + 2)))) c = r.s;
        this.put(x, y, c);
      });
      return this;
    }
    ring(m, col) { m.each((x, y, on) => { if (!on && (m.get(x - 1, y) || m.get(x + 1, y) || m.get(x, y - 1) || m.get(x, y + 1))) this.put(x, y, col || OUT); }); return this; }
    line(x1, y1, x2, y2, col) { x1 = Math.round(x1); y1 = Math.round(y1); x2 = Math.round(x2); y2 = Math.round(y2); const dx = Math.abs(x2 - x1), dy = -Math.abs(y2 - y1), sx = x1 < x2 ? 1 : -1, sy = y1 < y2 ? 1 : -1; let e = dx + dy; for (;;) { this.put(x1, y1, col); if (x1 === x2 && y1 === y2) break; const e2 = 2 * e; if (e2 >= dy) { e += dy; x1 += sx; } if (e2 <= dx) { e += dx; y1 += sy; } } return this; }
    // raccourcis
    ell(cx, cy, rx, ry, col, o) { return this.commit(this.M().ellipse(cx, cy, rx, ry), col, o); }
    cap(x1, y1, x2, y2, w1, w2, col, o) { return this.commit(this.M().capsule(x1, y1, x2, y2, w1, w2), col, o); }
    pol(pts, col, o) { return this.commit(this.M().poly(pts), col, o); }
    rct(x0, y0, x1, y1, col, o) { return this.commit(this.M().rect(x0, y0, x1, y1), col, o); }
    toCanvas(scale, flash) {
      const c = document.createElement('canvas'); c.width = this.w * scale; c.height = this.h * scale;
      const g = c.getContext('2d'); g.imageSmoothingEnabled = false;
      for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w; x++) {
        let col = this.px[y * this.w + x]; if (!col) continue;
        if (flash) col = mix(col, '#ffffff', flash);
        const sx = this.flip ? this.w - 1 - x : x;
        g.fillStyle = col; g.fillRect(sx * scale, y * scale, scale, scale);
      }
      return c;
    }
  }

  const rad = d => d * Math.PI / 180;
  const dir = t => [Math.sin(rad(t)), Math.cos(rad(t))];           // 0° = vers le bas, 90° = vers l'avant, 180° = vers le haut
  const fk = (x, y, l1, l2, a1, a2) => {
    const d1 = dir(a1), d2 = dir(a1 + a2);
    const kx = x + d1[0] * l1, ky = y + d1[1] * l1;
    return { k: [kx, ky], e: [kx + d2[0] * l2, ky + d2[1] * l2], a: a1 + a2 };
  };

  /* ---------------- PIÈCES (la bibliothèque) ---------------- */
  const P = {};
  P.weapons = {
    sword(s, hx, hy, t, c) {
      c = Object.assign({ blade: '#c9d3dc', guard: '#d8a840', grip: '#6a3a22' }, c);
      const d = dir(t), n = [-d[1], d[0]];
      s.cap(hx - d[0] * 2, hy - d[1] * 2, hx + d[0] * 1, hy + d[1] * 1, 2, 2, c.grip, { flat: 1 });
      s.cap(hx + d[0] * 1.5 - n[0] * 3, hy + d[1] * 1.5 - n[1] * 3, hx + d[0] * 1.5 + n[0] * 3, hy + d[1] * 1.5 + n[1] * 3, 2, 2, c.guard);
      s.cap(hx + d[0] * 2.5, hy + d[1] * 2.5, hx + d[0] * 17, hy + d[1] * 17, 3, 1.6, c.blade);
    },
    club(s, hx, hy, t, c) {
      c = Object.assign({ wood: '#8a5a32', stud: '#c8c8d0' }, c); const d = dir(t);
      s.cap(hx - d[0] * 2, hy - d[1] * 2, hx + d[0] * 13, hy + d[1] * 13, 2.5, 6, c.wood);
      s.put(hx + d[0] * 11, hy + d[1] * 11 - 1, c.stud); s.put(hx + d[0] * 13, hy + d[1] * 13 + 1, c.stud);
    },
    axe(s, hx, hy, t, c) {
      c = Object.assign({ wood: '#7a4a2a', head: '#aab4be' }, c); const d = dir(t), n = [-d[1], d[0]];
      s.cap(hx - d[0] * 3, hy - d[1] * 3, hx + d[0] * 15, hy + d[1] * 15, 2, 2, c.wood, { flat: 1 });
      const bx = hx + d[0] * 13, by = hy + d[1] * 13;
      s.pol([[bx, by - 0], [bx + n[0] * 8 + d[0] * 2, by + n[1] * 8 + d[1] * 2], [bx + n[0] * 8 - d[0] * 4, by + n[1] * 8 - d[1] * 4], [bx - d[0] * 4, by - d[1] * 4]], c.head);
    },
    staff(s, hx, hy, t, c) {
      c = Object.assign({ wood: '#6a4a2e', orb: '#5ad8ff' }, c); const d = dir(t);
      s.cap(hx - d[0] * 6, hy - d[1] * 6, hx + d[0] * 15, hy + d[1] * 15, 2, 2, c.wood, { flat: 1 });
      const ox = hx + d[0] * 17, oy = hy + d[1] * 17;
      s.ell(ox, oy, 3.2, 3.2, c.orb);
    },
  };
  P.heads = {
    // chaque tête : (sprite, centre x, centre y, rayon, couleurs)
    human(s, x, y, r, c) {
      s.ell(x, y, r, r, c.skin); s.put(x + r * .45, y - .5, OUT); s.put(x + r * .45, y + .5, OUT);
      s.put(x + r, y + 1, mix(c.skin, '#000', .25));
    },
    skull(s, x, y, r, c) {
      s.ell(x, y - .5, r, r, c.bone);
      s.rct(x + 0, y + r * .5, x + r * .9, y + r * .5 + 2, c.bone);                         // mâchoire
      s.rct(x + r * .25, y - 1.5, x + r * .8, y + .3, OUT, { outline: false });          // orbite
      s.put(x + r * .5, y - 1, c.eye || '#ff5a2a'); s.put(x + r * .5, y - 0, c.eye || '#ff5a2a');
      for (let i = 0; i < 3; i++) s.put(x + 1 + i * 1.2, y + r * .5 + 1, OUT);               // dents
    },
    orc(s, x, y, r, c) {
      s.ell(x, y, r, r - .5, c.skin); s.put(x + r * .4, y - 1, '#ffe14a'); s.put(x + r * .4 + 1, y - 1, '#ffe14a');
      s.rct(x + r * .5, y + 1, x + r * 1.0, y + 2, OUT, { outline: false });
      s.put(x + r * .6, y + 1, '#f1ead0'); s.put(x + r * .6 + 2, y + 1, '#f1ead0');       // défenses
    },
    demon(s, x, y, r, c) {
      s.ell(x, y, r, r, c.skin); s.put(x + r * .35, y - .5, c.eye || '#ffe14a'); s.put(x + r * .35 + 1, y - .5, c.eye || '#ffe14a');
      s.put(x + r * .5 + 1, y + 2, '#f1ead0'); s.put(x + r * .5 + 3, y + 2, '#f1ead0');
    },
  };
  P.headgear = {
    helm(s, x, y, r, c) {
      c = Object.assign({ steel: '#9fb0c4', plume: '#c8322a' }, c);
      s.commit(s.M().ellipse(x, y - .5, r + 1.2, r + 1.2).clip((px, py) => py < y + r * .7), c.steel);
      s.rct(x + 1, y - .5, x + r + 1, y + .7, OUT, { outline: false });                       // fente du heaume
      s.cap(x - r, y - r, x - r - 5, y - r + 5, 2.5, 1, c.plume);                             // plumet
    },
    hair(s, x, y, r, c) { s.commit(s.M().ellipse(x - .8, y - .8, r + .6, r + .4).clip((px, py) => py < y - .5 || px < x - r * .3), c.hair); },
    hood(s, x, y, r, c) {
      s.commit(s.M().ellipse(x - .8, y - .3, r + 1.8, r + 1.8).clip((px, py) => px < x + r * .5 || py < y - r * .5), c.cloth);
      s.rct(x + .5, y - 1.5, x + r, y + 1.5, '#0c0612', { outline: false });
      s.put(x + r * .5, y - .5, c.eye || '#7affc8'); s.put(x + r * .5 + 2, y - .5, c.eye || '#7affc8');
    },
    horns(s, x, y, r, c) {
      c = Object.assign({ horn: '#e8dcc0' }, c);
      s.cap(x - 1, y - r + 1, x - 3, y - r - 3, 2.6, 1.4, c.horn); s.cap(x - 3, y - r - 3, x + 1, y - r - 6, 1.6, 1, c.horn);
    },
    crown(s, x, y, r, c) {
      c = Object.assign({ gold: '#e0b030' }, c);
      s.rct(x - r + .5, y - r - .5, x + r - .5, y - r + 1.5, c.gold);
      for (let i = -1; i <= 1; i++) s.rct(x + i * 3 - .3, y - r - 2.5, x + i * 3 + .8, y - r - .5, c.gold);
    },
  };
  P.backs = {
    cape(s, nx, ny, hx, hy, c, sway) {
      s.pol([[nx - 1, ny + 1], [nx - 9 - (sway || 0), hy - 2], [nx - 11 - (sway || 0), hy + 6], [nx - 5, hy + 2], [nx + 1, ny + 5]], c.cape, { dim: .12 });
    },
    wings(s, sx, sy, c, flap) {
      flap = flap || 0;
      const w = [[sx, sy + 1], [sx - 6, sy - 14 - flap], [sx - 11, sy - 9 - flap], [sx - 13, sy - 12 - flap], [sx - 16, sy - 2], [sx - 12, sy + 1], [sx - 14, sy + 8], [sx - 8, sy + 4], [sx - 4, sy + 9]];
      s.pol(w, c.wing, { dim: .1 });
      s.cap(sx, sy + 1, sx - 6, sy - 14 - flap, 1.4, 1, c.bone || mix(c.wing, '#fff', .3), { flat: 1 });
    },
    tail(s, x, y, c, sway) {
      sway = sway || 0;
      s.cap(x, y, x - 5, y + 3, 2.4, 1.8, c.skin); s.cap(x - 5, y + 3, x - 10, y + 2 + sway, 1.8, 1.2, c.skin); s.cap(x - 10, y + 2 + sway, x - 14, y - 1 + sway, 1.2, 1.2, c.skin);
      s.pol([[x - 14, y - 1 + sway], [x - 17, y - 3 + sway], [x - 16, y + 1 + sway]], c.tip || '#e04a2a');
    },
  };

  /* ---------------- LE SQUELETTE HUMANOÏDE (vue de profil, regarde à droite) ---------------- */
  const POSES = {
    idle0: { bob: 0, lean: 3, legN: [12, -12], legF: [-10, 6], armN: [18, 55], armF: [-14, 30], wt: 150 },
    idle1: { bob: 1, lean: 4, legN: [16, -18], legF: [-12, 10], armN: [22, 55], armF: [-16, 32], wt: 148 },
    windup: { bob: 1, lean: -6, legN: [-8, -4], legF: [-18, 8], armN: [200, -30], armF: [-30, 40], wt: 232 },
    strike: { bob: 2, lean: 14, legN: [34, -30], legF: [-26, 14], armN: [88, 8], armF: [-40, 40], wt: 92 },
    follow: { bob: 2, lean: 18, legN: [38, -34], legF: [-30, 18], armN: [40, 6], armF: [-50, 30], wt: 40 },
    hit: { bob: 1, lean: -14, legN: [-4, -10], legF: [-22, 10], armN: [-28, 20], armF: [-60, 20], wt: 200 },
    walk0: { bob: 0, lean: 5, legN: [30, -34], legF: [-26, 6], armN: [-30, 40], armF: [34, 30], wt: 160 },
    walk1: { bob: 1, lean: 5, legN: [-4, -6], legF: [4, -4], armN: [0, 40], armF: [0, 30], wt: 150 },
    walk2: { bob: 0, lean: 5, legN: [-26, 6], legF: [30, -34], armN: [34, 30], armF: [-30, 40], wt: 140 },
    shamble: { bob: 0, lean: 16, legN: [18, -20], legF: [-14, 8], armN: [78, 10], armF: [70, 14], wt: 90 },
    shamble1: { bob: 1, lean: 18, legN: [10, -26], legF: [-8, 14], armN: [84, 8], armF: [76, 10], wt: 90 },
  };

  // def : { build, colors, head, headgear, torso:'armor'|'robe'|'bare'|'ribs', weapon, offhand, back:[] }
  function humanoid(def, pose, W, H) {
    W = W || 48; H = H || 56;
    const s = new Spr(W, H), b = def.build, c = def.colors, ground = H - 4;
    const p = typeof pose === 'string' ? POSES[pose] : pose;
    const cx = W / 2 - 2;
    // 1) hauteur de hanche : le pied le plus bas touche le sol
    const lN = fk(0, 0, b.legU, b.legL, p.legN[0], p.legN[1]), lF = fk(0, 0, b.legU, b.legL, p.legF[0], p.legF[1]);
    const hipY = ground - Math.max(lN.e[1], lF.e[1]) + (p.bob || 0), hipX = cx;
    const tl = dir(180 - p.lean);                                       // vers le haut, penché vers l'avant
    const nx = hipX + tl[0] * b.torsoL * -1, ny = hipY + tl[1] * b.torsoL * -1;
    const nxx = hipX + Math.sin(rad(p.lean)) * b.torsoL, nyy = hipY - Math.cos(rad(p.lean)) * b.torsoL;
    const hr = b.headR, hx = nxx + Math.sin(rad(p.lean)) * (hr * .8) + 1, hy = nyy - Math.cos(rad(p.lean)) * (hr * .8) - 1;
    const sh = [nxx, nyy + 2.2];
    const col = def.colors;

    // 2) derrière : ailes, queue, cape
    (def.back || []).forEach(k => {
      if (k === 'wings') P.backs.wings(s, nxx - 1, nyy + 2, c, (p.bob ? 3 : 0) + (p.flap || 0));
      if (k === 'tail') P.backs.tail(s, hipX - 2, hipY, c, p.bob ? 1 : 0);
      if (k === 'cape') P.backs.cape(s, nxx, nyy, hx, hy, c, p.lean * .3);
    });
    // 3) membres lointains (plus sombres)
    const dimF = .28;
    const legC = def.torso === 'robe' ? c.robe : (c.pants || c.skin);
    if (def.torso !== 'robe') {
      const f = fk(hipX, hipY, b.legU, b.legL, p.legF[0], p.legF[1]);
      s.cap(hipX, hipY, f.k[0], f.k[1], b.limbW + .6, b.limbW, legC, { dim: dimF });
      s.cap(f.k[0], f.k[1], f.e[0], f.e[1], b.limbW, b.limbW - .8, legC, { dim: dimF });
      s.cap(f.e[0], f.e[1], f.e[0] + 3.4, f.e[1] + .2, 2.6, 2.6, c.boot || c.skin, { dim: dimF });
    }
    const aF = fk(sh[0], sh[1], b.armU, b.armL, p.armF[0], p.armF[1]);
    s.cap(sh[0], sh[1], aF.k[0], aF.k[1], b.limbW, b.limbW - .4, c.sleeve || c.skin, { dim: dimF });
    s.cap(aF.k[0], aF.k[1], aF.e[0], aF.e[1], b.limbW - .4, b.limbW - 1, c.skin, { dim: dimF });
    if (def.offhand === 'shield') {
      const sx = aF.e[0] + 3, sy = aF.e[1] - 1;
      s.pol([[sx - 4, sy - 6], [sx + 4, sy - 6], [sx + 4, sy + 1], [sx, sy + 7], [sx - 4, sy + 1]], c.shield || '#6a7a98');
      s.rct(sx - .7, sy - 4, sx + .7, sy + 2.5, c.emblem || '#d8a840', { outline: false });
      s.rct(sx - 2.5, sy - 2, sx + 2.5, sy - .6, c.emblem || '#d8a840', { outline: false });
    }
    // 4) jambes proches + tronc
    if (def.torso === 'robe') {
      s.pol([[hipX - 4, nyy + 1], [nxx + 4, nyy + 1], [hipX + 8, ground + 1], [hipX - 7, ground + 1]], c.robe);
      s.rct(hipX - 3, ground - 6, hipX + 4, ground - 5, c.trim || '#d8a840', { flat: 1, outline: false });
    } else {
      const n = fk(hipX, hipY, b.legU, b.legL, p.legN[0], p.legN[1]);
      s.cap(hipX, hipY, n.k[0], n.k[1], b.limbW + 1, b.limbW + .2, legC);
      s.cap(n.k[0], n.k[1], n.e[0], n.e[1], b.limbW + .2, b.limbW - .6, legC);
      s.cap(n.e[0], n.e[1], n.e[0] + 3.8, n.e[1] + .3, 2.8, 2.8, c.boot || c.skin);
    }
    // tronc
    if (def.torso === 'ribs') {
      s.cap(hipX, hipY, nxx, nyy, 2.2, 2.2, c.bone);
      for (let i = 0; i < 4; i++) { const t = (i + 1) / 5, rx = hipX + (nxx - hipX) * t, ry = hipY + (nyy - hipY) * t; s.cap(rx - 3, ry + .5, rx + 2, ry - .5, 1.6, 1.6, c.bone, { dim: i * .05 }); }
      s.ell(hipX, hipY + .5, 3, 2, c.bone);
      s.pol([[hipX - 3, hipY], [hipX + 4, hipY], [hipX + 5, hipY + 6], [hipX - 4, hipY + 8]], c.cloth || '#6a3a2a');
    } else if (def.torso !== 'robe') {
      s.cap(hipX, hipY + 1, nxx, nyy + 1.5, b.hipW, b.chestW, def.torso === 'bare' ? c.skin : c.cloth);
      if (def.torso === 'armor') { s.rct(hipX - b.hipW / 2, hipY - 2, hipX + b.hipW / 2 + .5, hipY - 1, c.belt || '#5a3a22', { flat: 1, outline: false }); s.put(hipX, hipY - 1.5, c.emblem || '#d8a840'); }
    } else {
      s.cap(hipX, hipY, nxx, nyy + 1.5, b.hipW, b.chestW, c.robe);
    }
    // 5) tête
    P.heads[def.head](s, hx, hy, hr, c);
    if (def.headgear) P.headgear[def.headgear](s, hx, hy, hr, c);
    (def.gear || []).forEach(g => P.headgear[g](s, hx, hy, hr, c));
    // 6) bras proche + arme (devant)
    const aN = fk(sh[0], sh[1], b.armU, b.armL, p.armN[0], p.armN[1]);
    s.cap(sh[0], sh[1], aN.k[0], aN.k[1], b.limbW + .2, b.limbW, c.sleeve || c.skin);
    s.cap(aN.k[0], aN.k[1], aN.e[0], aN.e[1], b.limbW, b.limbW - .8, c.skin);
    if (def.weapon) P.weapons[def.weapon](s, aN.e[0], aN.e[1], p.wt, def.wcol);
    return s;
  }

  /* ---------------- BÊTE à quatre pattes (preuve que le moteur n'est pas limité aux humanoïdes) ---------------- */
  function quadruped(def, ph, W, H) {
    W = W || 48; H = H || 40; ph = ph || 0;
    const s = new Spr(W, H), c = def.colors, ground = H - 4, bx = 22, by = ground - 14 + (ph === 1 ? 1 : 0);
    const swing = [[24, -26], [-20, 14]];
    const legs = [
      { x: bx - 7, a: ph ? -24 : 20, far: true }, { x: bx + 7, a: ph ? 22 : -20, far: true },
      { x: bx - 8, a: ph ? 22 : -18, far: false }, { x: bx + 8, a: ph ? -20 : 22, far: false },
    ];
    legs.forEach(l => {
      const f = fk(l.x, by + 1, 6, 7, l.a * .6, -Math.abs(l.a) * .8 + 6);
      const o = l.far ? { dim: .3 } : {};
      s.cap(l.x, by + 1, f.k[0], f.k[1], 4, 3, c.skin, o); s.cap(f.k[0], f.k[1], f.e[0], f.e[1], 3, 2.2, c.skin, o);
      s.cap(f.e[0], f.e[1], f.e[0] + 2, f.e[1] + .4, 2.4, 2.4, c.paw || c.skin, o);
    });
    s.cap(bx - 11 - 0, by - 1, bx - 18, by - 5 + (ph ? 2 : 0), 3, 1.6, c.skin);                       // queue
    s.ell(bx, by - 1, 12, 6.5, c.skin);                                                               // corps
    s.ell(bx + 3, by + 2, 7, 3, c.belly || mix(c.skin, '#fff', .25), { outline: false });
    s.cap(bx + 8, by - 3, bx + 14, by - 6, 6, 5.5, c.skin);                                           // cou
    s.ell(bx + 16, by - 7, 5, 4.2, c.skin);                                                           // tête
    s.pol([[bx + 18, by - 6], [bx + 25, by - 4], [bx + 24, by - 1], [bx + 17, by - 2]], c.skin);        // museau
    s.pol([[bx + 12, by - 11], [bx + 14, by - 16], [bx + 16, by - 11]], c.skin);                       // oreille
    s.put(bx + 18, by - 8, c.eye || '#ffd23a'); s.put(bx + 19, by - 8, c.eye || '#ffd23a'); s.put(bx + 25, by - 4, OUT);
    s.rct(bx + 19, by - 2, bx + 23, by - 1, '#f4efe0', { flat: 1, outline: false });                  // crocs
    return s;
  }

  /* ---------------- OBJETS : mêmes outils, canvas 24×24 ---------------- */
  const ITEMS = {
    sword: (c) => { const s = new Spr(24, 24); P.weapons.sword(s, 6, 17, 135, c); return s; },
    axe: (c) => { const s = new Spr(24, 24); P.weapons.axe(s, 5, 19, 138, c); return s; },
    staff: (c) => { const s = new Spr(24, 24); P.weapons.staff(s, 6, 19, 150, c); return s; },
    club: (c) => { const s = new Spr(24, 24); P.weapons.club(s, 6, 19, 142, c); return s; },
    potion: (c) => {
      c = Object.assign({ liq: '#d8324a', glass: '#bfd8e8' }, c); const s = new Spr(24, 24);
      s.ell(12, 15, 6.2, 6.2, c.glass); s.ell(12, 16, 4.6, 4.6, c.liq, { outline: false });
      s.rct(10, 6, 14, 10, c.glass); s.rct(9.5, 4, 14.5, 6.2, '#8a5a32'); return s;
    },
    shield: (c) => {
      c = Object.assign({ face: '#6a7a98', emblem: '#d8a840' }, c); const s = new Spr(24, 24);
      s.pol([[4, 4], [20, 4], [20, 13], [12, 21], [4, 13]], c.face);
      s.rct(11, 6, 13, 17, c.emblem, { outline: false }); s.rct(7, 9, 17, 11, c.emblem, { outline: false }); return s;
    },
    scroll: (c) => {
      c = Object.assign({ paper: '#e8d8a8' }, c); const s = new Spr(24, 24);
      s.rct(6, 6, 18, 18, c.paper); s.ell(6, 12, 2, 6.5, mix(c.paper, '#8a5a32', .3)); s.ell(18, 12, 2, 6.5, mix(c.paper, '#8a5a32', .3));
      for (let i = 0; i < 3; i++) s.rct(8, 9 + i * 3, 16, 9.6 + i * 3, '#7a5a40', { outline: false, flat: 1 }); return s;
    },
  };

  root.PixLib = { Spr, Mask, P, POSES, humanoid, quadruped, ITEMS, mix, ramp };
})(typeof window !== 'undefined' ? window : globalThis);

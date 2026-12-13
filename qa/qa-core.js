/* qa-core.js : moteur de contrôle des assemblages de héros (tourne dans la page du jeu).
   1) MESURE chaque assemblage : raccords entre pièces, couches visibles, proportions, symétrie, découpes, contours.
   2) CALIBRE : pour chaque couple de pièces (ex. torse t_mc:5 + bras arm_L:3) cherche le décalage qui donne le meilleur raccord
      anatomique, et le range dans la table LBRig que le moteur de génération applique ensuite. */
window.QA = (function () {
  'use strict';
  const Q = LBPixel.qa, NB = Q.NB, N2 = NB * NB;

  // ---------- échantillons ----------
  const ARCH = ['sentinel', 'berserker', 'occultist', 'ranger', 'spectral_knight', 'oracle', 'raider', 'rune_guardian', 'relic_hunter', 'exile'];
  const AFF = ['fire', 'ice', 'shadow', 'light', 'nature', 'lightning'];
  const ent = (id, i) => ({ famille: 'character', entity_id: id + i, archetype: ARCH[i % 10], affinite: AFF[(i * 7) % 6], rarete: ['common', 'rare', 'epic'][i % 3], identite: { genre: (i >> 1) % 2 ? 'f' : 'm' } });

  // ---------- outils de masques ----------
  function planeOf(it) { const b = Q.renderItem(it), m = new Uint8Array(N2); let n = 0; for (let i = 0; i < N2; i++) if (b[i * 4 + 3] > 0) { m[i] = 1; n++; } return { m, n }; }
  function bboxOf(m) { let x0 = 1e9, y0 = 1e9, x1 = -1, y1 = -1; for (let y = 0; y < NB; y++) for (let x = 0; x < NB; x++) if (m[y * NB + x]) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; } return x1 < 0 ? null : { x0, y0, x1, y1, w: x1 - x0 + 1, h: y1 - y0 + 1 }; }
  const CAP = 30;
  function distT(m) { // distance (8 voisins) au masque, plafonnée
    const d = new Uint8Array(N2).fill(CAP), q = new Int32Array(N2); let h = 0, t = 0;
    for (let i = 0; i < N2; i++) if (m[i]) { d[i] = 0; q[t++] = i; }
    while (h < t) { const i = q[h++], x = i % NB, y = (i / NB) | 0, nd = d[i] + 1; if (nd >= CAP) continue;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const xx = x + dx, yy = y + dy; if (xx < 0 || yy < 0 || xx >= NB || yy >= NB) continue; const j = yy * NB + xx; if (d[j] > nd) { d[j] = nd; q[t++] = j; } } }
    return d;
  }
  function pixels(m) { const xs = [], ys = []; for (let i = 0; i < N2; i++) if (m[i]) { xs.push(i % NB); ys.push((i / NB) | 0); } return { xs, ys }; }
  function pairStats(par, chi) { // écart, recouvrement
    const dt = distT(par), px = pixels(chi); let gap = CAP, o = 0;
    for (let k = 0; k < px.xs.length; k++) { const d = dt[px.ys[k] * NB + px.xs[k]]; if (d < gap) gap = d; if (d === 0) o++; }
    return { gap, o, ratio: px.xs.length ? o / px.xs.length : 0 };
  }
  const meanX = (m, y0, y1) => { let s = 0, n = 0; for (let y = y0; y <= y1; y++) for (let x = 0; x < NB; x++) if (m[y * NB + x]) { s += x; n++; } return n ? s / n : null; };

  // ---------- caractéristiques du torse ----------
  function torsoFeat(m, bb) {
    let maxW = 0; const rw = [];
    for (let y = bb.y0; y <= bb.y1; y++) { let a = 1e9, b = -1; for (let x = 0; x < NB; x++) if (m[y * NB + x]) { if (x < a) a = x; if (x > b) b = x; } rw[y] = b < 0 ? 0 : b - a + 1; if (y < bb.y0 + bb.h * 0.45 && rw[y] > maxW) maxW = rw[y]; }
    let shRow = bb.y0; for (let y = bb.y0; y <= bb.y1; y++) if (rw[y] >= 0.78 * maxW) { shRow = y; break; }
    let a = 1e9, b = -1; for (let x = 0; x < NB; x++) if (m[(shRow + 6) * NB + x]) { if (x < a) a = x; if (x > b) b = x; }
    return { shRow, edgeL: a, edgeR: b, neckX: meanX(m, bb.y0, bb.y0 + 3), maxW };
  }

  // ---------- table des raccords et plages attendues ----------
  const PAIRS = [ // enfant, parent, [ratio min, ratio max]
    ['armL', 'torso', [0.005, 0.40]], ['armR', 'torso', [0.005, 0.40]], ['legs', 'boots', [0.0, 1]], ['bootL', 'legs', [0.02, 0.95]], ['bootR', 'legs', [0.02, 0.95]],
    ['torso', 'legs', [0.005, 0.35]], ['face', 'torso', [0.02, 0.5]], ['belt', 'torso', [0.5, 1]], ['pauL', 'torso', [0.05, 0.9]], ['pauR', 'torso', [0.05, 0.9]],
    ['handL', 'armL', [0.1, 0.8]], ['handR', 'armR', [0.1, 0.8]], ['hair', 'face', [0.2, 1]], ['beard', 'face', [0.2, 1]], ['helm', 'face', [0.2, 1]],
  ];
  const VIS = { face: 0.55, armL: 0.4, armR: 0.35, torso: 0.5, legs: 0.2, bootL: 0.6, bootR: 0.6, handL: 0.7, handR: 0.7, helm: 0.85, hair: 0.6, belt: 0.8, pauL: 0.8, pauR: 0.8 };
  const lum = (r, g, b) => 0.3 * r + 0.59 * g + 0.11 * b;

  // ---------- analyse d'un héros ----------
  function analyze(e, opt) {
    const L = Q.layoutHero(e, opt && opt.noRig), items = L.items, P = L.P;
    const info = {}, owner = new Int16Array(N2).fill(-1), raw = Q.finishHero(Q.renderItems(items), P);
    items.forEach((it, idx) => { const p = planeOf(it); const bb = bboxOf(p.m); it._m = p.m; it._n = p.n; it._bb = bb; it._idx = idx; info[it.role] = it; for (let i = 0; i < N2; i++) if (p.m[i]) owner[i] = idx; });
    const fails = [], M = {};
    const fail = (key, detail) => { fails.push({ key, detail }); };
    // 1. raccords
    const boots = new Uint8Array(N2); ['bootL', 'bootR'].forEach(r => { if (info[r]) for (let i = 0; i < N2; i++) if (info[r]._m[i]) boots[i] = 1; });
    M.pairs = {};
    PAIRS.forEach(([c, p, [lo, hi]]) => {
      const ch = info[c], pa = p === 'boots' ? { _m: boots } : info[p]; if (!ch || !pa || !ch._n) return;
      const st = pairStats(pa._m, ch._m); M.pairs[c + '|' + p] = st;
      if (st.gap > 0) fail('raccord', c + ' flotte à ' + st.gap + ' px de ' + p);
      else if (st.ratio < lo) fail('raccord', c + ' effleure à peine ' + p + ' (' + (st.ratio * 100).toFixed(1) + ' %)');
      else if (st.ratio > hi) fail('raccord', c + ' enfoui dans ' + p + ' (' + (st.ratio * 100).toFixed(0) + ' %)');
    });
    // 2. couches visibles
    const vis = {}; items.forEach((it, idx) => { if (!it._n) return; let v = 0; for (let i = 0; i < N2; i++) if (it._m[i] && owner[i] === idx) v++; vis[it.role] = v / it._n; });
    M.vis = vis; for (const k in VIS) if (vis[k] != null && vis[k] < VIS[k] && !(k === 'face' && (info.helm || info.hair || info.beard || info.hornL))) fail('couche', k + ' caché à ' + (100 - vis[k] * 100).toFixed(0) + ' % par les couches du dessus');
    // 3. proportions
    const head = ['face', 'hair', 'helm', 'hornL', 'hornR'].map(r => info[r] && info[r]._bb).filter(Boolean), top = Math.min(...head.map(b => b.y0));
    const bot = Math.max(...['bootL', 'bootR'].map(r => info[r] && info[r]._bb ? info[r]._bb.y1 : 0)), H = bot - top + 1;
    M.H = H; M.top = top; M.bot = bot;
    const faceH = info.face._bb ? info.face._bb.h : 0; M.headRatio = (faceH + 0) / H;
    const legTop = info.legs._bb.y0; M.legRatio = (bot - legTop + 1) / H; M.torsoRatio = info.torso._bb.h / H;
    M.handY = info.handL._bb ? (info.handL._bb.y0 + info.handL._bb.y1) / 2 : 0; M.handRel = (M.handY - info.torso._bb.y0) / info.torso._bb.h;
    if (top < 0) fail('cadre', 'la tête sort du cadre (' + top + ')');
    if (M.legRatio < 0.3 || M.legRatio > 0.6) fail('proportion', 'jambes = ' + (M.legRatio * 100).toFixed(0) + ' % de la taille');
    // 4. symétrie (autour du centre du torse)
    const tf = torsoFeat(info.torso._m, info.torso._bb), tcx = (info.torso._bb.x0 + info.torso._bb.x1) / 2; M.tf = tf;
    const aL = info.armL._bb, aR = info.armR._bb;
    M.asymX = Math.abs((tcx - (aL.x0 + aL.x1) / 2) - ((aR.x0 + aR.x1) / 2 - tcx)); M.asymY = Math.abs(aL.y0 - aR.y0);
    if (M.asymX > 4) fail('symétrie', 'bras décentrés de ' + M.asymX.toFixed(1) + ' px'); if (M.asymY > 3) fail('symétrie', 'épaules à hauteurs différentes (' + M.asymY + ' px)');
    M.shoulderGap = aL.y0 - tf.shRow; if (Math.abs(M.shoulderGap) > 6) fail('anatomie', 'bras attachés ' + (M.shoulderGap > 0 ? 'trop bas' : 'trop haut') + ' (' + M.shoulderGap + ' px de la ligne d\'épaules)');
    const fx = meanX(info.face._m, info.face._bb.y1 - 4, info.face._bb.y1); M.neckOff = fx == null || tf.neckX == null ? 0 : fx - tf.neckX; if (Math.abs(M.neckOff) > 3) fail('anatomie', 'tête décentrée de ' + M.neckOff.toFixed(1) + ' px par rapport au cou');
    // 5. sol et centrage
    if (bot < 205 || bot > 209) fail('sol', 'pieds à y=' + bot + ' (attendu ≈ 208)');
    // 6. découpes et alpha, sur le rendu brut
    let semi = 0, isolated = 0, edge = 0, edgeDark = 0, seam = 0, seamBad = 0;
    const A = (x, y) => x >= 0 && y >= 0 && x < NB && y < NB && raw[(y * NB + x) * 4 + 3] > 0, lm = (x, y) => { const i = (y * NB + x) * 4; return lum(raw[i], raw[i + 1], raw[i + 2]); };
    for (let y = 0; y < NB; y++) for (let x = 0; x < NB; x++) { const i = (y * NB + x) * 4, a = raw[i + 3]; if (!a) continue; if (a < 255) semi++;
      if (!(A(x - 1, y) || A(x + 1, y) || A(x, y - 1) || A(x, y + 1) || A(x - 1, y - 1) || A(x + 1, y - 1) || A(x - 1, y + 1) || A(x + 1, y + 1))) isolated++;
      if (!(A(x - 1, y) && A(x + 1, y) && A(x, y - 1) && A(x, y + 1))) { edge++; if (lm(x, y) < 70) edgeDark++; }
      for (const [dx, dy] of [[1, 0], [0, 1]]) { const xx = x + dx, yy = y + dy; if (!A(xx, yy)) continue; const o1 = owner[y * NB + x], o2 = owner[yy * NB + xx]; if (o1 < 0 || o2 < 0 || o1 === o2) continue; seam++;
        const j = (yy * NB + xx) * 4, l1 = lm(x, y), l2 = lm(xx, yy); if (l1 > 95 && l2 > 95 && Math.abs(raw[i] - raw[j]) + Math.abs(raw[i + 1] - raw[j + 1]) + Math.abs(raw[i + 2] - raw[j + 2]) > 90) seamBad++; } }
    M.semi = semi; M.isolated = isolated; M.edgeDark = edge ? edgeDark / edge : 1; M.seamBad = seam ? seamBad / seam : 0; M.seamN = seam;
    if (isolated > 0) fail('découpe', isolated + ' pixel(s) isolé(s)'); if (semi > 0) fail('découpe', semi + ' pixels semi-transparents');
    if (M.edgeDark < 0.9) fail('contour', 'contour sombre sur ' + (M.edgeDark * 100).toFixed(0) + ' % seulement'); if (M.seamBad > 0.35) fail('raccord', 'coupures claires visibles entre pièces (' + (M.seamBad * 100).toFixed(0) + ' %)');
    // sortie légère
    const slim = {}; for (const k in M) if (k !== 'tf') slim[k] = M[k];
    return { P, fails, M: slim, items: items.map(i => ({ role: i.role, k: i.k, i: i.i })) };
  }

  // ---------- calibrage ----------
  const RIG = {}; window.LBRig = RIG;
  const rigKeyOf = {
    legs: (P, L) => 'legs:' + P.legs[0] + ':' + P.legs[1] + '@boot:' + P.boot,
    torso: (P) => 'torso:' + P.torso[0] + ':' + P.torso[1] + '@' + P.legs[0] + ':' + P.legs[1],
    face: (P) => 'face@' + P.torso[0] + ':' + P.torso[1],
    armL: (P) => 'armL:arm_L:' + P.arm + '@' + P.torso[0] + ':' + P.torso[1],
    armR: (P) => 'armR:arm_R:' + P.arm + '@' + P.torso[0] + ':' + P.torso[1],
    belt: (P) => 'belt:belt:' + P.belt + '@' + P.torso[0] + ':' + P.torso[1],
    pauL: (P) => 'pauL:pau_L:' + P.pau + '@' + P.torso[0] + ':' + P.torso[1],
    pauR: (P) => 'pauR:pau_R:' + P.pau + '@' + P.torso[0] + ':' + P.torso[1],
    handL: (P, L, it) => 'handL:' + it.k + ':' + it.i + '@arm_L:' + P.arm,
    handR: (P, L, it) => 'handR:' + it.k + ':' + it.i + '@arm_R:' + P.arm,
  };
  const PARENT = { legs: 'boots', torso: 'legs', face: 'torso', armL: 'torso', armR: 'torso', belt: 'torso', pauL: 'torso', pauR: 'torso', handL: 'armL', handR: 'armR' };
  const BAND = { legs: [0, 1], torso: [0.01, 0.12], face: [0.03, 0.30], armL: [0.01, 0.2], armR: [0.01, 0.2], belt: [0.6, 1], pauL: [0.2, 0.8], pauR: [0.2, 0.8], handL: [0.15, 0.6], handR: [0.15, 0.6] };
  const R = 7;

  // coût d'un décalage (dx,dy) du masque enfant par rapport au parent ; plus petit = meilleur raccord
  function costFn(role, par, chi, ctx) {
    const dt = distT(par), px = pixels(chi), n = px.xs.length, bc = bboxOf(chi), band = BAND[role];
    return (dx, dy) => {
      let gap = CAP, o = 0;
      for (let k = 0; k < n; k++) { const x = px.xs[k] + dx, y = px.ys[k] + dy; const d = x < 0 || y < 0 || x >= NB || y >= NB ? CAP : dt[y * NB + x]; if (d < gap) gap = d; if (d === 0) o++; }
      const ratio = o / n; let c = gap * 12 + (ratio < band[0] ? (band[0] - ratio) * 160 : ratio > band[1] ? (ratio - band[1]) * 160 : 0) + (dx * dx + dy * dy) * 0.03;
      const top = bc.y0 + dy, cx = (bc.x0 + bc.x1) / 2 + dx, bot = bc.y1 + dy;
      if (role === 'armL' || role === 'armR') { c += 1.6 * Math.abs(top - (ctx.tf.shRow + 2)); const edge = role === 'armL' ? ctx.tf.edgeL : ctx.tf.edgeR, inner = role === 'armL' ? bc.x1 + dx : bc.x0 + dx; c += 1.2 * Math.max(0, Math.abs(inner - edge) - 4);
        if (ctx.partner) c += 2 * Math.abs(Math.abs(ctx.tcx - ctx.partner.cx) - Math.abs(cx - ctx.tcx)) + 2 * Math.abs(top - ctx.partner.top); }
      if (role === 'face') { const fx = meanX(chi, bc.y1 - 4, bc.y1); if (fx != null && ctx.tf.neckX != null) c += 3 * Math.abs(fx + dx - ctx.tf.neckX); }
      if (role === 'torso') { const tx = (bc.x0 + bc.x1) / 2 + dx; c += 2 * Math.abs(tx - ctx.legsCx); }
      if (role === 'legs') { c += 2 * Math.abs(cx - ctx.bootsCx); }
      if (role === 'pauL' || role === 'pauR') { const edge = role === 'pauL' ? ctx.tf.edgeL : ctx.tf.edgeR, mid = (bc.y0 + bc.y1) / 2 + dy; c += 1.2 * Math.abs(mid - (ctx.tf.shRow + 5)) + 1.2 * Math.abs(cx - edge); }
      if (role === 'handL' || role === 'handR') { c += 2 * Math.abs(cx - ctx.parCx) + 1.5 * Math.max(0, top - ctx.parBot) ; }
      return c;
    };
  }
  function solveBest(f) { let best = 1e18, bx = 0, by = 0; for (let dy = -R; dy <= R; dy++) for (let dx = -R; dx <= R; dx++) { const c = f(dx, dy); if (c < best) { best = c; bx = dx; by = dy; } } return [bx, by, best]; }

  function calibrate(order, nHeroes, log) {
    const stats = {};
    order.forEach((role) => {
      const solved = {}, per = {}; let seen = 0;
      for (let i = 0; i < nHeroes; i++) {
        const e = ent('cal', i); const L = Q.layoutHero(e), P = L.P, it = L.items.find(x => x.role === role); if (!it) continue;
        const key = rigKeyOf[role](P, L, it); if (RIG[key]) continue; seen++;
        if ((per[key] || 0) >= (role === 'face' ? 5 : 1)) continue; per[key] = (per[key] || 0) + 1;
        // le masque enfant à sa place par défaut (sans correction de sa propre clé)
        const pl = L.items; const info = {}; pl.forEach(x => { if (x.role) info[x.role] = x; });
        const par = PARENT[role] === 'boots' ? (() => { const m = new Uint8Array(N2); ['bootL', 'bootR'].forEach(r => { const p = planeOf(info[r]); for (let k = 0; k < N2; k++) if (p.m[k]) m[k] = 1; }); return m; })() : planeOf(info[PARENT[role]]).m;
        const chi = planeOf(it).m, ctx = {};
        const pb = bboxOf(par), cb = bboxOf(chi); if (!pb || !cb) continue;
        if (role === 'torso') ctx.legsCx = (pb.x0 + pb.x1) / 2;
        if (role === 'legs') ctx.bootsCx = (pb.x0 + pb.x1) / 2;
        if (['face', 'armL', 'armR', 'pauL', 'pauR', 'belt'].includes(role)) { ctx.tf = torsoFeat(par, pb); ctx.tcx = (pb.x0 + pb.x1) / 2; }
        if (role === 'armR') { const aLit = info.armL, pb2 = bboxOf(planeOf(aLit).m); ctx.partner = { cx: (pb2.x0 + pb2.x1) / 2, top: pb2.y0 }; }
        if (role === 'handL' || role === 'handR') { ctx.parCx = (pb.x0 + pb.x1) / 2; ctx.parBot = pb.y1; }
        const [dx, dy, c] = solveBest(costFn(role, par, chi, ctx));
        (solved[key] = solved[key] || []).push([dx, dy, c]);
      }
      let cnt = 0; for (const key in solved) { const a = solved[key], med = (k) => a.map(v => v[k]).sort((x, y) => x - y)[a.length >> 1]; RIG[key] = [med(0), med(1)]; cnt++; }
      stats[role] = cnt; if (log) log(role + ' : ' + cnt + ' raccords calibrés');
    });
    return stats;
  }

  // ---------- campagne de mesures ----------
  function campaign(n, prefix, opt) {
    const res = [], agg = {};
    for (let i = 0; i < n; i++) { const r = analyze(ent(prefix, i), opt); res.push({ id: prefix + i, fails: r.fails.map(f => f.key + ' : ' + f.detail), keys: [...new Set(r.fails.map(f => f.key))], M: r.M, P: { race: r.P.race, torso: r.P.torso, legs: r.P.legs, arm: r.P.arm, face: r.P.face } });
      r.fails.forEach(f => { agg[f.key] = (agg[f.key] || 0) + 1; }); }
    return { n, perfect: res.filter(r => !r.fails.length).length, byKey: agg, heroes: res };
  }
  return { analyze, campaign, calibrate, RIG, ent, planeOf };
})();

// Moteur de contrôle : node qa/run.js [--src=index.html] [--n=600] [--cal=6000]
// Produit : qa/rig.json (table de placements), qa/out/rapport.json, qa/out/avant_apres.png
const { chromium } = require('playwright'); const fs = require('fs'), path = require('path');
const arg = (k, d) => { const a = process.argv.find(x => x.startsWith('--' + k + '=')); return a ? a.split('=')[1] : d; };
const SRC = path.resolve(arg('src', path.join(__dirname, '..', 'index.html'))), N = +arg('n', 600), CAL = +arg('cal', 6000), OUT = path.join(__dirname, 'out');
fs.mkdirSync(OUT, { recursive: true });
(async () => {
  const b = await chromium.launch(), p = await b.newPage(); p.on('pageerror', e => console.log('ERR', e.message)); p.on('console', m => { if (m.type() === 'log') console.log('  ', m.text()); });
  await p.goto('file://' + SRC); await p.waitForFunction(() => window.LBPixel && LBPixel.partsReady && LBPixel.partsReady(), null, { timeout: 90000 });
  await p.addScriptTag({ path: path.join(__dirname, 'qa-core.js') });
  const t0 = Date.now();
  const before = await p.evaluate((n) => QA.campaign(n, 'val', { noRig: true }), N); console.log('avant : ' + before.perfect + ' / ' + N + ' assemblages sans défaut', before.byKey);
  await p.evaluate((cal) => { window.__log = []; return QA.calibrate(['legs', 'torso', 'face', 'armL', 'armR', 'belt', 'pauL', 'pauR', 'handL', 'handR'], cal, (s) => console.log(s)); }, CAL);
  const rig = await p.evaluate(() => QA.RIG); fs.writeFileSync(path.join(__dirname, 'rig.json'), JSON.stringify(rig));
  const after = await p.evaluate((n) => QA.campaign(n, 'val'), N); console.log('après : ' + after.perfect + ' / ' + N + ' assemblages sans défaut', after.byKey);
  fs.writeFileSync(path.join(OUT, 'rapport.json'), JSON.stringify({ avant: { parfaits: before.perfect, defauts: before.byKey }, apres: { parfaits: after.perfect, defauts: after.byKey }, n: N, rig_entrees: Object.keys(rig).length, pires: after.heroes.filter(h => h.fails.length).slice(0, 40) }, null, 1));
  // planche avant / après
  const img = await p.evaluate(() => { const ids = [0, 3, 5, 8, 12, 17, 21, 26, 30, 34, 41, 47]; const cv = document.createElement('canvas'); cv.width = 216 * 12; cv.height = 216 * 2; const g = cv.getContext('2d'); g.fillStyle = '#2a1f36'; g.fillRect(0, 0, cv.width, cv.height);
    ids.forEach((i, k) => [true, false].forEach((nr, row) => { const r = LBPixel.qa.composeHero(QA.ent('val', i), { noRig: nr, raw: nr }).buf; const c = document.createElement('canvas'); c.width = c.height = 216; c.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(r), 216, 216), 0, 0); g.drawImage(c, k * 216, row * 216); }));
    return cv.toDataURL(); });
  fs.writeFileSync(path.join(OUT, 'avant_apres.png'), Buffer.from(img.split(',')[1], 'base64'));
  console.log('durée ' + ((Date.now() - t0) / 1000).toFixed(0) + ' s'); await b.close();
})();

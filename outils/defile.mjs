// node outils/defile.mjs <dossier> [LxH] [positions] [--sombre|--calme] : une photo par position du récit, puis une planche. Serveur local attendu sur le port 8123.
import { mkdirSync, writeFileSync } from 'fs'; import { resolve } from 'path';
const { chromium } = await import(process.env.PLAYWRIGHT || 'playwright-core');
const [dos, size = '1440x860', liste] = process.argv.slice(2), [width, height] = size.split('x').map(Number), pos = liste && !liste.startsWith('--') ? liste.split(',').map(Number) : Array.from({ length: 15 }, (_, i) => i), port = width < 700;
mkdirSync(dos, { recursive: true });
const b = await chromium.launch({ executablePath: process.env.CHROME, channel: process.env.CHROME ? undefined : 'chrome', args: ['--no-sandbox', '--use-angle=' + (process.env.ANGLE || 'metal'), '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const cx = await b.newContext({ viewport: { width, height }, isMobile: port, hasTouch: port, colorScheme: process.argv.includes('--sombre') ? 'dark' : 'light', reducedMotion: process.argv.includes('--calme') ? 'reduce' : 'no-preference' }), p = await cx.newPage();
p.on('console', m => ['error', 'warning'].includes(m.type()) && !/GPU stall|swiftshader|software/i.test(m.text()) && console.log(m.type(), m.text().slice(0, 900), m.location().url)); p.on('pageerror', e => console.log('ERREUR', e.stack));
await p.goto('http://localhost:8123/?version=animee'); await p.waitForFunction('window.__banc', null, { timeout: 60000 }); await p.evaluate('document.fonts.ready');
for (const x of pos) { await p.evaluate(x => __banc.pose(x), x); await p.waitForTimeout(500); await p.screenshot({ path: `${dos}/${x.toFixed(2)}.jpg`, type: 'jpeg', quality: 88 }); if (process.argv.includes('--infos')) console.log(JSON.stringify(await p.evaluate('__banc.infos()'))); }
const L = port ? 5 : 2, w = port ? 340 : 900; writeFileSync(`${dos}/planche.html`, `<body style="margin:0;background:#888;display:grid;grid-template-columns:repeat(${L},${w}px);gap:4px">${pos.map(n => `<img src="${n.toFixed(2)}.jpg" width=${w} style="display:block">`).join('')}`);
const q = await b.newPage({ viewport: { width: L * (w + 4), height: 400 } }); await q.goto('file://' + resolve(dos, 'planche.html')); await q.screenshot({ path: `${dos}/planche.jpg`, type: 'jpeg', fullPage: true }); await b.close();

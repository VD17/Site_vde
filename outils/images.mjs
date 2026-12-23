// node outils/images.mjs : photographie les objets 3D pour la version à lire et l'image de partage. Serveur local attendu sur le port 8123.
import { writeFileSync } from 'fs';
const { chromium } = await import(process.env.PLAYWRIGHT || 'playwright-core');
const b = await chromium.launch({ executablePath: process.env.CHROME, channel: process.env.CHROME ? undefined : 'chrome', args: ['--no-sandbox', '--use-angle=' + (process.env.ANGLE || 'metal'), '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const p = await b.newPage({ viewport: { width: 2000, height: 1300 } }); await p.goto('http://localhost:8123/?version=animee'); await p.waitForFunction('window.__banc', null, { timeout: 90000 });
for (const [nom, x, w, h] of [['serrure', 0, 1200, 1000], ['reseau', 2, 1200, 1000], ['securite', 3, 1200, 1000], ['identites', 4, 1200, 1000], ['automatisation', 5, 1200, 1000], ['cloud', 6, 1200, 1000], ['platine', 10, 1200, 1000], ['panther', 11, 1000, 1000], ['harmony', 12, 1000, 1000], ['proxmox', 13, 1000, 1000]]) {
  const url = await p.evaluate(([x, w, h]) => { __banc.pose(x, 4); const s = document.querySelector('#scene'), c = document.createElement('canvas'), g = c.getContext('2d', { willReadFrequently: true }); c.width = s.width; c.height = s.height; g.drawImage(s, 0, 0);
    const d = g.getImageData(0, 0, c.width, c.height).data; let a = c.width, b = 0, e = c.height, f = 0; for (let j = 0; j < c.height; j += 2) for (let i = 0; i < c.width; i += 2) if (d[(j * c.width + i) * 4 + 3] > 20) { a = Math.min(a, i); b = Math.max(b, i); e = Math.min(e, j); f = Math.max(f, j); }
    const k = Math.min(w * .97 / (b - a), h * .97 / (f - e)), o = document.createElement('canvas'), G = o.getContext('2d'); o.width = w; o.height = h; G.imageSmoothingQuality = 'high'; const lw = (b - a) * k, lh = (f - e) * k; G.drawImage(c, a, e, b - a, f - e, (w - lw) / 2, (h - lh) / 2, lw, lh); return o.toDataURL('image/webp', .86); }, [x, w, h]);
  writeFileSync(`images/${nom}.webp`, Buffer.from(url.split(',')[1], 'base64'));
}
await p.setViewportSize({ width: 1200, height: 630 }); await p.addStyleTag({ content: 'header{display:none!important}' }); await p.evaluate(() => { dispatchEvent(new Event('resize')); __banc.pose(0); }); await p.waitForTimeout(300); await p.screenshot({ path: 'images/partage.jpg', type: 'jpeg', quality: 86 }); await b.close();

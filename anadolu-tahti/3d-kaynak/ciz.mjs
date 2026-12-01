// 3D sahneleri çizip şeffaf PNG olarak kaydeder. Kullanım: node ciz.mjs <specs.json> <çıktı klasörü>
import http from 'http'; import fs from 'fs'; import path from 'path';
import puppeteer from '/Users/ridvan/code/canli-krallik/build/node_modules/puppeteer-core/lib/esm/puppeteer/puppeteer-core.js';
const KOK = path.dirname(new URL(import.meta.url).pathname);
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.glb': 'model/gltf-binary', '.png': 'image/png', '.stl': 'application/octet-stream' };
const srv = http.createServer((q, s) => { const f = path.join(KOK, decodeURIComponent(q.url.split('?')[0])); fs.readFile(f, (e, d) => { if (e) { s.writeHead(404); s.end(); return; } s.writeHead(200, { 'Content-Type': MIME[path.extname(f)] || 'application/octet-stream' }); s.end(d); }); }).listen(8097);
const [specDosya, cikti] = process.argv.slice(2); fs.mkdirSync(cikti, { recursive: true });
const specs = JSON.parse(fs.readFileSync(specDosya, 'utf8'));
const b = await puppeteer.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: 'new', args: ['--use-angle=metal', '--enable-gpu'], protocolTimeout: 300000 });
const p = await b.newPage(); p.on('pageerror', e => console.log('HATA', e.message)); p.on('console', m => { if (m.type() === 'error') console.log('konsol', m.text()); });
await p.goto('http://localhost:8097/render.html'); await p.waitForFunction('window.hazir', { timeout: 60000 });
for (const [ad, spec] of Object.entries(specs)) {
  const url = await p.evaluate(async s => {
    const u = await window.ciz(s); const im = new Image(); im.src = u; await im.decode();
    const c = document.createElement('canvas'); c.width = im.width; c.height = im.height; const x = c.getContext('2d'); x.drawImage(im, 0, 0);
    const d = x.getImageData(0, 0, c.width, c.height).data; let x0 = c.width, y0 = c.height, x1 = 0, y1 = 0;
    for (let y = 0; y < c.height; y++) for (let i = 0; i < c.width; i++) if (d[(y * c.width + i) * 4 + 3] > 8) { if (i < x0) x0 = i; if (i > x1) x1 = i; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    if (x1 < x0) return u; const w = x1 - x0 + 1, h = y1 - y0 + 1, k = Math.max(w, h) + 4; const o = document.createElement('canvas'); o.width = k; o.height = k;
    o.getContext('2d').drawImage(c, x0, y0, w, h, (k - w) / 2, k - h - 2, w, h); return o.toDataURL('image/png');
  }, spec);
  fs.writeFileSync(path.join(cikti, ad + '.png'), Buffer.from(url.split(',')[1], 'base64')); console.log('çizildi', ad);
}
await b.close(); srv.close();

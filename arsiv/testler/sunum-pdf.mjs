import puppeteer from '/Users/ridvan/code/canli-krallik/build/node_modules/puppeteer-core/lib/esm/puppeteer/puppeteer-core.js';
import fs from 'fs';
const OUT = '/Users/ridvan/.claude/jobs/62d8db13/tmp/pdf'; fs.mkdirSync(OUT, { recursive: true });
const bek = ms => new Promise(r => setTimeout(r, ms));
const b = await puppeteer.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: 'new' });
const p = await b.newPage(); await p.setViewport({ width: 1600, height: 900, deviceScaleFactor: 1.5 });
await p.goto('file:///Users/ridvan/Desktop/Anadolu-Tahti-Sunum/sunum.html#1', { waitUntil: 'load' }); await bek(1500);
await p.addStyleTag({ content: '#ipucu,#sayac{display:none!important}.slayt.aktif{animation:none!important}' });
const n = await p.evaluate(() => S.length); const dosyalar = [];
for (let i = 0; i < n; i++) {
  await p.evaluate(j => goster(j), i); await bek(400);
  let f = `${OUT}/${String(i + 1).padStart(2, '0')}.jpg`; await p.screenshot({ path: f, type: 'jpeg', quality: 88 }); dosyalar.push(f);
  if (i === 6) { await p.evaluate(() => ileri()); await bek(500); f = `${OUT}/07b.jpg`; await p.screenshot({ path: f, type: 'jpeg', quality: 88 }); dosyalar.push(f); }
}
const html = '<html><head><style>@page{size:1600px 900px;margin:0}body{margin:0}img{display:block;width:1600px;height:900px;page-break-after:always}</style></head><body>' +
  dosyalar.map(f => `<img src="data:image/jpeg;base64,${fs.readFileSync(f).toString('base64')}">`).join('') + '</body></html>';
const q = await b.newPage(); await q.setContent(html, { waitUntil: 'load' });
await q.pdf({ path: '/Users/ridvan/Desktop/Anadolu-Tahti-Sunum.pdf', width: '1600px', height: '900px', printBackground: true, pageRanges: `1-${dosyalar.length}` });
console.log('sayfa', dosyalar.length); await b.close();

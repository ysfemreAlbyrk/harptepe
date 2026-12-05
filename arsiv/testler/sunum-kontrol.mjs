import puppeteer from '/Users/ridvan/code/canli-krallik/build/node_modules/puppeteer-core/lib/esm/puppeteer/puppeteer-core.js';
const OUT = '/Users/ridvan/.claude/jobs/62d8db13/tmp/sk';
import fs from 'fs'; fs.mkdirSync(OUT, { recursive: true });
const b = await puppeteer.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: 'new' });
const p = await b.newPage(); await p.setViewport({ width: 1600, height: 900 });
await p.goto('file:///Users/ridvan/Desktop/Anadolu-Tahti-Sunum/sunum.html#1', { waitUntil: 'load' });
await new Promise(r => setTimeout(r, 1500));
const n = await p.evaluate(() => S.length);
for (let i = 0; i < n; i++) {
  await p.evaluate(j => goster(j), i); await new Promise(r => setTimeout(r, 600));
  const tasma = await p.evaluate(() => { const s = document.querySelector('.slayt.aktif'); return [...s.querySelectorAll('*')].filter(e => { const r = e.getBoundingClientRect(); return r.bottom > 902 || r.right > 1602; }).map(e => e.tagName + '.' + e.className).slice(0, 3); });
  const kirik = await p.evaluate(() => [...document.querySelectorAll('.slayt.aktif img')].filter(i => !i.naturalWidth).map(i => i.src));
  console.log(i + 1, tasma.length ? 'TAŞMA ' + tasma.join(',') : 'ok', kirik.length ? 'KIRIK ' + kirik : '');
  await p.screenshot({ path: `${OUT}/${String(i + 1).padStart(2, '0')}.png` });
  if (i === 6) { await p.evaluate(() => ileri()); await new Promise(r => setTimeout(r, 500)); await p.screenshot({ path: `${OUT}/07b.png` }); }
}
await b.close();

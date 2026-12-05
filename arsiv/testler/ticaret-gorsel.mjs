import puppeteer from '/Users/ridvan/code/canli-krallik/build/node_modules/puppeteer-core/lib/esm/puppeteer/puppeteer-core.js';
import WebSocket from '/Users/ridvan/code/canli-krallik/.claude/worktrees/canli-cok-oyunculu/anadolu-tahti/canli/node_modules/ws/wrapper.mjs';
const bek = ms => new Promise(r => setTimeout(r, ms));
const ws = new WebSocket('ws://localhost:8096'); let D, no = 1;
await new Promise(r => ws.on('open', r));
ws.on('message', m => { m = JSON.parse(m); if (m.t === 'durum') D = m; if (m.t === 'tamam' || m.t === 'hata') console.log('yanıt', m.t, m.m); });
const s = o => { ws.send(JSON.stringify({ ...o, no: no++ })); return bek(400); };
await s({ t: 'yonetim', sifre: '123456' }); await bek(600);
await s({ t: 'komut', komut: 'ver', takim: 0, altin: 0 }); await s({ t: 'eylem', takim: 0, e: { tur: 'ticaret', hedef: 2, ne: 'asker', adet: 50, fiyat: 120 } });
await s({ t: 'eylem', takim: 3, e: { tur: 'ittifak', hedef: 0 } });
const b = await puppeteer.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: 'new' });
const hatalar = [];
const tel = async (takim, dosya, isle) => {
  const p = await b.newPage(); p.on('pageerror', e => hatalar.push(e.message));
  await p.setViewport({ width: 400, height: 860, deviceScaleFactor: 2 });
  await p.goto('http://localhost:8096/', { waitUntil: 'load' });
  await p.evaluate(x => { localStorage.setItem('at_ad', 'Test'); localStorage.setItem('at_sifre', x); localStorage.setItem('at_rol', 'Padişah'); localStorage.setItem('at_girdi', '1'); }, D.takimlar[takim].sifre);
  await p.reload({ waitUntil: 'load' }); await bek(2000);
  await p.evaluate(() => { const bt = [...document.querySelectorAll('button')].find(x => x.textContent.trim().startsWith('🕊 Diplo')); bt && bt.click(); }); await bek(800);
  if (isle) { await p.evaluate(isle); await bek(600); }
  await p.screenshot({ path: `/Users/ridvan/.claude/jobs/62d8db13/tmp/${dosya}.png` });
};
await tel(2, 'tic-alici');
console.log('js hata', hatalar.length ? hatalar.join(' | ') : 'yok');
await b.close(); process.exit(0);

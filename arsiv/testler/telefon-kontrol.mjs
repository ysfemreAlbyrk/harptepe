import puppeteer from '/Users/ridvan/code/canli-krallik/build/node_modules/puppeteer-core/lib/esm/puppeteer/puppeteer-core.js';
import WebSocket from '/Users/ridvan/code/canli-krallik/.claude/worktrees/canli-cok-oyunculu/anadolu-tahti/canli/node_modules/ws/wrapper.mjs';
const bek = ms => new Promise(r => setTimeout(r, ms));
const ws = new WebSocket('ws://localhost:8096'); let D, no = 1;
await new Promise(r => ws.on('open', r));
ws.on('message', m => { m = JSON.parse(m); if (m.t === 'durum') D = m; if (m.t === 'tamam' || m.t === 'hata') console.log('yanıt', m.t, m.m); });
ws.send(JSON.stringify({ t: 'yonetim', sifre: '123456' })); await bek(800);
const KOM = (await (await fetch('http://localhost:8096/map.json')).json()).regions.map(x => x.komsu);
const benim = D.b.map((b, i) => i).filter(i => D.b[i].s === 0);
const kay = benim.find(i => D.b[i].a > 40 && KOM[i].some(j => D.b[j].s === 0)); const hed = KOM[kay].find(j => D.b[j].s === 0);
ws.send(JSON.stringify({ t: 'eylem', takim: 0, e: { tur: 'ordu', kaynak: kay, hedef: hed, asker: 30 }, no: no++ })); await bek(800);
const sifre = D.takimlar[0].sifre;
const b = await puppeteer.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: 'new' });
const p = await b.newPage(); const hatalar = []; p.on('pageerror', e => hatalar.push(e.message));
await p.setViewport({ width: 400, height: 860, deviceScaleFactor: 2 });
await p.goto('http://localhost:8096/', { waitUntil: 'load' });
await p.evaluate(s => { localStorage.setItem('at_ad', 'Test'); localStorage.setItem('at_sifre', s); localStorage.setItem('at_rol', 'Padişah'); localStorage.setItem('at_girdi', '1'); }, sifre);
await p.reload({ waitUntil: 'load' }); await bek(2000);
await p.screenshot({ path: '/Users/ridvan/.claude/jobs/62d8db13/tmp/tel-1.png' });
const sekmeler = await p.evaluate(() => [...document.querySelectorAll('button')].map(x => x.textContent.trim()).filter(x => x.length < 20));
console.log('düğmeler', sekmeler.join(' · '));
for (const ad of ['⚔ Ordu']) {
  await p.evaluate(a => { const bt = [...document.querySelectorAll('button,[onclick]')].find(x => x.tagName==='BUTTON' && x.textContent.trim()===a); bt && bt.click(); }, ad); await bek(800);
  await p.screenshot({ path: `/Users/ridvan/.claude/jobs/62d8db13/tmp/tel-ordu2.png` });
}
console.log('js hata', hatalar.length ? hatalar.join(' | ') : 'yok');
await b.close(); process.exit(0);

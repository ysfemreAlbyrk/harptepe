import puppeteer from '/Users/ridvan/code/canli-krallik/build/node_modules/puppeteer-core/lib/esm/puppeteer/puppeteer-core.js';
const bek = ms => new Promise(r => setTimeout(r, ms));
const b = await puppeteer.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: 'new' });
for (const [ad, w, h] of [['ekran', 1600, 900], ['yonetim', 1300, 1000], ['', 400, 860]]) {
  const p = await b.newPage(); const hatalar = [];
  p.on('response', r => { if (r.status() >= 400) hatalar.push(r.status() + ' ' + r.url()); }); p.on('pageerror', e => hatalar.push(e.message)); p.on('console', m => { if (m.type() === 'error') hatalar.push(m.text()); });
  await p.setViewport({ width: w, height: h });
  await p.goto(`http://localhost:8096/${ad}`, { waitUntil: 'load' }); await bek(1500);
  if (ad === 'yonetim') { await p.evaluate(() => { const i = document.querySelector('input[type=password],input'); if (i) { i.value = '123456'; i.dispatchEvent(new Event('input')); } const bt = [...document.querySelectorAll('button')].find(x => /gir/i.test(x.textContent)); bt && bt.click(); }); await bek(1500); }
  await p.screenshot({ path: `/Users/ridvan/.claude/jobs/62d8db13/tmp/ss-${ad}.png` });
  console.log(ad, hatalar.length ? hatalar.join(' | ') : 'hata yok');
}
await b.close();

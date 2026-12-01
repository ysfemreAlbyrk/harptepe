// Uçtan uca test: yönetim aşamaları ilerletir, botlar oynar, ekran + telefon görüntüsü alınır.
import puppeteer from '/Users/ridvan/code/canli-krallik/build/node_modules/puppeteer-core/lib/esm/puppeteer/puppeteer-core.js';
import WebSocket from 'ws';
const T = process.env.OUT || '/tmp/c', U = 'http://localhost:' + (process.env.PORT || 8088);
const bek = ms => new Promise(r => setTimeout(r, ms));
const ws = new WebSocket(U.replace('http', 'ws')); let D = null; const hatalar = [];
await new Promise(r => ws.on('open', r)); ws.send(JSON.stringify({ t: 'yonetim', sifre: '123456' }));
ws.on('message', m => { m = JSON.parse(m); if (m.t === 'durum') D = m; if (m.t === 'hata') hatalar.push('YÖNETİM: ' + m.m); });
const shot = async (p, f) => { await p.bringToFront(); await bek(500); await p.screenshot({ path: f }); };
const k = o => ws.send(JSON.stringify({ t: 'komut', ...o }));
const b = await puppeteer.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: 'new' });
const ek = await b.newPage(); await ek.setViewport({ width: 1600, height: 900 });
const tel = await b.newPage(); await tel.setViewport({ width: 390, height: 844, isMobile: true, hasTouch: true, deviceScaleFactor: 2 });
for (const [ad, p] of [['ekran', ek], ['telefon', tel]]) { p.on('pageerror', e => hatalar.push(ad + ': ' + e.message)); p.on('console', m => { if (m.type() === 'error') hatalar.push(ad + ' konsol: ' + m.text()); }); }
await ek.goto(U + '/ekran', { waitUntil: 'domcontentloaded' }); await tel.goto(U + '/', { waitUntil: 'domcontentloaded' }); await bek(1500);
await shot(ek, T + '01-lobi.png');
const sifre = D.takimlar[2].sifre;
await tel.bringToFront(); await tel.type('#g-ad', 'Arif'); await tel.type('#g-sifre', sifre); await tel.click('[data-r="Padişah"]'); await shot(tel, T + '02-tel-giris.png');
await tel.click('#giris .ana'); await bek(1200); await shot(tel, T + '03-tel-lobi.png');
k({ komut: 'tumBot', acik: true }); k({ komut: 'bot', takim: 2, acik: true });
k({ komut: 'faz', faz: 'baskent' }); await bek(14000); await shot(ek, T + '04-baskent.png');
k({ komut: 'faz', faz: 'toprak' });
for (let i = 0; i < 4; i++) {
  k({ komut: 'soru', kat: 'toprak', sure: 15 });
  if (i === 0) { await bek(6000); await shot(ek, T + '05-soru-ekran.png'); await shot(tel, T + '06-soru-tel.png'); await bek(9500); } else await bek(15500);
  k({ komut: 'odul' }); await bek(9000);
}
await shot(ek, T + '07-toprak.png');
k({ komut: 'faz', faz: 'asker' }); k({ komut: 'soru', kat: 'asker', sure: 12 }); await bek(13000); k({ komut: 'odul' }); await bek(1500);
k({ komut: 'faz', faz: 'kaynak' }); k({ komut: 'soru', kat: 'kaynak', sure: 12 }); await bek(13000); k({ komut: 'odul' }); await bek(1500);
k({ komut: 'faz', faz: 'baris' }); await bek(5000); await shot(ek, T + '08-baris.png');
const benim = D.b.findIndex(x => x.s === 2);
await tel.evaluate(i => { bolgeTik(i); }, benim); await bek(800); await shot(tel, T + '09-tel-bolge.png');
await tel.evaluate(() => { sekme = 'dukkan'; ciz(); }); await bek(400); await shot(tel, T + '10-tel-dukkan.png');
await bek(60000);
for (let i = 0; i < 5; i++) { await bek(30000); await ek.screenshot({ path: T + `11-savas-${i}.png` }); }
await tel.evaluate(() => { sekme = 'ordu'; ciz(); }); await bek(500); await shot(tel, T + '12-tel-ordu.png');
await tel.evaluate(() => { sekme = 'diplo'; ciz(); }); await bek(500); await shot(tel, T + '13-tel-diplo.png');
const sav = D.savaslar[0]; if (sav) { await tel.evaluate(i => { secili = i; h.odakla(i, 260); sekme = 'bolge'; ciz(); }, sav.bolge); await bek(1200); await shot(tel, T + '14-tel-savas.png'); }
console.log('durum', D.faz, 'savaş', D.savaslar.length, 'ordu', D.ordular.length);
console.log(D.takimlar.map(t => `${t.ad}: ${t.bolge} bölge, ${t.altin} altın, ${t.asker} asker, ${t.puan} puan`).join('\n'));
console.log('HABER:\n' + D.haber.slice(0, 14).map(x => x.m).join('\n'));
console.log('HATALAR:', hatalar.length ? hatalar.slice(0, 20) : 'yok');
await b.close(); ws.close(); process.exit(0);

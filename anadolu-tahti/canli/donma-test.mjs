// Savaş çağına geçişte sayfa donuyor mu? IFRAME=1 ile telefon iframe'i açılır.
import puppeteer from '/Users/ridvan/code/canli-krallik/build/node_modules/puppeteer-core/lib/esm/puppeteer/puppeteer-core.js';
import WebSocket from 'ws';
const PORT = process.env.PORT, U = 'http://localhost:' + PORT;
const bek = ms => new Promise(r => setTimeout(r, ms));
const ws = new WebSocket(U.replace('http', 'ws')); let D;
await new Promise(r => ws.on('open', r)); ws.send(JSON.stringify({ t: 'yonetim', sifre: '123456' }));
ws.on('message', m => { m = JSON.parse(m); if (m.t === 'durum') D = m; });
const k = o => ws.send(JSON.stringify({ t: 'komut', ...o }));
await bek(1000);
const b = await puppeteer.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: 'new', protocolTimeout: 8000 });
const p = await b.newPage(); await p.setViewport({ width: 1600, height: 900 });
p.on('pageerror', e => console.log('SAYFA HATASI', e.message));
await p.goto(U + '/ekran', { waitUntil: 'domcontentloaded' });
await p.evaluate(s => { localStorage.setItem('at_ad', 'Test'); localStorage.setItem('at_sifre', s); localStorage.setItem('at_rol', 'Padişah'); localStorage.setItem('at_girdi', '1'); }, D.takimlar[2].sifre);
if (process.env.IFRAME) await p.evaluate(() => { const f = document.createElement('iframe'); f.src = '/'; f.style.cssText = 'position:fixed;right:0;top:0;width:390px;height:780px'; document.body.appendChild(f); });
k({ komut: 'tumBot', acik: true }); await bek(2000);
k({ komut: 'faz', faz: 'baskent' }); await bek(9000);
k({ komut: 'faz', faz: 'toprak' }); for (let i = 0; i < 3; i++) { k({ komut: 'soru', kat: 'toprak', sure: 5 }); await bek(5500); k({ komut: 'odul' }); await bek(5000); }
k({ komut: 'faz', faz: 'asker' }); k({ komut: 'soru', kat: 'asker', sure: 5 }); await bek(5500); k({ komut: 'odul' });
k({ komut: 'faz', faz: 'baris' }); await bek(4000);
console.log('savaşa geçiliyor');
k({ komut: 'faz', faz: 'savas' });
await bek(35000); const v = D.savaslar[0]; console.log('savaş sayısı', D.savaslar.length);
if (v) await p.evaluate(i => h.odakla(i, 190), v.bolge);
for (let i = 0; i < 12; i++) { await bek(2000); try { const t0 = Date.now(); await p.evaluate(() => 1); console.log(i, 'yanıt', Date.now() - t0, 'ms'); } catch (e) { console.log(i, 'DONDU'); } }
await b.close(); process.exit(0);

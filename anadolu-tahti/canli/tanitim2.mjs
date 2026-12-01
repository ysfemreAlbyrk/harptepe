// Açıklamalı tanıtım videosu: senaryo SAYFANIN İÇİNDE çalışır (yönetim komutlarını kendi websocket'iyle yollar),
// Node sadece ekran akışı karelerini toplar. Kullanım: PORT=8091 YONETIM=123456 OUT=<klasör> node tanitim2.mjs
import puppeteer from '/Users/ridvan/code/canli-krallik/build/node_modules/puppeteer-core/lib/esm/puppeteer/puppeteer-core.js';
import WebSocket from 'ws';
import fs from 'fs';
const PORT = process.env.PORT || 8091, U = 'http://localhost:' + PORT, OUT = process.env.OUT, SIFRE = process.env.YONETIM;
const bek = ms => new Promise(r => setTimeout(r, ms));
fs.mkdirSync(OUT + '/kare', { recursive: true });
// telefon şifresi için durum
const ws = new WebSocket(U.replace('http', 'ws')); let D;
await new Promise(r => ws.on('open', r)); ws.send(JSON.stringify({ t: 'yonetim', sifre: SIFRE }));
ws.on('message', m => { m = JSON.parse(m); if (m.t === 'durum') D = m; }); await bek(1500); ws.close();
const b = await puppeteer.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: 'new', protocolTimeout: 60000 });
const p = await b.newPage(); await p.setViewport({ width: 1600, height: 900 });
let bitti = false; p.on('console', m => { const t = m.text(); if (t === 'SENARYO_BITTI') bitti = true; else if (t.startsWith('SENARYO')) console.log(t); });
await p.goto(U + '/ekran', { waitUntil: 'domcontentloaded' });
await p.evaluate(s => { localStorage.setItem('at_ad', 'Mehmet'); localStorage.setItem('at_sifre', s); localStorage.setItem('at_rol', 'Padişah'); localStorage.removeItem('at_girdi'); }, D.takimlar[2].sifre);
await bek(2500);
const cdp = await p.createCDPSession(); const kareler = []; let cek = true;
const kareDongu = (async () => { while (cek) { const z = Date.now() / 1000; try { const r = await Promise.race([cdp.send('Page.captureScreenshot', { format: 'jpeg', quality: 78, optimizeForSpeed: true }), bek(4000).then(() => null)]); if (r) { const ad = `${OUT}/kare/${String(kareler.length).padStart(6, '0')}.jpg`; kareler.push({ ad, z }); fs.writeFile(ad, Buffer.from(r.data, 'base64'), () => { }); } } catch { await bek(200); } } })();
await p.addScriptTag({ content: `window.YONETIM_SIFRE=${JSON.stringify(SIFRE)};` });
await p.addScriptTag({ path: new URL('./tanitim-senaryo.js', import.meta.url).pathname });
const t0 = Date.now(); while (!bitti && Date.now() - t0 < 15 * 60000) await bek(1000);
cek = false; await kareDongu;
await bek(1500);
let f = 'ffconcat version 1.0\n';
for (let i = 0; i < kareler.length; i++) { const sure = i + 1 < kareler.length ? Math.max(0.01, kareler[i + 1].z - kareler[i].z) : 0.5; f += `file '${kareler[i].ad}'\nduration ${sure.toFixed(3)}\n`; }
f += `file '${kareler[kareler.length - 1].ad}'\n`;
fs.writeFileSync(OUT + '/kareler.ffconcat', f);
console.log('kare', kareler.length, 'süre', (kareler[kareler.length - 1].z - kareler[0].z).toFixed(1), 'sn', bitti ? 'tamam' : 'ZAMAN AŞIMI');
await b.close(); process.exit(0);

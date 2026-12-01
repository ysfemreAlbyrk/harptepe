// Botlarla gerçek zamanlı oyun gösterimi: projeksiyon ekranını video olarak kaydeder.
import puppeteer from '/Users/ridvan/code/canli-krallik/build/node_modules/puppeteer-core/lib/esm/puppeteer/puppeteer-core.js';
import WebSocket from 'ws';
const U = 'http://localhost:' + (process.env.PORT || 8092), OUT = process.env.OUT;
const bek = ms => new Promise(r => setTimeout(r, ms));
const ws = new WebSocket(U.replace('http', 'ws')); let D = null;
await new Promise(r => ws.on('open', r)); ws.send(JSON.stringify({ t: 'yonetim', sifre: '123456' }));
ws.on('message', m => { m = JSON.parse(m); if (m.t === 'durum') D = m; });
const k = o => ws.send(JSON.stringify({ t: 'komut', ...o }));
const b = await puppeteer.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: 'new' });
const ek = await b.newPage(); await ek.setViewport({ width: 1600, height: 900 });
await ek.goto(U + '/ekran', { waitUntil: 'domcontentloaded' }); await bek(2000);
k({ komut: 'tumBot', acik: true });
(await import('fs')).mkdirSync(OUT+'/kare',{recursive:true});
let kno=0, cek=false; const kareAl=async()=>{cek=true;while(cek){const t0=Date.now();await ek.screenshot({path:`${OUT}/kare/${String(kno++).padStart(5,'0')}.jpg`,type:'jpeg',quality:80});await bek(Math.max(0,330-(Date.now()-t0)));}};
const kayit=kareAl();
await bek(4000);
k({ komut: 'faz', faz: 'baskent' }); await bek(12000);
k({ komut: 'faz', faz: 'toprak' });
for (let i = 0; i < 6; i++) { k({ komut: 'soru', kat: 'toprak', sure: 9 }); await bek(9500); k({ komut: 'odul' }); await bek(5000); }
k({ komut: 'faz', faz: 'asker' }); for (let i = 0; i < 2; i++) { k({ komut: 'soru', kat: 'asker', sure: 8 }); await bek(8500); k({ komut: 'odul' }); await bek(2500); }
k({ komut: 'faz', faz: 'kaynak' }); k({ komut: 'soru', kat: 'kaynak', sure: 8 }); await bek(8500); k({ komut: 'odul' }); await bek(2500);
k({ komut: 'faz', faz: 'baris' });
await bek(60000 + 200000);
cek=false; await kayit;
console.log('bitti', D.faz, D.savaslar.length, 'savaş');
console.log(D.haber.slice(0, 10).map(x => x.m).join('\n'));
await b.close(); process.exit(0);

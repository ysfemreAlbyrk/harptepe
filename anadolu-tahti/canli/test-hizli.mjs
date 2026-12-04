// "Soruları atla" ve "hızlı sorular" düğmelerinin testi. Kullanım: PORT=8096 node test-hizli.mjs (sunucu YONETIM=123456 ile açık olmalı)
import WebSocket from 'ws';
const ws = new WebSocket('ws://localhost:' + (process.env.PORT || 8096)); let D;
const bek = ms => new Promise(r => setTimeout(r, ms));
await new Promise(r => ws.on('open', r));
ws.on('message', m => { m = JSON.parse(m); if (m.t === 'durum') D = m; if (m.t === 'tamam' || m.t === 'hata') console.log(m.t === 'hata' ? '✘' : '✔', m.m); });
const k = o => ws.send(JSON.stringify({ t: 'komut', ...o }));
ws.send(JSON.stringify({ t: 'yonetim', sifre: '123456' })); await bek(800);
k({ komut: 'tumBot', acik: true }); k({ komut: 'faz', faz: 'baskent' }); await bek(500);
k({ komut: 'hizliSoru', acik: true }); await bek(300);
k({ komut: 'faz', faz: 'toprak' }); await bek(300);
const t0 = Date.now(); k({ komut: 'soru', kat: 'toprak' }); await bek(500);
console.log('hızlı soru süresi (sn):', ((D.quiz.bit - D.quiz.bas) / 1000).toFixed(1));
await bek(5500); console.log('5,5 sn sonra soru:', D.quiz ? D.quiz.durum : 'kapandı ve ödül dağıtıldı', '· toprak hakkı alan takım:', D.takimlar.filter(t => t.toprakHak > 0).length);
k({ komut: 'hizliKurulum' }); await bek(1500);
console.log('aşama:', D.faz, '· başkent:', D.takimlar.filter(t => t.baskent != null).length, '/', D.takimlar.length, '· sahipli il:', D.b.filter(b => b.s != null).length, '/ 60',
  '· altın (ilk takım):', D.takimlar[0].altin, '· asker (ilk takım):', D.takimlar[0].asker);
process.exit(0);

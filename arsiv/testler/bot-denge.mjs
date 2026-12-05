// Botlarla tam oyun: sorular → barış → savaş; sonunda fetih / direniş sayıları ve takım durumları
import WebSocket from '/Users/ridvan/code/canli-krallik/.claude/worktrees/canli-cok-oyunculu/anadolu-tahti/canli/node_modules/ws/wrapper.mjs';
const bek = ms => new Promise(r => setTimeout(r, ms));
let D = null; const ws = new WebSocket('ws://localhost:' + (process.env.PORT || 8097));
await new Promise(r => ws.on('open', r));
ws.on('message', m => { m = JSON.parse(m); if (m.t === 'durum') D = m; });
ws.send(JSON.stringify({ t: 'yonetim', sifre: '123456' }));
const k = o => ws.send(JSON.stringify({ t: 'komut', ...o }));
await bek(1000);
k({ komut: 'yeniOyun', takimSayisi: 10 }); await bek(1500);
k({ komut: 'fazSure', fazSure: { baris: 1, savas: 7, taht: 2 } }); k({ komut: 'tumBot', acik: true }); await bek(500);
k({ komut: 'faz', faz: 'baskent' }); await bek(12000);
const soru = async kat => { k({ komut: 'soru', kat, sure: 14 }); await bek(15000); k({ komut: 'soruKapat' }); await bek(500); k({ komut: 'odul' }); await bek(9000); };
k({ komut: 'faz', faz: 'toprak' }); for (let i = 0; i < 6; i++) await soru('toprak');
k({ komut: 'faz', faz: 'asker' }); await soru('asker'); await soru('asker');
k({ komut: 'faz', faz: 'kaynak' }); await soru('kaynak'); await soru('kaynak');
const ozet = ad => console.log(ad, '| sahipli il', D.b.filter(b => b.s != null).length, '|', D.takimlar.map(t => `${t.ad.split(' ')[0]}: ${t.bolge}il ${t.altin}a ${t.gida ?? '?'}g`).join(' · '));
ozet('SORULAR BİTTİ');
k({ komut: 'faz', faz: 'baris' }); await bek(62000); ozet('BARIŞ BİTTİ');
const fetih = new Set(), direnis = new Set(), sureDoldu = new Set(), kitlik = new Set();
const t0 = Date.now();
while (Date.now() - t0 < 9.5 * 60000 && D.faz !== 'bitti') {
  await bek(3000);
  for (const h of D.haber || []) { const a = h.m + h.z; if (h.tur === 'fetih') fetih.add(a); if (h.tur === 'direnis') (h.m.includes('süre doldu') ? sureDoldu : direnis).add(a); if (h.m.includes('kıtlık')) kitlik.add(a); }
}
ozet('OYUN SONU (' + D.faz + ')');
console.log(`Fetih: ${fetih.size} · Savunma kazandı (saldıran tükendi): ${direnis.size} · Süre doldu: ${sureDoldu.size} · Kıtlık mesajı: ${kitlik.size}`);
console.log('Puan:', D.takimlar.slice().sort((a, b) => (b.puan || 0) - (a.puan || 0)).map(t => `${t.ad} ${t.puan}`).join(' · '));
process.exit(0);

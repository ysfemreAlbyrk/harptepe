// Otomatik bot oyunu: açık bir oyunu baştan sona botlarla oynatır. Projeksiyondan izlenir; isteyen telefonla bir takıma girip botun yerine geçer.
// Kullanım: PORT=8080 YONETIM=<şifre> node oto-oyun.mjs   (isteğe bağlı: YENI=10 yeni oyun kurar, SURE="1,8,3" barış/savaş/taht dakikası, ATLA=1 soruları atlar)
import WebSocket from 'ws';
const PORT = process.env.PORT || 8080, SIFRE = process.env.YONETIM;
const [baris, savas, taht] = (process.env.SURE || '1,8,3').split(',').map(Number);
const bek = ms => new Promise(r => setTimeout(r, ms));
let D = null; let ws;
function baglan() {
  return new Promise((ok, red) => {
    ws = new WebSocket('ws://localhost:' + PORT);
    ws.on('open', () => ws.send(JSON.stringify({ t: 'yonetim', sifre: SIFRE })));
    ws.on('message', m => { m = JSON.parse(m); if (m.t === 'durum') { D = m; ok(); } if (m.t === 'hata') console.log('⚠', m.m); if (m.t === 'yenile') setTimeout(() => baglan(), 500); });
    ws.on('error', red);
  });
}
const k = o => ws.send(JSON.stringify({ t: 'komut', ...o }));
const log = m => console.log(new Date().toLocaleTimeString('tr-TR'), m);
async function bekleKadar(kosul, ms, ad) { const son = Date.now() + ms; while (Date.now() < son) { if (D && kosul(D)) return true; await bek(500); } log(`(${ad}: süre doldu, devam)`); return false; }
async function soru(kat, sure = 12) {
  k({ komut: 'soru', kat, sure });
  await bekleKadar(d => d.quiz && d.quiz.kat === kat, 5000, 'soru açılması');
  await bekleKadar(d => !d.quiz || d.quiz.durum !== 'acik' || d.quiz.cevapSay >= d.takimlar.filter(t => !t.elendi).length, (sure + 2) * 1000, 'cevaplar');
  k({ komut: 'soruKapat' }); await bek(1500); k({ komut: 'odul' }); await bek(2500);
}
await baglan();
if (process.env.YENI) { k({ komut: 'yeniOyun', takimSayisi: +process.env.YENI }); await bek(2500); await baglan(); }
k({ komut: 'fazSure', fazSure: { baris, savas, taht } });
k({ komut: 'tumBot', acik: true }); await bek(1500);
log(`Başladı · ${D.takimlar.length} krallık · çağlar ${baris}/${savas}/${taht} dk`);
if (process.env.ATLA) { // sunum: soruları atla, doğrudan Barış çağı
  k({ komut: 'hizliKurulum' }); await bekleKadar(d => d.faz === 'baris', 8000, 'hızlı kurulum'); log('⏩ Sorular atlandı, Barış çağı');
} else {
if (D.faz === 'lobi') { k({ komut: 'faz', faz: 'baskent' }); }
await bekleKadar(d => d.takimlar.filter(t => !t.elendi).every(t => t.baskent != null), 40000, 'başkentler');
log(`👑 Başkentler: ${D.takimlar.filter(t => t.baskent != null).length}`);
k({ komut: 'faz', faz: 'toprak' }); await bek(1500);
for (let i = 0; i < 6; i++) { await soru('toprak', 10); await bekleKadar(d => d.takimlar.every(t => !t.toprakHak), 15000, 'toprak seçimi'); }
log(`🏳 Sahipli il: ${D.b.filter(b => b.s != null).length}`);
k({ komut: 'faz', faz: 'asker' }); await bek(1000); await soru('asker', 10); await soru('asker', 10);
k({ komut: 'faz', faz: 'kaynak' }); await bek(1000); await soru('kaynak', 10);
k({ komut: 'faz', faz: 'baris' }); log('🕊 Barış çağı');
}
await bekleKadar(d => d.faz === 'savas', (baris + 1) * 60000, 'savaş');
log('⚔ Savaş çağı — botlar oynuyor');
let son = '';
while (D.faz !== 'bitti') {
  await bek(15000);
  const s = `${D.faz} · ${D.savaslar.length} kuşatma · ${D.ordular.length} yürüyen ordu · ` + D.takimlar.filter(t => !t.elendi).map(t => `${t.ad.split(' ')[0]} ${t.bolge}`).join(', ');
  if (s !== son) { log(s); son = s; }
}
log('🏆 Bitti: ' + D.takimlar.slice().sort((a, b) => (b.puan || 0) - (a.puan || 0)).slice(0, 3).map(t => `${t.ad} ${t.puan}`).join(' · '));
process.exit(0);

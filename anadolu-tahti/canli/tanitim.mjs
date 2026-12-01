// Açıklamalı tanıtım videosu çeker: yönetim komutlarıyla oyunu yürütür, projeksiyon ekranına yazı/kart ekler, kamerayı oynatır.
// Kullanım: PORT=8091 YONETIM=123456 OUT=<klasör> node tanitim.mjs
import puppeteer from '/Users/ridvan/code/canli-krallik/build/node_modules/puppeteer-core/lib/esm/puppeteer/puppeteer-core.js';
import WebSocket from 'ws';
import fs from 'fs';
const PORT = process.env.PORT || 8091, U = 'http://localhost:' + PORT, OUT = process.env.OUT;
const bek = ms => new Promise(r => setTimeout(r, ms));
const guvenli = pr => Promise.race([pr.catch(e => console.log('atlandı:', e.message.slice(0, 60))), bek(12000)]);
fs.mkdirSync(OUT + '/kare', { recursive: true });
const ws = new WebSocket(U.replace('http', 'ws')); let D = null;
await new Promise(r => ws.on('open', r)); ws.send(JSON.stringify({ t: 'yonetim', sifre: process.env.YONETIM }));
ws.on('message', m => { m = JSON.parse(m); if (m.t === 'durum') D = m; });
const k = o => ws.send(JSON.stringify({ t: 'komut', ...o }));
await bek(1500);
const b = await puppeteer.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: 'new', protocolTimeout: 30000 });
const p = await b.newPage(); await p.setViewport({ width: 1600, height: 900 });
await p.goto(U + '/ekran', { waitUntil: 'domcontentloaded' });
// telefon önizlemesi için oturum bilgisini (aynı köken) önceden yaz
const tel = D.takimlar[2];
await p.evaluate(s => { localStorage.setItem('at_ad', 'Mehmet'); localStorage.setItem('at_sifre', s); localStorage.setItem('at_rol', 'Padişah'); localStorage.removeItem('at_girdi'); }, tel.sifre);
await bek(2500);
await p.addStyleTag({ content: `
 #yazi{position:fixed;left:50%;bottom:58px;transform:translateX(-50%);z-index:80;background:rgba(16,11,4,.9);border:2px solid #e8b84a;color:#f6e2a8;padding:14px 26px;font:700 25px Inter,sans-serif;max-width:76%;text-align:center;box-shadow:0 10px 30px #000c;display:none;line-height:1.35}
 #yazi small{display:block;font-weight:500;font-size:18px;color:#ddd;margin-top:4px}
 #kart{position:fixed;inset:0;z-index:90;background:radial-gradient(ellipse at center,#2a2316,#0b0d12);display:none;flex-direction:column;align-items:center;justify-content:center;text-align:center;color:#f6e2a8}
 #kart h1{font:800 64px Cinzel,Georgia,serif;color:#e8b84a;margin:10px 0}
 #kart p{font:500 26px Inter,sans-serif;max-width:1100px;line-height:1.45;margin:6px 0}
 #kart img{height:200px;filter:drop-shadow(0 10px 14px #000)}
 #telefon{position:fixed;right:350px;top:80px;width:390px;height:780px;z-index:70;border:12px solid #111;border-radius:42px;overflow:hidden;box-shadow:0 20px 50px #000;display:none;background:#12151d;transform:scale(.92);transform-origin:top right}
 #telefon iframe{width:100%;height:100%;border:0}
 #rozet{position:fixed;left:20px;top:78px;z-index:80;background:#e8b84a;color:#1a1405;font:800 20px Inter;padding:6px 14px;display:none}` });
await p.evaluate(() => { for (const id of ['yazi', 'kart', 'telefon', 'rozet']) { const d = document.createElement('div'); d.id = id; document.body.appendChild(d); } });
const yazi = (m, alt = '') => guvenli(p.evaluate((m, a) => { const d = document.getElementById('yazi'); if (!m) { d.style.display = 'none'; return; } d.innerHTML = m + (a ? `<small>${a}</small>` : ''); d.style.display = 'block'; }, m, alt));
const rozet = m => guvenli(p.evaluate(m => { const d = document.getElementById('rozet'); d.style.display = m ? 'block' : 'none'; d.textContent = m || ''; }, m));
const kart = async (img, baslik, metin, ms) => { await p.evaluate((i, b, t) => { const d = document.getElementById('kart'); d.innerHTML = (i ? `<img src="${i}">` : '') + `<h1>${b}</h1>` + t.map(x => `<p>${x}</p>`).join(''); d.style.display = 'flex'; }, img, baslik, metin); await bek(ms); await p.evaluate(() => document.getElementById('kart').style.display = 'none'); };
const telefon = async ac => guvenli(p.evaluate(ac => { const d = document.getElementById('telefon'); if (ac && !d.firstChild) d.innerHTML = '<iframe src="/"></iframe>'; d.style.display = ac ? 'block' : 'none'; }, ac));
const telIs = js => guvenli(p.evaluate(js => { try { const w = document.querySelector('#telefon iframe').contentWindow; return w.eval(js); } catch (e) { return String(e); } }, js));
const kamera = (i, w) => guvenli(p.evaluate((i, w) => { if (i == null) h.kameraGit(); else h.odakla(i, w); }, i, w));
const kameraXY = (x, y, w) => p.evaluate((x, y, w) => h.kameraGit(x, y, w), x, y, w);
const id = ad => D && D.takimlar ? null : null;

// ---- kayıt: CDP ekran akışı (zaman damgalı kareler)
const cdp = await p.createCDPSession(); const kareler = [];
cdp.on('Page.screencastFrame', async f => { const ad = `${OUT}/kare/${String(kareler.length).padStart(6, '0')}.jpg`; fs.promises.writeFile(ad, Buffer.from(f.data, 'base64')); kareler.push({ ad, z: f.metadata.timestamp }); try { await cdp.send('Page.screencastFrameAck', { sessionId: f.sessionId }); } catch { } });
await cdp.send('Page.startScreencast', { format: 'jpeg', quality: 82, maxWidth: 1600, maxHeight: 900, everyNthFrame: 2 });
// ekran sabitken de kare gelsin diye küçük bir canlılık (saniye sayacı zaten değişiyor)

// 1) Açılış
await kart('img/3d/saray.png', '⚜ Anadolu Tahtı', ['60 kişilik, gerçek zamanlı krallık oyunu', '10–12 krallık · her krallıkta 5–6 kişi · herkesin telefonu bir silah'], 6000);
// 2) Katılım
await yazi('📱 Herkes karekodu okutur, takımının şifresini yazar', 've Osmanlı divanındaki rolünü seçer: Padişah, Serasker, Defterdar, Kazasker, Reisülküttap, Hafiye Başı');
await bek(5000);
await telefon(true); await bek(5500);
await telIs("document.querySelector('#giris .ana').click()"); await bek(2500);
k({ komut: 'bot', takim: 2, acik: true }); k({ komut: 'tumBot', acik: true });
await yazi('Telefon girince oyuncu takımının ekranını görür', 'altın, gıda, kendi askerleri ve görev fermanı · diğer krallıkların askeri GİZLİ'); await bek(5000);
await telIs("sekme='diger';ciz()"); await yazi('📜 Her oyuncunun telefonunda kendi görev fermanı yazar', 'Padişah karar verir, Serasker ordu yürütür, Defterdar satın alır, Kazasker ambara ve binalara bakar…'); await bek(6000);
await telefon(false);
// 3) Başkent
k({ komut: 'faz', faz: 'baskent' }); await rozet('1 · BAŞKENT SEÇİMİ');
await yazi('👑 Başkent seçimi: sorgusuz, isteyen önce seçer', 'Başkentler birbirine komşu olamaz · kale ve sancak haritada belirir'); await bek(9000);
const bk = D.takimlar.map(t => t.baskent).filter(x => x != null);
if (bk[0] != null) { await kamera(bk[0], 230); await yazi('🏰 Her krallığın başkent kalesi, arması ve sancağı', 'Askerler başkentte doğar, cepheye oradan yürür'); await bek(5000); await kamera(null); await bek(1500); }
// 4) Sorular
k({ komut: 'faz', faz: 'toprak' }); await rozet('2 · TOPRAK YARIŞMASI');
k({ komut: 'soru', kat: 'toprak', sure: 14 });
await yazi('❓ Soru projeksiyonda, cevap telefondan', 'En hızlı doğru: 2 il · doğru: 1 il · yanlış: 15 altın'); await telefon(true); await bek(7000);
await telIs("var i=document.getElementById('q-c'); if(i){i.value='Altın'; cevapla();}"); await bek(7500);
k({ komut: 'soruKapat' }); await bek(2500); k({ komut: 'odul' }); await yazi('Süre bitti: kim bildi, kim en hızlıydı?', 'Ödüller otomatik dağıtılır'); await bek(5000);
await telefon(false);
await yazi('🏳 Kazanılan haklarla krallıklar sınırlarına komşu illeri seçer', 'Haritada krallıklar büyümeye başlar'); await bek(9000);
k({ komut: 'soru', kat: 'toprak', sure: 10 }); await yazi('İkinci soru…'); await bek(10500); k({ komut: 'odul' }); await bek(8000);
for (let i = 0; i < 3; i++) { k({ komut: 'soru', kat: 'toprak', sure: 8 }); await yazi('Sorular devam ediyor…', `${i + 3}. soru`); await bek(8500); k({ komut: 'odul' }); await bek(6000); }
await yazi(null);
k({ komut: 'faz', faz: 'asker' }); await rozet('3 · ASKER YARIŞMASI'); k({ komut: 'soru', kat: 'asker', sure: 9 }); await yazi('🛡 Asker sorusu: doğru 40, en hızlı 50, yanlış 30 asker', 'Askerler başkente yazılır'); await bek(9500); k({ komut: 'odul' }); await bek(3500);
k({ komut: 'faz', faz: 'kaynak' }); await rozet('4 · KAYNAK YARIŞMASI'); k({ komut: 'soru', kat: 'kaynak', sure: 9 }); await yazi('🪙 Kaynak sorusu: altın ve gıda', 'Altınla asker, top, sur alınır; gıda orduyu besler'); await bek(9500); k({ komut: 'odul' }); await bek(3500);
// 5) Barış
k({ komut: 'faz', faz: 'baris' }); await rozet('🕊 BARIŞ ÇAĞI');
await yazi('🕊 Barış Çağı: dükkân açıldı, saldırı yok', 'Boş kalan iller bağımsız beylik olur (gri kuleler, 60–150 yerli asker)'); await bek(8000);
await telefon(true); await telIs("(()=>{const i=D.takimlar[BEN.takim].baskent;secili=i;sekme='bolge';ciz();h.odakla(i,420)})()"); await yazi('📍 Kendi iline dokun: ordu + yerli asker, üretim, hamleler', 'Her düğmede o işi hangi rolün yapacağı yazar'); await bek(7000);
await telIs("sekme='dukkan';ciz()"); await yazi('🛒 Dükkân ve 🌾 ambar', 'Her 10 asker dakikada 1 gıda yer · ambar boşalırsa askerler kaçar · çiftlik +6 gıda'); await bek(7000);
await telefon(false);
await yazi('🛡 Her il kendi yerli askerini toplar', 'Yerli asker ilden çıkmaz, gıda yemez, saldırıda savunur · fethedilen ilde sıfırdan başlar'); await bek(7000);
// 6) Savaş
k({ komut: 'faz', faz: 'savas' }); await rozet('⚔ SAVAŞ ÇAĞI');
await yazi('⚔ Savaş Çağı! Sıra yok: herkes aynı anda oynar', 'Bir krallık aynı anda 3 cepheye kadar saldırabilir'); await bek(9000);
await yazi('🚩 Ordular haritada yürür: il başına 30–50 saniye', 'Sayıları gizli · saldırılan krallığın telefonu titrer: “⚠ Konya’ya ordu yaklaşıyor!”'); await bek(10000);
const sahneler = [
  ['🔥 Kuşatma 2–5 dakika sürer', 'Üstteki çubuk kimin üstün olduğunu, saat kalan süreyi gösterir · yetişen takviye savaşa katılır'],
  ['🧱 Sur savunmayı 1,5 kat yapar, 💣 top suru yıkar', 'Dağda 5 saldıran = 3 savunan · ormanda 5 = 4 · tepede 7 = 5'],
  ['📜 Haraç: “50 altın ver, yoksa Konya’ya gireriz!”', 'Öderse 5 dk saldırmazlık · “HODRİ MEYDAN!” derse savaş kızışır'],
  ['🏆 Fethedilen ile sancak dikilir', 'Başkent düşerse hazinenin yarısı yağmalanır'],
];
let sn = 0; const t0 = Date.now();
while (Date.now() - t0 < 150000) {
  const v = D.savaslar.find(x => x.bit - D.z > 30000) || D.savaslar[0];
  if (v) {
    const [a, alt] = sahneler[sn % sahneler.length]; sn++;
    await yazi(a, alt); await kamera(v.bolge, 200); await bek(7000);
    await kamera(null); await bek(3500);
  } else { await yazi('Ordular cepheye yürüyor…'); await bek(4000); }
  if (sn === 2) { await telefon(true); await telIs("sekme='ordu';ciz()"); await yazi('⚔ Serasker’in telefonu: cepheler, üstünlük, geri çekil düğmesi', 'Yoldaki ordular ve üstümüze gelenler burada'); await bek(7000); await telefon(false); sn++; }
}
await yazi(null); await rozet(null);
await kart('img/3d/asker0.png', 'Taht kimin olacak?', ['Fetih · ittifak · ihanet · hodri meydan', 'Son dakikalarda Taht Kavgası: İstanbul ve Ankara çift puan', '⚜ Anadolu Tahtı'], 7000);
await cdp.send('Page.stopScreencast');
// ffconcat: gerçek zaman damgalarıyla
let f = 'ffconcat version 1.0\n';
for (let i = 0; i < kareler.length; i++) { const sure = i + 1 < kareler.length ? Math.max(0.01, kareler[i + 1].z - kareler[i].z) : 0.5; f += `file '${kareler[i].ad}'\nduration ${sure.toFixed(3)}\n`; }
f += `file '${kareler[kareler.length - 1].ad}'\n`;
fs.writeFileSync(OUT + '/kareler.ffconcat', f);
console.log('kare', kareler.length, 'süre', (kareler[kareler.length - 1].z - kareler[0].z).toFixed(1), 'sn');
await b.close(); ws.close(); process.exit(0);

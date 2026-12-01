// Tanıtım senaryosu — ekran sayfasının içinde çalışır (h = harita, D = durum ekranın kendi değişkenleri)
(async () => {
  const bek = ms => new Promise(r => setTimeout(r, ms));
  const log = m => console.log('SENARYO ' + m);
  const st = document.createElement('style'); st.textContent = `
   #yazi{position:fixed;left:50%;bottom:58px;transform:translateX(-50%);z-index:80;background:rgba(16,11,4,.92);border:2px solid #e8b84a;color:#f6e2a8;padding:14px 26px;font:700 25px Inter,sans-serif;max-width:76%;text-align:center;box-shadow:0 10px 30px #000c;display:none;line-height:1.35}
   #yazi small{display:block;font-weight:500;font-size:18px;color:#ddd;margin-top:4px}
   #kart{position:fixed;inset:0;z-index:90;background:radial-gradient(ellipse at center,#2a2316,#0b0d12);display:none;flex-direction:column;align-items:center;justify-content:center;text-align:center;color:#f6e2a8}
   #kart h1{font:800 64px Cinzel,Georgia,serif;color:#e8b84a;margin:10px 0}
   #kart p{font:500 26px Inter,sans-serif;max-width:1100px;line-height:1.45;margin:6px 0}
   #kart img{height:200px;filter:drop-shadow(0 10px 14px #000)}
   #telefon{position:fixed;right:350px;top:80px;width:390px;height:780px;z-index:70;border:12px solid #111;border-radius:42px;overflow:hidden;box-shadow:0 20px 50px #000;display:none;background:#12151d;transform:scale(.92);transform-origin:top right}
   #telefon iframe{width:100%;height:100%;border:0}
   #rozet{position:fixed;left:20px;top:78px;z-index:80;background:#e8b84a;color:#1a1405;font:800 20px Inter;padding:6px 14px;display:none}`;
  document.head.appendChild(st);
  for (const id of ['yazi', 'kart', 'telefon', 'rozet']) { const d = document.createElement('div'); d.id = id; document.body.appendChild(d); }
  const $ = s => document.getElementById(s);
  const yazi = (m, a = '') => { const d = $('yazi'); if (!m) { d.style.display = 'none'; return; } d.innerHTML = m + (a ? `<small>${a}</small>` : ''); d.style.display = 'block'; };
  const rozet = m => { const d = $('rozet'); d.style.display = m ? 'block' : 'none'; d.textContent = m || ''; };
  const kart = async (img, b, t, ms) => { const d = $('kart'); d.innerHTML = (img ? `<img src="${img}">` : '') + `<h1>${b}</h1>` + t.map(x => `<p>${x}</p>`).join(''); d.style.display = 'flex'; await bek(ms); d.style.display = 'none'; };
  const telefon = ac => { const d = $('telefon'); if (ac && !d.firstChild) d.innerHTML = '<iframe src="/"></iframe>'; d.style.display = ac ? 'block' : 'none'; };
  const tel = js => { try { return document.querySelector('#telefon iframe').contentWindow.eval(js); } catch (e) { log('tel hata ' + e.message); } };
  const kamera = (i, w) => { if (i == null) h.kameraGit(); else h.odakla(i, w); };
  // yönetim bağlantısı
  const yw = new WebSocket((location.protocol === 'https:' ? 'wss://' : 'ws://') + location.host);
  await new Promise(r => yw.onopen = r); yw.send(JSON.stringify({ t: 'yonetim', sifre: window.YONETIM_SIFRE }));
  const k = o => yw.send(JSON.stringify({ t: 'komut', ...o }));
  await bek(800);
  log('başladı');
  await kart('img/3d/saray.png', '⚜ Anadolu Tahtı', ['60 kişilik, gerçek zamanlı krallık oyunu', '10–12 krallık · her krallıkta 5–6 kişi · herkesin telefonu bir silah'], 6000);
  yazi('📱 Herkes karekodu okutur, takımının şifresini yazar', 've Osmanlı divanındaki rolünü seçer: Padişah, Serasker, Defterdar, Kazasker, Reisülküttap, Hafiye Başı'); await bek(5000);
  telefon(true); await bek(5500);
  tel("document.querySelector('#giris .ana').click()"); await bek(2500);
  k({ komut: 'tumBot', acik: true }); k({ komut: 'bot', takim: 2, acik: true });
  yazi('Telefon girince oyuncu kendi krallığını görür', 'altın, gıda, kendi askerleri ve görev fermanı · diğer krallıkların askeri GİZLİ'); await bek(5000);
  tel("sekme='diger';ciz()"); yazi('📜 Her oyuncunun telefonunda kendi görev fermanı yazar', 'Padişah karar verir, Serasker ordu yürütür, Defterdar satın alır, Kazasker ambara ve binalara bakar…'); await bek(6500);
  telefon(false);
  log('başkent');
  k({ komut: 'faz', faz: 'baskent' }); rozet('1 · BAŞKENT SEÇİMİ');
  yazi('👑 Başkent seçimi: sorgusuz, isteyen önce seçer', 'Başkentler birbirine komşu olamaz · kale ve sancak haritada belirir'); await bek(9000);
  const bk = D.takimlar.map(t => t.baskent).filter(x => x != null);
  if (bk.length) { kamera(bk[0], 230); yazi('🏰 Her krallığın başkent kalesi, arması ve sancağı', 'Askerler başkentte doğar, cepheye oradan yürür'); await bek(5500); kamera(null); await bek(1500); }
  log('sorular');
  k({ komut: 'faz', faz: 'toprak' }); rozet('2 · TOPRAK YARIŞMASI');
  k({ komut: 'soru', kat: 'toprak', sure: 14 });
  yazi('❓ Soru projeksiyonda, cevap telefondan', 'En hızlı doğru: 2 il · doğru: 1 il · yanlış: 15 altın'); telefon(true); await bek(7000);
  tel("var i=document.getElementById('q-c'); if(i){i.value='Altın'; cevapla();}"); await bek(7500);
  k({ komut: 'soruKapat' }); await bek(2500); k({ komut: 'odul' }); yazi('Süre bitti: kim bildi, kim en hızlıydı?', 'Ödüller otomatik dağıtılır'); await bek(5000);
  telefon(false);
  yazi('🏳 Kazanılan haklarla krallıklar sınırlarına komşu illeri seçer', 'Haritada krallıklar büyümeye başlar'); await bek(9000);
  k({ komut: 'soru', kat: 'toprak', sure: 10 }); yazi('İkinci soru…', 'Bu sefer kimse cevabını kaçırmasın!'); await bek(10500); k({ komut: 'odul' }); await bek(8000);
  for (let i = 0; i < 3; i++) { k({ komut: 'soru', kat: 'toprak', sure: 8 }); yazi('Sorular devam ediyor…', `${i + 3}. soru`); await bek(8500); k({ komut: 'odul' }); await bek(6000); }
  yazi(null);
  k({ komut: 'faz', faz: 'asker' }); rozet('3 · ASKER YARIŞMASI'); k({ komut: 'soru', kat: 'asker', sure: 9 }); yazi('🛡 Asker sorusu: doğru 40, en hızlı 50, yanlış 30 asker', 'Askerler başkente yazılır'); await bek(9500); k({ komut: 'odul' }); await bek(3500);
  k({ komut: 'faz', faz: 'kaynak' }); rozet('4 · KAYNAK YARIŞMASI'); k({ komut: 'soru', kat: 'kaynak', sure: 9 }); yazi('🪙 Kaynak sorusu: altın ve gıda', 'Altınla asker, top, sur alınır; gıda orduyu besler'); await bek(9500); k({ komut: 'odul' }); await bek(3500);
  log('barış');
  k({ komut: 'faz', faz: 'baris' }); rozet('🕊 BARIŞ ÇAĞI');
  yazi('🕊 Barış Çağı: dükkân açıldı, saldırı yok', 'Boş kalan iller bağımsız beylik olur (gri kuleler, 60–150 yerli asker)'); await bek(8000);
  telefon(true); tel("(()=>{const i=D.takimlar[BEN.takim].baskent;secili=i;sekme='bolge';ciz();h.odakla(i,420)})()"); yazi('📍 Kendi iline dokun: ordu + yerli asker, üretim, hamleler', 'Her düğmede o işi hangi rolün yapacağı yazar'); await bek(7000);
  tel("sekme='dukkan';ciz()"); yazi('🛒 Dükkân ve 🌾 ambar', 'Her 10 asker dakikada 1 gıda yer · ambar boşalırsa askerler kaçar · çiftlik +6 gıda'); await bek(7000);
  telefon(false);
  yazi('🛡 Her il kendi yerli askerini toplar', 'Yerli asker ilden çıkmaz, gıda yemez, saldırıda savunur · fethedilen ilde sıfırdan başlar'); await bek(6000);
  log('savaş');
  k({ komut: 'faz', faz: 'savas' }); rozet('⚔ SAVAŞ ÇAĞI'); await bek(4500);
  yazi('⚔ Savaş Çağı! Sıra yok: herkes aynı anda oynar', 'Bir krallık aynı anda 3 cepheye kadar saldırabilir'); await bek(8000);
  yazi('🚩 Ordular haritada yürür: il başına 30–50 saniye', 'Sayıları gizli · saldırılan krallığın telefonu titrer: “⚠ Konya’ya ordu yaklaşıyor!”'); await bek(9000);
  const sahneler = [
    ['🔥 Kuşatma 2–5 dakika sürer', 'Üstteki çubuk kimin üstün olduğunu, saat kalan süreyi gösterir · yetişen takviye savaşa katılır'],
    ['🧱 Sur savunmayı 1,5 kat yapar, 💣 top suru yıkar', 'Dağda 5 saldıran = 3 savunan · ormanda 5 = 4 · tepede 7 = 5'],
    ['📜 Haraç: “50 altın ver, yoksa Konya’ya gireriz!”', 'Öderse 5 dk saldırmazlık · “HODRİ MEYDAN!” derse savaş kızışır'],
    ['🏆 Fethedilen ile sancak dikilir', 'Başkent düşerse hazinenin yarısı yağmalanır'],
    ['🌾 Kuşatılan il ne altın ne gıda üretir', 'Uzun kuşatma, savunanın ambarını da eritir'],
  ];
  let sn = 0, telGosterildi = false; const t0 = Date.now();
  while (Date.now() - t0 < 140000) {
    const z = Date.now() + (D.z - Date.now());
    const v = D.savaslar.find(x => x.bit - z > 25000) || D.savaslar[0];
    if (v) { const [a, alt] = sahneler[sn % sahneler.length]; sn++; yazi(a, alt); kamera(v.bolge, 190); await bek(7500); kamera(null); await bek(3500); }
    else { yazi('Ordular cepheye yürüyor…', 'Birazdan ilk kuşatmalar başlar'); await bek(4000); }
    if (sn === 2 && !telGosterildi) { telGosterildi = true; telefon(true); tel("sekme='ordu';ciz()"); yazi('⚔ Serasker’in telefonu: cepheler, üstünlük, geri çekil düğmesi', 'Yoldaki ordular ve üstümüze gelenler burada'); await bek(7500); telefon(false); }
  }
  yazi(null); rozet(null); kamera(null);
  await kart('img/3d/asker0.png', 'Taht kimin olacak?', ['Fetih · ittifak · ihanet · hodri meydan', 'Son dakikalarda Taht Kavgası: İstanbul ve Ankara çift puan', '⚜ Anadolu Tahtı'], 7000);
  console.log('SENARYO_BITTI');
})();

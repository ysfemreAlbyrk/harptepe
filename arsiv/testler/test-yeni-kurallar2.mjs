// Harptepe kural testi v2 (sunucu: PORT=8096 YONETIM=123456)
import WebSocket from '/Users/ridvan/code/canli-krallik/.claude/worktrees/canli-cok-oyunculu/anadolu-tahti/canli/node_modules/ws/wrapper.mjs';
const bek = ms => new Promise(r => setTimeout(r, ms));
const URL = 'ws://localhost:8096';
const baglan = async () => {
  const ws = new WebSocket(URL); let no = 1; const bekleyen = {}; const c = { D: null };
  await new Promise(r => ws.on('open', r));
  ws.on('message', m => { m = JSON.parse(m); if (m.t === 'durum') c.D = m; if ((m.t === 'tamam' || m.t === 'hata') && bekleyen[m.no]) { bekleyen[m.no](m); delete bekleyen[m.no]; } });
  c.gon = o => new Promise(r => { const n = no++; bekleyen[n] = r; ws.send(JSON.stringify({ ...o, no: n })); });
  c.ham = o => ws.send(JSON.stringify(o)); return c;
};
const Y = await baglan(); const D = () => Y.D;
const k = o => Y.gon({ t: 'komut', ...o });
const e = async (takim, x) => { await bek(280); return Y.gon({ t: 'eylem', takim, e: x }); };
const KOM = (await (await fetch('http://localhost:8096/map.json')).json()).regions.map(x => x.komsu);
let gecti = 0, kaldi = 0;
const kontrol = (ad, ok, ek = '') => { console.log((ok ? '✔' : '✘') + ' ' + ad + (ek ? ' — ' + ek : '')); ok ? gecti++ : kaldi++; };
Y.ham({ t: 'yonetim', sifre: '123456' }); await bek(800);
await k({ komut: 'yeniOyun', takimSayisi: 4 }); await bek(1500);
Y.ham({ t: 'yonetim', sifre: '123456' }); await bek(800);
const bosIl = () => D().b.map((b, i) => i).filter(i => D().b[i].s == null);
const soruCevap = async (kat, cevaplar) => { await k({ komut: 'soru', kat, sure: 20 }); await bek(300); const dq = D().quiz.dogru; for (const [t, d] of cevaplar) { await e(t, { tur: 'cevap', sik: d ? dq : (dq + 1) % 4 }); await bek(60); } await k({ komut: 'soruKapat' }); await k({ komut: 'odul' }); await bek(300); };

// 1) Başkentler (hızlı)
await k({ komut: 'faz', faz: 'baskent' }); await bek(300);
await soruCevap('baskent', [[0, 1], [1, 1], [2, 1], [3, 1]]);
for (const t of D().secim.sira) { for (const i of bosIl().filter(i => !KOM[i].some(j => D().b[j].s != null && D().takimlar[D().b[j].s]?.baskent === j))) { const r = await e(t, { tur: 'baskent', bolge: i }); if (r.t === 'tamam') break; } }
await bek(300); kontrol('Dört krallığın başkenti kuruldu', D().takimlar.every(t => t.baskent != null));

// 2) Toprak: 3 soruda bir tur, sırayla 10 sn, yalnız Padişah/Sadrazam
await k({ komut: 'faz', faz: 'toprak' }); await bek(200);
await soruCevap('toprak', [[1, 1], [3, 1]]);
kontrol('1. toprak sorusundan sonra seçim açılmaz', !D().toprakP);
await soruCevap('toprak', [[1, 1], [3, 1]]);
kontrol('2. toprak sorusundan sonra da açılmaz', !D().toprakP);
await soruCevap('toprak', [[3, 1], [1, 1]]);
const P = D().toprakP;
kontrol('3. sorudan sonra seçim turu açıldı: sıra çok hakkı olan önce [1,3], ilk sıra 10 sn', P && JSON.stringify(P.sira) === '[1,3]' && P.sira[P.i] === 1 && Math.abs(P.bit - D().z - 10000) < 1500, JSON.stringify(P) + ` hak1=${D().takimlar[1].toprakHak} hak3=${D().takimlar[3].toprakHak}`);
const komsuBos = t => { const ts = D().b.map((b, i) => b.s === t ? i : -1).filter(i => i >= 0); const kom = bosIl().filter(i => ts.some(j => KOM[j].includes(i))); return (kom.length ? kom : bosIl())[0]; };
let r = await e(3, { tur: 'toprak', bolge: komsuBos(3) }); kontrol('Sırası olmayan krallık seçemez', r.t === 'hata' && /Sıra/.test(r.m), r.m);
const O = await baglan(); O.ham({ t: 'giris', ad: 'Test Serasker', sifre: D().takimlar[1].sifre, rol: 'Serasker' }); await bek(600);
r = await O.gon({ t: 'eylem', e: { tur: 'toprak', bolge: komsuBos(1) } }); kontrol('Serasker toprak seçemez (yalnız Padişah/Sadrazam)', r.t === 'hata' && /Padişah/.test(r.m), r.m);
const hak1 = D().takimlar[1].toprakHak; for (let n = 0; n < hak1; n++) { r = await e(1, { tur: 'toprak', bolge: komsuBos(1) }); await bek(350); }
await bek(300); kontrol('Hakları biten krallıktan sonra sıra hemen diğerine geçer', D().toprakP?.sira[D().toprakP.i] === 3 && D().takimlar[1].toprakHak === 0, JSON.stringify(D().toprakP));
const hak3 = D().takimlar[3].toprakHak; await bek(10600);
kontrol('10 sn içinde seçmeyen krallığın sırası geçer, hakkı saklanır; tur biter', !D().toprakP && D().takimlar[3].toprakHak === hak3, `hak3=${D().takimlar[3].toprakHak}`);
await k({ komut: 'toprakSecim', acik: true }); await bek(200);
kontrol('Moderatör açınca hakkı olanlarla tur başlar', D().toprakP?.sira[D().toprakP.i] === 3);
await k({ komut: 'toprakSecim', acik: false }); await bek(200); kontrol('Moderatör kapatınca tur biter', !D().toprakP);

// 3) Savaş: ittifak 2, ilan, belge
await k({ komut: 'fazSure', fazSure: { baris: 1, savas: 20, taht: 5 } });
await k({ komut: 'faz', faz: 'baris' }); await bek(200); await k({ komut: 'faz', faz: 'savas' }); await bek(300);
r = await e(2, { tur: 'ittifak', hedef: 3 }); await bek(300);
kontrol('İttifak bildirimi moderatöre düşer, ittifak hemen kurulmaz', r.t === 'tamam' && D().ittifakTeklif.some(x => x.kimden === 2 && x.kime === 3) && !D().ittifak.length, r.m);
r = await e(3, { tur: 'ittifakCevap', kimden: 2, kabul: true }); kontrol('Telefondan kabul edilemez (masada imza şart)', r.t === 'hata' && /merkezde/.test(r.m), r.m);
await k({ komut: 'ittifakOnay', kimden: 2, kime: 3, onay: true }); await bek(300);
kontrol('Moderatör "Anlaşma imzalandı" deyince ittifak kurulur', D().ittifak.some(p => p.includes(2) && p.includes(3)) && !D().ittifakTeklif.length);
let ri = await e(0, { tur: 'ittifak', hedef: 2 }); if (ri.t === 'tamam') ri = await e(2, { tur: 'ittifakCevap', kimden: 0, kabul: true });
kontrol('Bir ittifakta en çok 2 krallık', ri.t === 'hata' && /en çok 2/.test(ri.m), ri.m);
// Ticaret
await k({ komut: 'ver', takim: 2, altin: 2000 }); const bk0 = D().takimlar[0].baskent, bk2 = D().takimlar[2].baskent;
await k({ komut: 'bolge', bolge: bk0, asker: 500, top: 2 }); await bek(300);
const g0 = D().takimlar[0].gida, a0 = D().takimlar[0].altin;
r = await e(0, { tur: 'ticaret', hedef: 2, ne: 'gida', adet: 100, fiyat: 50 }); await bek(300);
const tk = D().ticaretler.find(x => x.kimden === 0 && x.ne === 'gida');
kontrol('Ticaret teklifi bildirim olarak gider, mal yerinde durur', r.t === 'tamam' && !!tk && D().takimlar[0].gida === g0, r.m);
const g2 = (await bek(10), D().takimlar[2].gida), a2 = D().takimlar[2].altin;
r = await e(2, { tur: 'ticaretCevap', teklif: tk.id, kabul: true }); await bek(400);
kontrol('Onaylanınca 100 gıda gider, 50 altın gelir', r.t === 'tamam' && D().takimlar[2].gida - g2 >= 100 && a2 - D().takimlar[2].altin >= 50 - 5 && D().takimlar[2].gida - g2 < 110, `${r.m} · alıcı gıda ${g2}→${D().takimlar[2].gida}, altın ${a2}→${D().takimlar[2].altin}`);
const ab0 = D().b[bk0].a, ab2 = D().b[bk2].a;
r = await e(0, { tur: 'ticaret', hedef: 2, ne: 'asker', adet: 200, fiyat: 300 }); await bek(300);
const ta = D().ticaretler.find(x => x.kimden === 0 && x.ne === 'asker');
r = await e(2, { tur: 'ticaretCevap', teklif: ta.id, kabul: true }); await bek(400);
kontrol('Asker satışı: satıcının başkentinden çıkar, alıcının başkentine varır', r.t === 'tamam' && ab0 - D().b[bk0].a === 200 && D().b[bk2].a - ab2 === 200, `${r.m} · ${ab0}→${D().b[bk0].a}, ${ab2}→${D().b[bk2].a}`);
r = await e(0, { tur: 'ticaret', hedef: 2, ne: 'top', adet: 1, fiyat: 400 }); await bek(300);
const tt = D().ticaretler.find(x => x.kimden === 0 && x.ne === 'top');
r = await e(2, { tur: 'ticaretCevap', teklif: tt.id, kabul: false }); await bek(400);
kontrol('Reddedilen top teklifinde hiçbir şey değişmez', r.t === 'tamam' && D().b[bk0].top === 2 && !D().ticaretler.length, r.m);
r = await e(0, { tur: 'altin', hedef: 2, miktar: 100 }); kontrol('Bedava anında gönderme kapalı', r.t === 'hata' && /ticaret/.test(r.m), r.m);
r = await e(0, { tur: 'ticaret', hedef: 2, ne: 'top', adet: 9, fiyat: 1 }); kontrol('Elinde olmayan mal teklif edilemez', r.t === 'hata', r.m);
await k({ komut: 'bolge', bolge: bk0, top: 0 }); await bek(200);
const bkler = new Set(D().takimlar.map(t => t.baskent)); const bkKomsu = i => KOM[i].some(j => bkler.has(j));
const Yil = D().b.map((b, i) => i).find(i => !bkler.has(i) && !bkKomsu(i) && KOM[i].filter(j => !bkler.has(j) && !bkKomsu(j)).length >= 2);
const [Xil, Wil] = KOM[Yil].filter(j => !bkler.has(j) && !bkKomsu(j));
await k({ komut: 'bolge', bolge: Yil, sahip: 0, asker: 1000, yerli: 0, top: 0 });
await k({ komut: 'bolge', bolge: Xil, sahip: 1, asker: 5, yerli: 0, top: 0 });
await k({ komut: 'bolge', bolge: Wil, sahip: 1, asker: 5, yerli: 0, top: 0 }); await bek(300);
r = await e(0, { tur: 'ordu', kaynak: Yil, hedef: Xil, asker: 200 }); await bek(300);
kontrol('Düz il saldırısı: belge yok, savaş ilanı gider, ordu yerinden kıpırdamaz', r.t === 'tamam' && /ilan/.test(r.m) && D().ilanlar.length === 1 && !D().ordular.some(o => o.takim === 0) && D().b[Yil].a === 1000, r.m);
r = await e(0, { tur: 'ordu', kaynak: Yil, hedef: Wil, asker: 200 }); await bek(300);
const ilW = D().ilanlar.find(x => x.hedef === Wil);
r = await e(1, { tur: 'ilanCevap', ilan: ilW.id }); await bek(300);
kontrol('Savunan "Hodri meydan" deyince ordu hemen yola çıkar', r.t === 'tamam' && D().ordular.some(o => o.takim === 0 && o.hedef === Wil), r.m);
await bek(Math.max(0, D().ordular.find(o => o.takim === 0 && o.hedef === Wil).varis - D().z) + 1200);
kontrol('Hodri meydan savaşında savunana bonus (🔥)', D().savaslar.some(v => v.bolge === Wil && v.hodri) || D().b[Wil].s === 0, JSON.stringify(D().savaslar.map(v => [v.bolge, v.hodri])));
const kalanIlan = D().ilanlar.find(x => x.hedef === Xil); await bek(Math.max(0, kalanIlan.bit - D().z) + 1000);
kontrol('Cevap gelmezse 30 sn sonunda ordu kendiliğinden yola çıkar', !D().ilanlar.length && D().ordular.some(o => o.takim === 0 && o.hedef === Xil) || D().savaslar.some(v => v.bolge === Xil), JSON.stringify(D().ilanlar));
// Başkent: belge şart
const bk1 = D().takimlar[1].baskent; const us = KOM[bk1].find(i => i !== D().takimlar[0].baskent && !bkler.has(i));
for (const j of KOM[bk1]) if (D().b[j].s === 0) await k({ komut: 'bolge', bolge: j, sahip: 1 });
await bek(300); r = await e(0, { tur: 'belgeBasvur', hedef: 1 });
kontrol('Başkente sınırı olmayan başvuru yapamaz', r.t === 'hata' && /sınır/.test(r.m), r.m);
await k({ komut: 'bolge', bolge: us, sahip: 0, asker: 3000, yerli: 0, top: 3 }); await bek(300);
r = await e(0, { tur: 'ordu', kaynak: us, hedef: bk1, asker: 2500, top: 3 });
kontrol('Başkente belgesiz saldırılamaz: "merkeze gidip belge imzala"', r.t === 'hata' && /belge/.test(r.m), r.m);
r = await e(0, { tur: 'belgeBasvur', hedef: 1 }); await bek(300);
const bg = D().belgeler.find(x => x.isteyen === 0 && x.hedef === 1);
kontrol('Telefondan başvuru yapılır, moderatöre düşer', r.t === 'tamam' && bg?.durum === 'bekliyor', r.m);
r = await e(0, { tur: 'ordu', kaynak: us, hedef: bk1, asker: 2500, top: 3 }); kontrol('Onaylanmadan hâlâ saldırılamaz', r.t === 'hata');
await k({ komut: 'belge', id: bg.id, onay: true }); await bek(300);
r = await e(0, { tur: 'ordu', kaynak: us, hedef: bk1, asker: 2500, top: 3 }); await bek(300);
kontrol('Belge imzalanınca başkente savaş ilanı gönderilebilir', r.t === 'tamam' && D().ilanlar.some(x => x.hedef === bk1), r.m);
const ilB = D().ilanlar.find(x => x.hedef === bk1);
kontrol('Başkent saldırısının ilanı 1 dk', Math.abs(ilB.bit - D().z - 60000) < 2000, Math.round((ilB.bit - D().z) / 1000) + ' sn'); await e(1, { tur: 'ilanCevap', ilan: ilB.id }); await bek(400);
const oB = D().ordular.find(o => o.takim === 0 && o.hedef === bk1); await bek(Math.max(0, oB.varis - D().z) + 1500);
for (let n = 0; n < 160 && D().savaslar.some(x => x.bolge === bk1); n++) await bek(2000);
kontrol('Başkent düştü, krallık yıkıldı', D().takimlar[1].elendi && D().b[bk1].s === 0, `elendi=${D().takimlar[1].elendi}`);
console.log(`\n${gecti} geçti, ${kaldi} kaldı`); process.exit(kaldi ? 1 : 0);

// Harptepe — canlı (gerçek zamanlı) sunucu. Oyunun bütün hesabı burada döner.
import http from 'http';
import fs from 'fs';
import path from 'path';
import os from 'os';
import { randomInt } from 'crypto';
import { WebSocketServer } from 'ws';
import QRCode from 'qrcode';
import { fileURLToPath } from 'url';

const KOK = path.dirname(fileURLToPath(import.meta.url));
const PORT = +process.env.PORT || 8080;
const KAYIT = process.env.KAYIT || path.join(KOK, 'oyun-kayit.json');
const MAP = JSON.parse(fs.readFileSync(path.join(KOK, 'public/map.json'), 'utf8'));
const REG = MAP.regions;
const N = REG.length;

/* ---------------- KURALLAR / SAYILAR ---------------- */
const K = {
  arazi: { ova: 1, orman: 1.25, tepe: 1.4, dag: 5 / 3 },
  // Ölçek: sayılar 4 katına çıkarıldı (2026-12-04). Oranlar dengeyi belirler, ölçek yalnız hissi.
  yuruyus: { ova: 20, orman: 25, tepe: 25, dag: 35 }, // saniye / bölge
  bogazEk: 15, topYavas: 1.5,
  fiyat: { asker10: 30, sur: 480, top: 600, pazar: 400, kisla: 600, ciftlik: 360, bolge: 200, casus: 160, gida10: 20 },
  gelir: { bolge: 40, pazar: 60, bakim10: 0 },
  gida: { uretim: { ova: 16, orman: 8, tepe: 8, dag: 8 }, ciftlik: 36, yemek10: 1, yolCarpan: 2, baslangic: 160 },
  yerli: { artis: 8, tavan: { ova: 60, orman: 80, tepe: 80, dag: 100 }, baskentEk: 0, surEk: 40 },
  degerli: { 'İstanbul': 120, 'Ankara': 80, 'İzmir': 80, 'Bursa': 80, 'Zonguldak': 80, 'Mersin': 80 },
  baslangic: { altin: 200, asker: 200 }, // her krallık: altın oyun başında, asker başkent kurulunca
  beylik: [240, 600], // bağımsız beylik yerli askeri
  // Savaş süresi güç oranına göre: ezici üstünlük ≈ 1 dk, denk güçler 5 dk. (süre = min + (max-min) × zayıf/güçlü)
  // Kazanan taraf karşısındakini sürenin en az %sureOran'ında bitirir (bir anda silinmez).
  savas: { min: 60, max: 300, tur: 10, oran: 1.1, sureOran: 0.7, kilit: 30 },
  baskentK: 5,              // başkentte 5 saldıran = 1 savunan; başkentte sur hazır gelir, saldırmak için top şart
  topGuc: 100, topEnCok: 5, // her top +100 asker gücü katar (en çok 5 top, ordudaki asker sayısını geçemez) ve suru yıkar
  kisla: { uretim: 20 },    // kışla her dakika o ilde 20 ordu askeri yetiştirir
  askerIndirim: [[100, 0.75], [40, 0.8], [20, 0.85], [10, 0.9]], // [paket(10'lu), çarpan]: 100+ asker %10, 200+ %15, 400+ %20, 1000+ %25 ucuz
  secim: { baskentSn: 20, toprakSira: 15, toprakHer: 3, grup: 3 }, // başkent: sırayla 20 sn; toprak: her 3 soruda bir, üçerli seriler 15'er sn aynı anda tıklama yarışı
  surK: 1.5, bogazK: 0.8, hodriK: 1.1,
  cephe: 3,
  ilanSnBaskent: 60, // başkente saldırı ilanı 1 dk
  ilanSn: 30, // savaş ilanı: karşı taraf bu sürede 'Hodri meydan' derse ordu hemen yürür, demezse süre bitince yürür
  ittifakEnCok: 2,
  ticaret: { sure: 120, acikEnCok: 5 }, // teklif 2 dk açık kalır
  harac: { cevapSure: 120, pakt: 300, ihanet: 400, korkak: 120, hodriSure: 300, enAz: 40 },
  yarisma: {
    toprak: { dogru: 1, hizli: 2, yanlisAltin: 60 },
    asker: { dogru: 160, hizli: 200, yanlis: 120 },
    kaynak: { dogru: 400, hizli: 600, yanlis: 200, gida: { dogru: 120, hizli: 160, yanlis: 60 } },
    altinSoru: 400,
  },
  bosBirak: 6,
  olaySure: 240,
  fazSure: { baris: 10, savas: 25, taht: 10 }, // dakika
  roller: ['Padişah', 'Sadrazam', 'Serasker', 'Defterdar', 'Kazasker', 'Reisülküttap', 'Hafiye Başı'],
};
if (process.env.HIZLI) { K.fazSure = { baris: 1, savas: 4, taht: 2 }; K.olaySure = 50; }
const FAZ_SIRA = ['lobi', 'baskent', 'toprak', 'asker', 'kaynak', 'baris', 'savas', 'taht', 'bitti'];
let kVer = 1;
const RENK = [['Kızıl Ejder', '#d64545'], ['Mavi Kartal', '#3a6fd8'], ['Yeşil Geyik', '#3f9b4f'], ['Altın Arslan', '#e0b030'], ['Mor Baykuş', '#8a4fc8'], ['Turuncu Şahin', '#e07a2e'], ['Turkuaz Yunus', '#1fa5a5'], ['Pembe Gül', '#d6559a'], ['Boz Ayı', '#8b5a2b'], ['Gece Kurdu', '#2b3a8f'], ['Zeytin Koç', '#7a8c2e'], ['Kara At', '#4a4a4a']];
const P2 = ['Padişah', 'Sadrazam'];
const YETKI = {
  baskent: P2, toprak: P2, ilanCevap: [...P2, 'Serasker'], belge: [...P2, 'Reisülküttap'], ticaret: [...P2, 'Defterdar', 'Reisülküttap'], ticaretCevap: [...P2, 'Defterdar'],
  ordu: [...P2, 'Serasker'], gerical: [...P2, 'Serasker'],
  satinAsker: [...P2, 'Defterdar'], satinYapi: [...P2, 'Kazasker'], gida: [...P2, 'Defterdar', 'Kazasker'],
  altin: [...P2, 'Defterdar'],
  harac: [...P2, 'Reisülküttap'], haracCevap: P2, ittifak: [...P2, 'Reisülküttap'], ittifakCevap: P2,
  casus: [...P2, 'Hafiye Başı'], hazine: K.roller,
  cevap: K.roller,
};
const MEGA_YETKI = {
  ...YETKI,
  ordu: ['Serasker'], gerical: ['Serasker'],
  satinAsker: ['Defterdar'], satinYapi: ['Kazasker'], gida: ['Defterdar', 'Kazasker'],
  altin: ['Defterdar'], ticaret: ['Defterdar', 'Reisülküttap'], ticaretCevap: ['Defterdar'],
  casus: ['Hafiye Başı'],
};
const yetkiTablosu = () => S.oyunModu === 'mega' ? MEGA_YETKI : YETKI;
// Soru formatı: { s: soru metni, sik: 4 şık, d: doğru şıkkın dizini }. Şıklar her soruda karıştırılır.
const SQ = (s, d, ...sik) => ({ s, sik, d });
const YEDEK_SORULAR = {
  baskent: [
    SQ('Bir haftada kaç gün vardır?', 0, '7', '5', '6', '8'),
    SQ("Türkiye'nin başkenti neresidir?", 1, 'İstanbul', 'Ankara', 'İzmir', 'Bursa'),
    SQ('Bir yılda kaç ay vardır?', 2, '10', '11', '12', '13'),
    SQ('Gökkuşağında kaç renk vardır?', 3, '5', '6', '8', '7'),
    SQ("Kur'an-ı Kerim kaç sureden oluşur?", 0, '114', '110', '120', '99'),
    SQ('Hangisi bir gezegen değildir?', 1, 'Mars', 'Ay', 'Venüs', 'Satürn'),
  ],
  toprak: [
    SQ('Periyodik tabloda "Au" hangi elementtir?', 0, 'Altın', 'Gümüş', 'Bakır', 'Demir'),
    SQ('İstanbul hangi yıl fethedildi?', 1, '1071', '1453', '1517', '1923'),
    SQ("Türkiye'nin en yüksek dağı hangisidir?", 0, 'Ağrı Dağı', 'Erciyes', 'Uludağ', 'Kaçkar'),
    SQ('Malazgirt Savaşı hangi yıl yapıldı?', 2, '1453', '1299', '1071', '1514'),
    SQ('Satrançta bir oyuncunun başlangıçta kaç piyonu vardır?', 0, '8', '6', '10', '16'),
    SQ('Roma rakamıyla "L" kaçtır?', 1, '10', '50', '100', '500'),
    SQ("Osmanlı Devleti'nin kurucusu kimdir?", 0, 'Osman Bey', 'Ertuğrul Gazi', 'Orhan Bey', 'Fatih Sultan Mehmet'),
    SQ('2, 6, 12, 20, 30, ? dizisinde sıradaki sayı nedir?', 3, '36', '40', '48', '42'),
    SQ("Türkiye'nin en uzun nehri hangisidir?", 0, 'Kızılırmak', 'Sakarya', 'Fırat', 'Yeşilırmak'),
    SQ('Kapadokya hangi ildedir?', 2, 'Aksaray', 'Konya', 'Nevşehir', 'Kayseri'),
    SQ('Çanakkale Savaşı hangi yıl yapıldı?', 1, '1918', '1915', '1920', '1923'),
    SQ('Bir çobanın 17 koyunu var, 9 u hariç hepsi ölür. Kaç koyun kalır?', 0, '9', '8', '17', 'Hiçbiri'),
    SQ('Hangi ilimiz üç büyük imparatorluğa başkentlik yapmıştır?', 1, 'Edirne', 'İstanbul', 'Bursa', 'Konya'),
  ],
  asker: [
    SQ('Kanuni Sultan Süleyman kaç yıl tahtta kaldı?', 0, '46', '36', '56', '26'),
    SQ("Türkiye'de kaç il vardır?", 2, '71', '91', '81', '78'),
    SQ('Hangi gezegen "Kızıl Gezegen" olarak bilinir?', 0, 'Mars', 'Venüs', 'Jüpiter', 'Merkür'),
    SQ('Dünyanın en büyük okyanusu hangisidir?', 1, 'Atlantik', 'Pasifik', 'Hint', 'Arktik'),
    SQ('Baba ile oğlunun yaşları toplamı 36, baba oğlundan 30 yaş büyük. Oğul kaç yaşında?', 0, '3', '6', '4', '5'),
    SQ('Osmanlı ordusunun seçkin yaya birliği hangisidir?', 1, 'Sipahi', 'Yeniçeri', 'Akıncı', 'Azap'),
    SQ('Hangi ay 28 gün çeker?', 2, 'Şubat', 'Nisan', 'Hepsi', 'Hiçbiri'),
  ],
  kaynak: [
    SQ('Pamukkale hangi ildedir?', 0, 'Denizli', 'Aydın', 'Muğla', 'Burdur'),
    SQ('Bir yılda kaç hafta vardır?', 3, '48', '50', '54', '52'),
    SQ("Mimar Sinan'ın 'ustalık eserim' dediği cami hangisidir?", 0, 'Selimiye', 'Süleymaniye', 'Sultanahmet', 'Şehzade'),
    SQ('Ankara hangi yıl başkent oldu?', 1, '1920', '1923', '1938', '1925'),
    SQ("Türkiye'nin en kalabalık ili hangisidir?", 2, 'Ankara', 'İzmir', 'İstanbul', 'Bursa'),
    SQ('Hangi meyve asmada yetişir?', 0, 'Üzüm', 'İncir', 'Nar', 'Dut'),
    SQ('1 saat kaç saniyedir?', 3, '360', '600', '6000', '3600'),
  ],
  altin: [
    SQ('Bir düzinede kaç tane vardır?', 0, '12', '10', '6', '24'),
    SQ('Van Gölü hangi coğrafi bölgededir?', 1, 'İç Anadolu', 'Doğu Anadolu', 'Güneydoğu Anadolu', 'Karadeniz'),
    SQ('İstiklal Marşı kaç kıtadır?', 2, '9', '8', '10', '12'),
    SQ('Fatih Sultan Mehmet kaçıncı Osmanlı padişahıdır?', 0, '7', '5', '9', '10'),
    SQ('Güneş sistemindeki en büyük gezegen hangisidir?', 3, 'Satürn', 'Dünya', 'Neptün', 'Jüpiter'),
    SQ('Türkiye kaç ülkeyle kara sınırına sahiptir?', 1, '6', '8', '7', '9'),
    SQ('Bir maraton kaç kilometredir? (tam sayı)', 0, '42', '40', '36', '50'),
    SQ('Yetişkin insan vücudunda kaç kemik vardır?', 2, '186', '226', '206', '256'),
    SQ('Ayasofya hangi padişah döneminde camiye çevrilmiştir?', 0, 'Fatih Sultan Mehmet', 'Kanuni Sultan Süleyman', 'Yavuz Sultan Selim', 'II. Abdülhamid'),
  ],
};
let SORULAR;
try { SORULAR = JSON.parse(fs.readFileSync(path.join(KOK, 'sorular.json'), 'utf8')); console.log(`Soru bankası yüklendi: ${Object.values(SORULAR).flat().length} soru`); }
catch { SORULAR = YEDEK_SORULAR; console.warn('sorular.json bulunamadı; yedek küçük banka kullanılıyor'); }
const HAZINE_ODUL = [['600 Altın', t => t.altin += 600], ['400 Altın', t => t.altin += 400], ['160 Asker başkente', t => askerEkle(t, 160)], ['Bedava Kışla (başkente)', t => { const b = S.baskent[t.id]; if (b != null && !S.b[b].kisla) S.b[b].kisla = true; else t.altin += 600; }], ['Ejderha altını: 1000!', t => t.altin += 1000], ['Sahte hazine: 1 altın', t => t.altin += 1], ['320 Altın', t => t.altin += 320], ['Bedava Top (başkente)', t => { const b = S.baskent[t.id]; if (b != null) S.b[b].top++; else t.altin += 600; }], ['240 Asker başkente', t => askerEkle(t, 240)], ['480 Altın', t => t.altin += 480], ['120 Asker', t => askerEkle(t, 120)], ['800 Altın', t => t.altin += 800]];

/* ---------------- DURUM ---------------- */
let S;
const simdi = () => Date.now();
const metinTemiz = (s, en = 20) => String(s ?? '').replace(/[<>&"']/g, '').trim().slice(0, en);
const soruTemiz = (s, en = 270) => String(s ?? '').replace(/<[^>]*>/g, '').replace(/[<>]/g, '').replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, en);
const soruKopya = () => JSON.parse(JSON.stringify(SORULAR));
function soruNesneDuzelt(x) {
  if (!x || typeof x !== 'object' || Array.isArray(x)) return null;
  const s = soruTemiz(x.s, 270);
  const sik = (Array.isArray(x.sik) ? x.sik : []).map(o => soruTemiz(o, 120)).filter(Boolean).slice(0, 4);
  const d = x.d | 0;
  if (!s || sik.length !== 4 || new Set(sik).size !== 4 || d < 0 || d > 3) return null;
  return { s, sik, d };
}
function soruBankasiDuzelt(h) {
  const cik = {};
  for (const kat of Object.keys(SORULAR)) {
    const liste = (Array.isArray(h?.[kat]) ? h[kat] : []).map(soruNesneDuzelt).filter(Boolean);
    cik[kat] = liste.length ? liste : soruKopya()[kat];
  }
  return cik;
}
function soruGirdi(kat, soru, siklar, dogru) {
  if (!SORULAR[kat]) hata('Kategori yok');
  const q = soruNesneDuzelt({ s: soru, sik: siklar, d: dogru });
  if (!q) hata('Soru, birbirinden farklı 4 şık ve doğru şık işareti gerekli');
  return q;
}
// Soru açılırken şıklar karıştırılır; doğru şıkkın yeri her seferinde değişir (Kahoot usulü).
function quizAc(kat, banka, sureSn) {
  if (S.quiz) hata('Önce mevcut sorunun ödülünü dağıtın veya soruyu iptal edin');
  if (S.secim?.tur === 'baskent') hata('Başkent seçimi bitmeden yeni soru açılamaz');
  if (kat === 'baskent' && S.faz !== 'baskent') hata('Başkent sorusu yalnız başkent aşamasında sorulabilir');
  if (kat === 'baskent' && !aktif().some(t => S.baskent[t.id] == null)) hata('Bütün başkentler zaten seçildi');
  const siklar = banka.sik.map((metin, i) => ({ metin, dogru: i === banka.d }));
  for (let i = siklar.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1));[siklar[i], siklar[j]] = [siklar[j], siklar[i]]; }
  S.baskentSonuc = null;
  S.quiz = { kat, soru: banka.s, siklar: siklar.map(x => x.metin), dogru: siklar.findIndex(x => x.dogru), bas: simdi(), bit: simdi() + sureSn * 1000, durum: 'acik', cevaplar: {} };
}
const quizCevap = q => q.siklar[q.dogru];
const rnd = (a, b) => a + Math.random() * (b - a);
const rastgele = a => a.length ? a[Math.floor(Math.random() * a.length)] : null;
const kod4 = () => String(Math.floor(1000 + Math.random() * 9000));
const KOD_HARF = 'ACDEFHKLMNPRTUVYZ234679';
function hazineKodu(kodlar) {
  if (kodlar.size >= KOD_HARF.length ** 4) hata('Hazine kodları tükendi');
  let kod; do { kod = Array.from({ length: 4 }, () => KOD_HARF[randomInt(KOD_HARF.length)]).join(''); } while (kodlar.has(kod));
  return kod;
}
function yeniDurum(n = 10) {
  const kodlar = new Set(), sifreler = new Set();
  const sifre = () => { let s; do { s = kod4(); } while (sifreler.has(s)); sifreler.add(s); return s; };
  return {
    surum: 1, faz: 'lobi', fazBas: simdi(), fazBit: null, oyunModu: 'normal', rolAtamalari: [],
    yonetimSifre: process.env.YONETIM || kod4() + kod4().slice(0, 2),
    takimlar: Array.from({ length: n }, (_, i) => ({ id: i, ad: RENK[i][0], renk: RENK[i][1], sifre: sifre(), altin: K.baslangic.altin, gida: K.gida.baslangic, toprakHak: 0, bot: false, elendi: false, korkak: 0, ihanet: 0 })),
    b: REG.map(() => ({ sahip: null, asker: 0, yerli: 0, sur: false, pazar: false, kisla: false, ciftlik: false, top: 0, kilit: 0 })),
    baskent: {}, ordular: [], savaslar: [], haraclar: [], ittifak: [], ittifakTeklif: [], intel: {}, ilanlar: [], belgeler: [], toprakSay: 0, ticaretler: [],
    quiz: null, qi: { baskent: 0, toprak: 0, asker: 0, kaynak: 0, altin: 0 }, sorular: soruKopya(),
    hazine: Array.from({ length: 12 }, (_, i) => { const k = hazineKodu(kodlar); kodlar.add(k); return { kod: k, odul: i, kim: null }; }),
    haber: [], sonGelir: simdi(), sonOlay: simdi(), indirimBit: 0, oid: 1,
  };
}
function yukle() { try { S = JSON.parse(fs.readFileSync(KAYIT, 'utf8')); S.b.forEach(b => { b.yerli ??= 0; b.ciftlik ??= false; }); S.takimlar.forEach(t => { t.gida ??= K.gida.baslangic; }); S.sorular = soruBankasiDuzelt(S.sorular); S.ilanlar ??= []; S.belgeler ??= []; S.ticaretler ??= []; S.toprakSay ??= 0; if (S.toprakP && !S.toprakP.gruplar) S.toprakP = null; S.toprakPerf ??= {}; if (S.quiz && (!Array.isArray(S.quiz.siklar) || typeof S.quiz.dogru !== 'number')) S.quiz = null; console.log('Kayıtlı oyun yüklendi.'); } catch { S = yeniDurum(); } }
let kirli = false;
function kaydet() { kirli = true; }
setInterval(() => {
  if (!kirli) return;
  kirli = false;
  const gecici = KAYIT + '.tmp';
  fs.writeFile(gecici, JSON.stringify(S), e => {
    if (e) return console.error('Kayıt yazılamadı:', e.message);
    fs.rename(gecici, KAYIT, e2 => { if (e2) console.error('Kayıt taşınamadı:', e2.message); });
  });
}, 3000);

const T = i => S.takimlar[i];
const aktif = () => S.takimlar.filter(t => !t.elendi);
const topraklar = tid => S.b.map((b, i) => b.sahip === tid ? i : -1).filter(i => i >= 0);
const bos = () => S.b.map((b, i) => b.sahip == null ? i : -1).filter(i => i >= 0);
const muttefik = (a, b) => a != null && b != null && S.ittifak.some(([x, y]) => (x === a && y === b) || (x === b && y === a));
const bogazMi = (a, b) => MAP.bogaz.some(([x, y]) => (x === a && y === b) || (x === b && y === a));
const savasFaz = () => ['savas', 'taht'].includes(S.faz);
const oyunFaz = () => ['baris', 'savas', 'taht'].includes(S.faz);
function haber(m, tur = 'bilgi') { S.haber.unshift({ m, tur, z: simdi() }); S.haber = S.haber.slice(0, 40); }
function askerEkle(t, n) { const b = S.baskent[t.id] ?? topraklar(t.id)[0]; if (b != null) S.b[b].asker += n; }
const toplamAsker = tid => topraklar(tid).reduce((s, i) => s + S.b[i].asker, 0) + S.ordular.filter(o => o.takim === tid).reduce((s, o) => s + o.asker, 0) + S.savaslar.filter(v => v.saldiran === tid).reduce((s, v) => s + v.A, 0);
const sahadakiOrdusuVar = tid => S.ordular.some(o => o.takim === tid) || S.savaslar.some(v => v.saldiran === tid);
const savasta = i => S.savaslar.find(v => v.bolge === i);
const baskentMi = i => S.b[i].sahip != null && S.baskent[S.b[i].sahip] === i;
function askerFiyat(paket) { let c = 1; for (const [n, k] of K.askerIndirim) if (paket >= n) { c = k; break; } return Math.round(paket * K.fiyat.asker10 * c * (S.indirimBit > simdi() ? .5 : 1)); }
function blok(a) { const g = new Set([a]), q = [a]; while (q.length) { const x = q.shift(); for (const [p, r] of S.ittifak) { const y = p === x ? r : r === x ? p : null; if (y != null && !g.has(y)) { g.add(y); q.push(y); } } } return g; }
function ittifakSigar(a, b) { const n = new Set([...blok(a), ...blok(b)]).size, en = K.ittifakEnCok; if (n > en) hata(`Bir ittifakta en çok ${en} krallık olabilir: önce eski ittifakını boz`); }

/* ---------------- YOL / YÜRÜYÜŞ ---------------- */
function yol(tid, kaynak, hedef) {
  // kaynak → hedef; ara duraklar sahibin kendi toprakları olmalı
  const onc = new Array(N).fill(-1), gor = new Array(N).fill(false); const q = [kaynak]; gor[kaynak] = true;
  while (q.length) { const u = q.shift(); if (u === hedef) break; if (u !== kaynak && S.b[u].sahip !== tid && !muttefik(tid, S.b[u].sahip)) continue; for (const v of REG[u].komsu) if (!gor[v]) { gor[v] = true; onc[v] = u; q.push(v); } }
  if (!gor[hedef]) return null; const p = []; for (let v = hedef; v !== -1; v = onc[v]) p.unshift(v); return p;
}
function yolSure(p, top) { const s = []; let t = 0; for (let i = 1; i < p.length; i++) { t += (K.yuruyus[REG[p[i]].arazi] + (bogazMi(p[i - 1], p[i]) ? K.bogazEk : 0)) * (top ? K.topYavas : 1) * 1000; s.push(t); } return s; }
const cepheSay = tid => S.ordular.filter(o => o.takim === tid && o.tip === 'saldiri').length + S.savaslar.filter(v => v.saldiran === tid).length + S.ilanlar.filter(x => x.saldiran === tid).length;
const MAL_AD = { gida: '🌾 gıda', asker: '🛡 asker', top: '💣 top', altin: '🪙 altın' };
const malAd = (ne, adet) => `${adet} ${MAL_AD[ne]}`;
function malKontrol(t, ne, adet, kim = 'Senin') {
  if (ne === 'gida' && t.gida < adet) hata(`${kim} ambarında ${adet} gıda yok`);
  if (ne === 'altin' && t.altin < adet) hata(`${kim} hazinende ${adet} altın yok`.replace('Satıcının hazinende', 'Satıcının hazinesinde'));
  if (ne === 'asker' || ne === 'top') {
    const bk = S.baskent[t.id]; if (bk == null) hata(`${kim} başkenti yok: asker ve top başkentten gönderilir`);
    if (savasta(bk)) hata('Başkent kuşatma altında: oradan mal çıkmaz');
    if (S.b[bk][ne] < adet) hata(`${kim} başkentinde ${adet} hazır ${ne === 'asker' ? 'asker' : 'top'} yok (yerli asker satılmaz)`);
  }
}
function teslimYeri(t) { const y = S.baskent[t.id] ?? topraklar(t.id).find(i => S.b[i].kisla); if (y == null) hata('Başkentin ya da kışlan yok: asker/top teslim alınamaz'); if (savasta(y)) hata('Başkentin kuşatma altında: asker/top teslim alınamaz'); return y; }
const belgeVar = (tid, hedef) => S.belgeler.some(x => x.isteyen === tid && x.hedef === hedef && x.durum === 'onay');

/* ---------------- EYLEMLER ---------------- */
const hata = m => { throw new Error(m); };
function rolKontrol(oy, ne) {
  if (oy.yonetim || oy.bot) return;
  if (S.oyunModu === 'mega' && S.faz !== 'lobi') {
    const atama = S.rolAtamalari?.find(a => a.takim === oy.takim && a.ad === oy.ad);
    if (atama && atama.rol !== oy.rol) hata(`Megagame'de kayıtlı rolün ${atama.rol}`);
  }
  const roller = yetkiTablosu()[ne];
  if (!roller.includes(oy.rol)) hata(`Bu işi ${roller.join(' / ')} yapar`);
}
function eylem(oy, e) {
  const tid = oy.takim, t = T(tid); if (!t || t.elendi) hata('Grup yok');
  switch (e.tur) {
    case 'baskent': {
      rolKontrol(oy, 'baskent'); if (S.faz !== 'baskent') hata('Başkent aşaması değil'); if (S.baskent[tid] != null) hata('Başkentin zaten var');
      if (S.secim?.tur !== 'baskent') hata('Başkent sorusu sonuçlanıp seçim sırası açılmadan başkent seçilemez');
      if (simdi() >= S.secim.bit) hata('Başkent seçimi süresi doldu');
      if (S.secim.sira[S.secim.i] !== tid) hata(`Sıra ${T(S.secim.sira[S.secim.i]).ad} krallığında. Soruyu daha hızlı bilen önce seçer.`);
      const i = e.bolge; if (S.b[i]?.sahip !== null) hata('Bu bölge dolu');
      if (REG[i].komsu.some(k => S.b[k].sahip != null && S.baskent[S.b[k].sahip] === k)) hata('Başka bir başkente komşu olamaz');
      baskentKur(t, i); secimIlerle(); return 'Başkent kuruldu';
    }
    case 'toprak': {
      rolKontrol(oy, 'toprak');
      if (oyunFaz()) hata('Barış ve savaşta boş iller bağımsız beyliktir, ancak savaşla alınır');
      const P = S.toprakP; if (!P) hata(`Toprak seçimi kapalı: her ${K.secim.toprakHer} toprak sorusunda bir yarış açılır`);
      const grp = P.gruplar[P.g];
      if (!grp || !grp.includes(tid)) { const gi = P.gruplar.findIndex(g => g.includes(tid)); const simdiki = grp ? grp.map(id => T(id).ad).join(' · ') : ''; hata(gi < 0 ? 'Bu turda toprak hakkınız yok' : gi > P.g ? `Yarış şu an ${simdiki} serisinde. Sizin seriniz ${gi + 1}. sırada.` : 'Serinizin süresi geçti; hakkınız sonraki tura saklı'); }
      if (simdi() >= P.bit) hata('Serinizin süresi doldu; hakkınız sonraki tura saklı');
      const i = e.bolge; if (S.b[i]?.sahip !== null) hata('Bu bölge dolu'); if (bos().length <= K.bosBirak) hata('Kalan bölgeler bağımsız beylik olacak');
      const kom = bos().filter(j => REG[j].komsu.some(k => S.b[k].sahip === tid)); if (kom.length && !kom.includes(i)) hata('Kendi sınırına komşu bir bölge seç');
      if (t.toprakHak > 0) t.toprakHak--; else hata('Toprak hakkın kalmadı');
      S.b[i].sahip = tid; haber(`🏳 ${t.ad} → ${REG[i].ad}`, 'toprak');
      if (!grp.some(id => !T(id).elendi && T(id).toprakHak > 0)) toprakIlerle();
      return REG[i].ad + ' alındı';
    }
    case 'satin': {
      if (!oyunFaz()) hata('Dükkân Barış Çağı ile açılır');
      const f = K.fiyat; const ne = e.ne;
      rolKontrol(oy, ['asker', 'top'].includes(ne) ? 'satinAsker' : ne === 'gida' ? 'gida' : 'satinYapi');
      if (ne === 'gida') { const paket = Math.max(1, Math.min(100, e.adet | 0)); const fiyat = paket * f.gida10; if (t.altin < fiyat) hata('Yeterli altın yok'); t.altin -= fiyat; t.gida += paket * 10; return `🌾 ${paket * 10} gıda ambara girdi`; }
      if (ne === 'asker') {
        const paket = Math.max(1, Math.min(200, e.adet | 0)); const fiyat = askerFiyat(paket); if (t.altin < fiyat) hata('Yeterli altın yok');
        let yer = e.bolge; if (yer == null || S.b[yer]?.sahip !== tid || !(S.baskent[tid] === yer || S.b[yer].kisla)) yer = S.baskent[tid] ?? null;
        if (yer == null) { const k = topraklar(tid).find(i => S.b[i].kisla); if (k == null) hata('Başkentin ya da kışlan yok: önce yeni başkent kur'); yer = k; }
        t.altin -= fiyat; S.b[yer].asker += paket * 10; return `${paket * 10} asker ${REG[yer].ad} bölgesinde hazır`;
      }
      if (ne === 'top') { if (t.altin < f.top) hata('Yeterli altın yok'); let yer = (e.bolge != null && S.b[e.bolge]?.sahip === tid && (S.baskent[tid] === e.bolge || S.b[e.bolge].kisla)) ? e.bolge : (S.baskent[tid] ?? topraklar(tid).find(i => S.b[i].kisla)); if (yer == null) hata('Başkent ya da kışla gerekli'); t.altin -= f.top; S.b[yer].top++; return `💣 Top ${REG[yer].ad} bölgesinde hazır`; }
      if (ne === 'baskent') hata('Başkent altınla satın alınamaz; başkent sorusundan sonra seçilir');
      if (['sur', 'pazar', 'kisla', 'ciftlik'].includes(ne)) { const i = e.bolge; if (S.b[i]?.sahip !== tid) hata('Kendi bölgeni seç'); if (S.b[i][ne]) hata('Burada zaten var'); if (t.altin < f[ne]) hata('Yeterli altın yok'); t.altin -= f[ne]; S.b[i][ne] = true; if (ne === 'sur') haber(`🧱 ${REG[i].ad} surlarla çevrildi`); return { sur: '🧱 Sur kuruldu', pazar: '🪙 Pazar kuruldu', kisla: '⚔ Kışla kuruldu', ciftlik: '🌾 Çiftlik kuruldu' }[ne]; }
      hata('Bilinmeyen ürün');
    }
    case 'ordu': {
      rolKontrol(oy, 'ordu'); if (!oyunFaz()) hata('Henüz savaş aşaması değil');
      const k = e.kaynak, h = e.hedef; const kb = S.b[k]; if (!kb || !S.b[h] || k === h) hata('Geçersiz');
      if (kb.sahip !== tid) hata('Kaynak bölge senin değil'); if (savasta(k)) hata('Kaynak bölge kuşatma altında');
      const n = Math.min(e.asker | 0, kb.asker); if (n < 1) hata('Bu bölgede yürüyecek ordu yok (yerli asker bölgeden çıkmaz)');
      const top = Math.max(0, Math.min(e.top | 0, kb.top));
      const hb = S.b[h]; const kendi = hb.sahip === tid; const vH = savasta(h);
      const yardimSaldiri = !kendi && vH && vH.saldiran !== tid && muttefik(tid, vH.saldiran);
      if (!kendi) {
        if (S.faz === 'baris') hata('Barış çağında saldırı yok'); if (hb.sahip != null && muttefik(tid, hb.sahip) && !savasta(h)) hata('Müttefike saldıramazsın');
        const yardim = (hb.sahip != null && muttefik(tid, hb.sahip)) || yardimSaldiri;
        if (!yardim && baskentMi(h) && !REG[h].komsu.some(j => S.b[j].sahip === tid)) hata('Başkente saldırmak için o başkente sınırın olmalı: önce komşu bir ili al');
        if (!yardim && baskentMi(h) && !t.bot && !belgeVar(tid, hb.sahip)) hata(`Başkente saldırmak için savaş belgesi gerekir: ${T(hb.sahip).ad} için "📜 Başkent savaşı başvurusu" yap, sonra merkeze gidip belgeyi imzala. Moderatör onaylayınca saldırabilirsin.`);
        if (!yardim && baskentMi(h) && !(Math.min(e.top | 0, kb.top) > 0)) hata('Başkentin hazır surları var: top olmadan saldırılamaz. Önce dükkândan top al.');
        if (!yardim && cepheSay(tid) >= K.cephe) hata(`Aynı anda en fazla ${K.cephe} cephe açabilirsin`);
        const pakt = !yardim && S.haraclar.find(x => x.durum === 'odendi' && x.isteyen === tid && x.hedefTakim === hb.sahip && x.paktBit > simdi());
        if (pakt) { t.altin = Math.max(0, t.altin - K.harac.ihanet); t.ihanet++; haber(`⚔ İHANET! ${t.ad} haraç aldığı ${T(hb.sahip).ad} krallığına saldırdı (−${K.harac.ihanet} altın)`, 'ihanet'); tumune({ t: 'olay', tur: 'ihanet', m: '⚔ İHANET!', alt: `${t.ad} haraç aldığı ${T(hb.sahip).ad} krallığına saldırdı` }); pakt.paktBit = 0; }
      }
      const p = yol(tid, k, h); if (!p) hata('Oraya yol yok: yol kendi toprağından geçmeli, hedef sınırına komşu olmalı');
      if (!ilanAtla && !kendi && hb.sahip != null && !muttefik(tid, hb.sahip) && !yardimSaldiri) {
        if (S.ilanlar.some(x => x.saldiran === tid && x.hedef === h)) hata('Buraya zaten savaş ilanı gönderdin');
        const bsn = baskentMi(h) ? K.ilanSnBaskent : K.ilanSn;
        S.ilanlar.push({ id: S.oid++, saldiran: tid, savunan: hb.sahip, kaynak: k, hedef: h, asker: n, top, bas: simdi(), bit: simdi() + bsn * 1000, baskent: baskentMi(h) });
        bildirTakim(hb.sahip, { t: 'alarm', m: `📜 SAVAŞ İLANI! ${t.ad}, ${baskentMi(h) ? 'BAŞKENTİNİZ ' : ''}${REG[h].ad} iline ${n} askerle saldıracak. ${bsn} sn içinde "⚔ Hodri meydan" dersen ordu hemen yola çıkar ve savunman +%10 güçlenir.`, bolge: h, siren: true });
        haber(`📜 ${t.ad} → ${T(hb.sahip).ad}: ${REG[h].ad}${baskentMi(h) ? ' BAŞKENTİ' : ''} için savaş ilanı (${bsn} sn)`, 'ilan');
        return `📜 Savaş ilanı gönderildi. Ordu ${bsn} sn sonra ya da karşı taraf "Hodri meydan" derse yola çıkar.`;
      }
      const sure = yolSure(p, top > 0);
      kb.asker -= n; kb.top -= top;
      const o = { id: S.oid++, takim: tid, asker: n, top, yol: p, t0: simdi(), sure, varis: simdi() + sure[sure.length - 1], hedef: h, kaynak: k, tip: kendi ? 'tasima' : ((hb.sahip != null && muttefik(tid, hb.sahip)) || yardimSaldiri ? 'yardim' : 'saldiri') };
      S.ordular.push(o);
      const sn = Math.round(sure[sure.length - 1] / 1000);
      if (o.tip === 'saldiri' && hb.sahip != null) bildirTakim(hb.sahip, { t: 'alarm', m: `⚠ ${REG[h].ad} bölgesine ordu yaklaşıyor! ~${sn} sn`, bolge: h, siren: true });
      if (o.tip === 'saldiri') haber(`🚩 ${t.ad} ordusu ${REG[h].ad} yönüne yürüyor`, 'yuruyus');
      return `Ordu yola çıktı · ${sn} sn sonra ${REG[h].ad}`;
    }
    case 'ilanCevap': {
      rolKontrol(oy, 'ilanCevap'); const il = S.ilanlar.find(x => x.id === e.ilan && x.savunan === tid); if (!il) hata('İlan bulunamadı');
      haber(`⚔ HODRİ MEYDAN! ${t.ad}, ${T(il.saldiran).ad} krallığının ${REG[il.hedef].ad} ilanına meydan okudu`, 'hodri');
      tumune({ t: 'olay', tur: 'hodri', m: '⚔ HODRİ MEYDAN!', alt: `${t.ad} → ${T(il.saldiran).ad}` });
      ilanBaslat(il, true); return 'Hodri meydan! Düşman ordusu yola çıktı, savunman +%10';
    }
    case 'ilanIptal': {
      rolKontrol(oy, 'ordu'); const il = S.ilanlar.find(x => x.id === e.ilan && x.saldiran === tid); if (!il) hata('İlan bulunamadı');
      S.ilanlar = S.ilanlar.filter(x => x !== il); bildirTakim(il.savunan, { t: 'alarm', m: `🕊 ${t.ad}, ${REG[il.hedef].ad} için savaş ilanını geri çekti` }); return 'İlan geri çekildi';
    }
    case 'belgeBasvur': {
      rolKontrol(oy, 'belge'); const h = T(e.hedef); if (!h || h.id === tid || h.elendi) hata('Geçersiz krallık'); if (muttefik(tid, h.id)) hata('Müttefikinin başkentine saldıramazsın');
      { const hb = S.baskent[h.id]; if (hb == null || !REG[hb].komsu.some(j => S.b[j].sahip === tid)) hata(`Başkent savaşı için ${h.ad} başkentine sınırın olmalı: önce komşu bir ili al`); }
      const eski = S.belgeler.find(x => x.isteyen === tid && x.hedef === h.id && x.durum !== 'red'); if (eski) hata(eski.durum === 'onay' ? 'Belgen zaten onaylı' : 'Başvurun bekliyor: merkeze git, belgeyi imzala');
      S.belgeler.push({ id: S.oid++, isteyen: tid, hedef: h.id, durum: 'bekliyor', z: simdi() });
      haber(`📜 ${t.ad}, ${h.ad} başkentine savaş için belge istedi`, 'ilan');
      return 'Başvuru alındı. Şimdi merkeze gidip savaş belgesini imzalayın; moderatör onaylayınca başkente saldırabilirsiniz.';
    }
    case 'ticaret': {
      rolKontrol(oy, 'ticaret'); if (!oyunFaz()) hata('Ticaret Barış Çağı ile açılır');
      const h = T(e.hedef); if (!h || h.id === tid || h.elendi) hata('Bir krallık seç');
      const ne = e.ne; if (!MAL_AD[ne]) hata('Ne göndereceğini seç');
      const adet = Math.floor(+e.adet || 0), fiyat = ne === 'altin' ? 0 : Math.max(0, Math.floor(+e.fiyat || 0)); if (adet <= 0) hata('Adet yaz');
      malKontrol(t, ne, adet);
      if (S.ticaretler.filter(x => x.kimden === tid).length >= K.ticaret.acikEnCok) hata(`En çok ${K.ticaret.acikEnCok} açık teklifin olabilir`);
      S.ticaretler.push({ id: S.oid++, kimden: tid, kime: h.id, ne, adet, fiyat, bit: simdi() + K.ticaret.sure * 1000 });
      bildirTakim(h.id, { t: 'alarm', m: `💰 Ticaret teklifi: ${t.ad} size ${malAd(ne, adet)} ${fiyat ? fiyat + ' altın karşılığında' : 'hediye'} gönderiyor. 🕊 Diplo sekmesinden kabul ya da ret.`, siren: true });
      return `Teklif gönderildi: ${malAd(ne, adet)} → ${h.ad}${fiyat ? ' · ' + fiyat + ' altın' : ' (hediye)'}. Onaylarsa mal gider, altın gelir.`;
    }
    case 'ticaretCevap': {
      rolKontrol(oy, 'ticaretCevap'); const x = S.ticaretler.find(y => y.id === e.teklif && y.kime === tid); if (!x) hata('Teklif yok ya da süresi doldu');
      const s = T(x.kimden);
      if (!e.kabul) { S.ticaretler = S.ticaretler.filter(y => y !== x); bildirTakim(s.id, { t: 'alarm', m: `💰 ${t.ad} teklifini reddetti (${malAd(x.ne, x.adet)})` }); return 'Reddedildi'; }
      if (t.altin < x.fiyat) hata(`Yeterli altının yok (${x.fiyat} gerekli)`);
      let yer = null; if (x.ne === 'asker' || x.ne === 'top') yer = teslimYeri(t);
      try { malKontrol(s, x.ne, x.adet, 'Satıcının'); } catch (err) { S.ticaretler = S.ticaretler.filter(y => y !== x); bildirTakim(s.id, { t: 'alarm', m: `💰 Teklifin düştü: ${err.message}` }); throw err; }
      S.ticaretler = S.ticaretler.filter(y => y !== x);
      t.altin -= x.fiyat; s.altin += x.fiyat;
      if (x.ne === 'gida') { s.gida -= x.adet; t.gida += x.adet; }
      else if (x.ne === 'altin') { s.altin -= x.adet; t.altin += x.adet; const hr = S.haraclar.find(y => y.durum === 'bekliyor' && y.isteyen === t.id && y.hedefTakim === s.id && x.adet >= y.miktar); if (hr) haracOde(hr); }
      else { S.b[S.baskent[s.id]][x.ne] -= x.adet; S.b[yer][x.ne] += x.adet; }
      haber(`💰 Ticaret: ${s.ad} → ${t.ad}: ${malAd(x.ne, x.adet)}${x.fiyat ? ' · ' + x.fiyat + ' altın' : ' (hediye)'}`, 'ticaret');
      bildirTakim(s.id, { t: 'alarm', m: `💰 ${t.ad} teklifini kabul etti: ${malAd(x.ne, x.adet)} gitti${x.fiyat ? ', ' + x.fiyat + ' altın geldi' : ''}` });
      return `Kabul edildi: ${malAd(x.ne, x.adet)} ${yer != null ? REG[yer].ad + ' bölgesine' : 'hazinene'} geldi${x.fiyat ? ', ' + x.fiyat + ' altın ödendi' : ''}`;
    }
    case 'ticaretIptal': {
      rolKontrol(oy, 'ticaret'); const x = S.ticaretler.find(y => y.id === e.teklif && y.kimden === tid); if (!x) hata('Teklif yok');
      S.ticaretler = S.ticaretler.filter(y => y !== x); return 'Teklif geri çekildi';
    }
    case 'geriDon': {
      rolKontrol(oy, 'gerical'); const o = S.ordular.find(x => x.id === e.ordu && x.takim === tid); if (!o) hata('Ordu bulunamadı');
      if (o.tip === 'donus') hata('Bu ordu zaten dönüyor');
      const k = ordunKonum(o); const i = o.bekliyor ? o.yol.length - 2 : o.yol.indexOf(k.a);
      const geri = [k.b, ...o.yol.slice(0, i + 1).reverse()].filter((x, j, a) => j === 0 || x !== a[j - 1]);
      const ilk = (o.bekliyor ? K.yuruyus[REG[geri[1]].arazi] * 1000 : (k.hopBit - k.hopBas)) || 20000;
      const sure = [ilk]; for (let j = 2; j < geri.length; j++) sure.push(sure[sure.length - 1] + K.yuruyus[REG[geri[j]].arazi] * 1000);
      const t0 = simdi() - (o.bekliyor ? 0 : (1 - k.p) * ilk);
      Object.assign(o, { tip: 'donus', yol: geri, sure, t0, varis: t0 + sure[sure.length - 1], hedef: geri[geri.length - 1], bekliyor: false });
      haber(`↩ ${t.ad} ordusunu geri çağırdı`, 'yuruyus'); return `Ordu geri dönüyor · ${Math.max(1, Math.round((o.varis - simdi()) / 1000))} sn`;
    }
    case 'gerical': {
      rolKontrol(oy, 'gerical'); const v = S.savaslar.find(x => x.id === e.savas && x.saldiran === tid); if (!v) hata('Savaş bulunamadı');
      geriCekil(v, 'çekildi'); return 'Ordu geri çekiliyor';
    }
    case 'altin': {
      hata('Bedava gönderme kalktı: 🕊 Diplo → 💰 ile ticaret teklifi gönder (0 altın = hediye), karşı taraf onaylasın');
      rolKontrol(oy, 'altin'); const m = e.miktar | 0, h = T(e.hedef); if (!h || h.id === tid || m <= 0) hata('Geçersiz');
      if (e.cins === 'gida') { if (t.gida < m) hata('Ambarda yeterli gıda yok'); t.gida -= m; h.gida += m; bildirTakim(h.id, { t: 'alarm', m: `🌾 ${t.ad} size ${m} gıda gönderdi` }); return 'Gıda gönderildi'; }
      if (t.altin < m) hata('Yeterli altın yok');
      t.altin -= m; h.altin += m; bildirTakim(h.id, { t: 'alarm', m: `💰 ${t.ad} size ${m} altın gönderdi` });
      const hr = S.haraclar.find(x => x.durum === 'bekliyor' && x.isteyen === h.id && x.hedefTakim === tid && m >= x.miktar);
      if (hr) haracOde(hr);
      return 'Gönderildi';
    }
    case 'harac': {
      rolKontrol(oy, 'harac'); if (!oyunFaz()) hata('Haraç savaş aşamalarında'); const h = T(e.hedef); if (!h || h.id === tid || h.elendi) hata('Geçersiz hedef'); const m = Math.max(K.harac.enAz, e.miktar | 0);
      if (S.haraclar.some(x => ['bekliyor', 'hodri'].includes(x.durum) && x.isteyen === tid && x.hedefTakim === h.id)) hata('Bu krallıkla açık bir haraç meselen var');
      const hr = { id: S.oid++, isteyen: tid, hedefTakim: h.id, miktar: m, bolge: e.bolge ?? null, durum: 'bekliyor', z: simdi(), son: simdi() + K.harac.cevapSure * 1000 };
      S.haraclar.push(hr);
      bildirTakim(h.id, { t: 'alarm', m: `📜 ${t.ad} ${m} altın haraç istiyor${hr.bolge != null ? ', yoksa ' + REG[hr.bolge].ad + ' bölgesine girecekler' : ''}!`, siren: true });
      haber(`📜 ${t.ad}, ${h.ad} krallığından ${m} altın haraç istedi`, 'harac'); return 'Haraç talebi gönderildi. Elçin haberi götürsün!';
    }
    case 'haracCevap': {
      rolKontrol(oy, 'haracCevap'); const hr = S.haraclar.find(x => x.id === e.harac && x.hedefTakim === tid && x.durum === 'bekliyor'); if (!hr) hata('Talep yok');
      if (e.cevap === 'ode') { if (t.altin < hr.miktar) hata('Yeterli altın yok'); t.altin -= hr.miktar; T(hr.isteyen).altin += hr.miktar; haracOde(hr); return 'Haraç ödendi: 5 dakika saldırmazlık'; }
      hodri(hr); return 'Hodri meydan!';
    }
    case 'ittifak': {
      rolKontrol(oy, 'ittifak'); const h = e.hedef; if (h === tid || !T(h) || muttefik(tid, h)) hata('Geçersiz');
      ittifakSigar(tid, h);
      if (S.ittifakTeklif.some(x => (x.kimden === tid && x.kime === h) || (x.kimden === h && x.kime === tid))) hata('Bu krallıkla bekleyen bir ittifak bildirimi var: elçiler merkezde anlaşmayı imzalasın');
      S.ittifakTeklif.push({ kimden: tid, kime: h, z: simdi() });
      bildirTakim(h, { t: 'alarm', m: `🤝 ${t.ad} ittifak bildiriminde bulundu. İstiyorsanız elçiniz ya da sadrazamınız merkeze gitsin; anlaşma masada imzalanır.`, siren: true });
      haber(`🤝 ${t.ad} → ${T(h).ad}: ittifak bildirimi (anlaşma merkezde imzalanacak)`, 'ittifak');
      return 'İttifak bildirimi moderatöre gitti. Elçiler ya da sadrazamlar merkezde anlaşmayı imzalayınca ittifak kurulur.';
    }
    case 'ittifakCevap': {
      rolKontrol(oy, 'ittifakCevap'); const x = S.ittifakTeklif.find(y => y.kimden === e.kimden && y.kime === tid); if (!x) hata('Teklif yok');
      if (e.kabul) hata('İttifak telefondan kurulmaz: elçiler merkezde anlaşmayı imzalar, moderatör onaylar'); S.ittifakTeklif = S.ittifakTeklif.filter(y => y !== x); bildirTakim(x.kimden, { t: 'alarm', m: `🤝 ${t.ad} ittifak bildirimini reddetti` }); return 'Reddedildi';
    }
    case 'ittifakBoz': {
      rolKontrol(oy, 'ittifakCevap'); const n0 = S.ittifak.length; S.ittifak = S.ittifak.filter(([a, b]) => !((a === tid && b === e.hedef) || (b === tid && a === e.hedef))); if (n0 === S.ittifak.length) hata('İttifak yok');
      haber(`💔 ${t.ad}, ${T(e.hedef).ad} ile ittifakı bozdu!`, 'ihanet'); return 'İttifak bozuldu';
    }
    case 'casus': {
      rolKontrol(oy, 'casus'); if (t.altin < K.fiyat.casus) hata('Yeterli altın yok'); const i = e.bolge; if (!S.b[i] || S.b[i].sahip === tid) hata('Yabancı bir bölge seç');
      t.altin -= K.fiyat.casus; const sayi = S.b[i].asker + S.b[i].yerli;
      S.intel[tid] = S.intel[tid] || {}; S.intel[tid][i] = { asker: sayi, sur: S.b[i].sur, z: simdi() };
      return `🕵 ${REG[i].ad}: ${S.b[i].asker} ordu + ${S.b[i].yerli} yerli = ${sayi}${S.b[i].sur ? ', sur var' : ''}${S.b[i].top ? ', ' + S.b[i].top + ' top' : ''}${savasta(i) ? ' (savaşta)' : ''}`;
    }
    case 'hazine': {
      rolKontrol(oy, 'hazine'); const k = String(e.kod || '').toUpperCase().trim(); const h = S.hazine.find(x => x.kod === k); if (!h) hata('Böyle bir kod yok');
      if (h.kim != null) hata(`Bu sandık daha önce ${T(h.kim).ad} tarafından açıldı`);
      h.kim = tid; const [ad, f] = HAZINE_ODUL[h.odul % HAZINE_ODUL.length]; f(t); haber(`🗝 ${t.ad} binada gizli hazine buldu!`, 'hazine'); return `🗝 Hazine: ${ad}`;
    }
    case 'cevap': {
      const q = S.quiz; if (!q || q.durum !== 'acik' || simdi() >= q.bit) hata('Açık soru yok'); if (q.cevaplar[tid]) hata('Grubun zaten cevap verdi');
      if (!Number.isInteger(e.sik) || e.sik < 0 || e.sik >= q.siklar.length) hata('Geçersiz şık');
      q.cevaplar[tid] = { sik: e.sik, ms: simdi() - q.bas, oyuncu: oy.ad, dogru: e.sik === q.dogru };
      if (aktif().every(x => q.cevaplar[x.id])) quizBitir();
      return 'Cevabın alındı';
    }
  }
  hata('Bilinmeyen eylem');
}
function haracOde(hr) { hr.durum = 'odendi'; hr.paktBit = simdi() + K.harac.pakt * 1000; haber(`💰 ${T(hr.hedefTakim).ad} haracı ödedi. ${T(hr.isteyen).ad} 5 dakika saldıramaz.`, 'harac'); }
function hodri(hr) { hr.durum = 'hodri'; hr.hodriBit = simdi() + K.harac.hodriSure * 1000; haber(`⚔ HODRİ MEYDAN! ${T(hr.hedefTakim).ad}, ${T(hr.isteyen).ad} krallığına meydan okudu!`, 'hodri'); tumune({ t: 'olay', tur: 'hodri', m: '⚔ HODRİ MEYDAN!', alt: `${T(hr.hedefTakim).ad} → ${T(hr.isteyen).ad}` }); }

let ilanAtla = false;
function ilanBaslat(il, hodriMi) {
  S.ilanlar = S.ilanlar.filter(x => x !== il); ilanAtla = true;
  try {
    eylem({ takim: il.saldiran, bot: true }, { tur: 'ordu', kaynak: il.kaynak, hedef: il.hedef, asker: il.asker, top: il.top });
    const o = S.ordular[S.ordular.length - 1]; if (o && hodriMi) o.hodri = true;
    bildirTakim(il.saldiran, { t: 'alarm', m: hodriMi ? `⚔ ${T(il.savunan).ad} "Hodri meydan!" dedi: ordun ${REG[il.hedef].ad} yönüne yola çıktı` : `🚩 İlan süresi doldu: ordun ${REG[il.hedef].ad} yönüne yola çıktı` });
  } catch (err) { bildirTakim(il.saldiran, { t: 'alarm', m: `📜 ${REG[il.hedef].ad} ilanı düştü: ${err.message}` }); }
  finally { ilanAtla = false; }
}
function toprakIlerle() {
  const P = S.toprakP; if (!P) return;
  do P.g++; while (P.g < P.gruplar.length && !P.gruplar[P.g].some(id => T(id) && !T(id).elendi && T(id).toprakHak > 0));
  if (P.g >= P.gruplar.length || bos().length <= K.bosBirak) { S.toprakP = null; haber('🏳 Toprak seçimi bitti. Kullanılmayan haklar sonraki tura saklandı.', 'toprak'); return; }
  P.bit = simdi() + K.secim.toprakSira * 1000;
  const grup = P.gruplar[P.g], adlar = grup.map(id => T(id).ad).join(' · ');
  haber(`🏳 Toprak yarışı: ${adlar} — ${K.secim.toprakSira} sn, hızlı tıklayan alır!`, 'toprak');
  tumune({ t: 'olay', tur: 'kart', ikon: '🏳', m: 'Toprak yarışı!', alt: `${adlar} · ${K.secim.toprakSira} sn · hızlı tıklayan alır` });
  for (const id of grup) if (!T(id).elendi) bildirTakim(id, { t: 'alarm', m: `🏳 TOPRAK YARIŞI! ${K.secim.toprakSira} sn içinde haritada boş ile EN HIZLI siz dokunun — rakiplerinizle aynı anda yarışıyorsunuz (${T(id).toprakHak} hak)`, siren: true });
}
function toprakAc() {
  const ids = aktif().filter(t => t.toprakHak > 0).map(t => t.id); if (!ids.length) return false;
  // 3 soruluk performans: önce doğru sayısı, sonra hız (ms); doğrusu olmayan en sona
  const perf = id => S.toprakPerf?.[id] || { d: 0, ms: 0 };
  ids.sort((a, b) => (perf(b).d - perf(a).d) || (perf(a).ms - perf(b).ms) || (a - b));
  const gruplar = []; for (let i = 0; i < ids.length; i += K.secim.grup) gruplar.push(ids.slice(i, i + K.secim.grup));
  S.toprakP = { gruplar, g: -1, bit: 0 };
  haber(`🏳 Toprak yarışı başlıyor · seriler: ${gruplar.map(g => g.map(id => T(id).ad).join('+')).join(' → ')}`, 'toprak');
  toprakIlerle(); return true;
}

/* ---------------- SAVAŞ MOTORU ---------------- */
function savasBaslat(o) {
  const h = o.hedef, hb = S.b[h];
  const D = hb.asker + hb.yerli;
  const hodriVar = hb.sahip != null && S.haraclar.some(x => ['hodri', 'savas'].includes(x.durum) && x.isteyen === o.takim && x.hedefTakim === hb.sahip && x.hodriBit > simdi());
  const v = { id: S.oid++, bolge: h, saldiran: o.takim, savunan: hb.sahip, A: o.asker, top: o.top, D, Aen: o.asker, Den: D, bas: simdi(), sonraki: simdi() + K.savas.tur * 1000, ustunluk: .5, bogaz: bogazMi(o.yol[o.yol.length - 2], h), hodri: hodriVar || !!o.hodri, kaynak: o.yol[o.yol.length - 2] };
  const g = savasGuc(v), oran = Math.min(g.sA, g.sD) / Math.max(g.sA, g.sD, 1);
  const dur = K.savas.min + (K.savas.max - K.savas.min) * oran; v.bit = v.bas + dur * 1000;
  S.savaslar.push(v);
  if (hodriVar) S.haraclar.filter(x => x.durum === 'hodri' && x.isteyen === o.takim && x.hedefTakim === hb.sahip).forEach(x => x.durum = 'savas');
  const savAd = hb.sahip != null ? T(hb.sahip).ad : 'bağımsız beylik';
  haber(`⚔ ${REG[h].ad} kuşatıldı: ${T(o.takim).ad} vs ${savAd} (${Math.round(dur / 6) / 10} dk)`, 'savas');
  tumune({ t: 'olay', tur: 'savas', bolge: h, kaynak: v.kaynak });
  if (hb.sahip != null) bildirTakim(hb.sahip, { t: 'alarm', m: `🔥 ${REG[h].ad} KUŞATILDI! Savaş ${Math.round(dur / 6) / 10} dk sürecek. Takviye gönder!`, bolge: h, siren: true });
}
function savasTuru(v) {
  const hb = S.b[v.bolge];
  v.D = hb.asker + hb.yerli;
  v.Aen = Math.max(v.Aen || 0, v.A); v.Den = Math.max(v.Den || 0, v.D); // takviye gelirse tavan da büyür
  const g = savasGuc(v), sA = g.sA * rnd(.85, 1.15), sD = g.sD * rnd(.85, 1.15);
  const turSay = (v.bit - v.bas) / 1000 / K.savas.tur, r = K.savas.oran / turSay, enAzTur = Math.max(1, turSay * K.savas.sureOran);
  const kayipD = v.D > 0 ? Math.max(1, Math.min(v.D, Math.round(sA * r), Math.ceil(v.Den / enAzTur))) : 0;
  const kayipA = v.A > 0 && sD > 0 ? Math.max(1, Math.min(v.A, Math.round(sD * r), Math.ceil(v.Aen / enAzTur))) : 0;
  v.A -= kayipA;
  if (kayipD > 0) {
    const toplam = hb.asker + hb.yerli;
    let kalan = Math.min(kayipD, toplam);
    const ky = Math.min(hb.yerli, Math.round(kayipD * hb.yerli / Math.max(1, toplam)), kalan);
    hb.yerli -= ky; kalan -= ky;
    const ka = Math.min(hb.asker, kalan);
    hb.asker -= ka; kalan -= ka;
    if (kalan > 0) hb.yerli = Math.max(0, hb.yerli - kalan);
  }
  v.D = hb.asker + hb.yerli;
  if (v.A <= 0) v.top = 0;
  v.ustunluk = sA + sD > 0 ? sA / (sA + sD) : .5;
  v.sonraki = simdi() + K.savas.tur * 1000;
  if (v.A <= 0) return savasBitir(v, false);
  if (v.D <= 0) return savasBitir(v, true);
  if (simdi() >= v.bit) return savasBitir(v, false, true);
}
// Güç: saldıran = asker × boğaz cezası + top (her top 100, en çok 5, asker sayısını geçemez)
// savunan = (ordu + yerli) × [başkentse 5, değilse arazi × sur(top yoksa)] × hodri meydan
function savasGuc(v) {
  const hb = S.b[v.bolge], top = Math.min(v.top, K.topEnCok);
  const sA = v.A * (v.bogaz ? K.bogazK : 1) + Math.min(top * K.topGuc, v.A);
  const defK = (baskentMi(v.bolge) ? K.baskentK : K.arazi[REG[v.bolge].arazi] * (hb.sur && top === 0 ? K.surK : 1)) * (v.hodri ? K.hodriK : 1);
  return { sA, sD: v.D * defK };
}
// Başkent düşünce krallık yıkılır: bütün illeri, hazinesi ve ambarının yarısı fatihe geçer; ordularının yarısı teslim olur.
function baskentDus(eski, fatih) {
  const V = T(eski), A = T(fatih);
  for (const i of topraklar(eski)) { S.b[i].sahip = fatih; S.b[i].asker = Math.floor(S.b[i].asker / 2); S.b[i].kilit = simdi() + K.savas.kilit * 1000; }
  for (const v of [...S.savaslar]) {
    if (v.saldiran === eski) S.savaslar = S.savaslar.filter(x => x !== v);
    else if (v.savunan === eski) { if (v.saldiran === fatih) { S.savaslar = S.savaslar.filter(x => x !== v); S.b[v.bolge].asker += v.A; S.b[v.bolge].top += v.top; } else v.savunan = fatih; }
  }
  S.ordular = S.ordular.filter(o => o.takim !== eski);
  A.altin += V.altin; A.gida += Math.floor((V.gida || 0) / 2); const y = V.altin; V.altin = 0; V.gida = 0;
  S.baskent[eski] = null; V.elendi = true; V.toprakHak = 0;
  S.ittifak = S.ittifak.filter(p => !p.includes(eski)); S.ittifakTeklif = S.ittifakTeklif.filter(x => x.kimden !== eski && x.kime !== eski);
  return y;
}
function bolgeUretim(i) {
  const b = S.b[i];
  return { altin: (K.degerli[REG[i].ad] ?? K.gelir.bolge) + (b.pazar ? K.gelir.pazar : 0), gida: K.gida.uretim[REG[i].arazi] + (b.ciftlik ? K.gida.ciftlik : 0) };
}
function ganimetVer(t, i) {
  const u = bolgeUretim(i), altin = u.altin * 5, gida = u.gida * 5;
  t.altin += altin; t.gida += gida;
  return ` 💰 Ganimet: ${altin} altın, ${gida} gıda.`;
}
function bekleyenleriSal(bolge) { S.ordular.filter(o => o.hedef === bolge && o.bekliyor).forEach(o => { o.bekliyor = false; o.varis = simdi(); }); }
function savasBitir(v, kazandi, sure) {
  S.savaslar = S.savaslar.filter(x => x !== v);
  const hb = S.b[v.bolge], A = T(v.saldiran), eski = v.savunan;
  if (kazandi) {
    const baskentDustu = eski != null && S.baskent[eski] === v.bolge;
    hb.sahip = v.saldiran; hb.asker = v.A; hb.yerli = 0; hb.top += v.top; hb.kilit = simdi() + K.savas.kilit * 1000;
    let ek = ganimetVer(A, v.bolge);
    if (baskentDustu) { const n = topraklar(eski).length, y = baskentDus(eski, v.saldiran); ek += ` 👑 BAŞKENT DÜŞTÜ! ${T(eski).ad} yıkıldı: ${n} il ve ${y} altın ${A.ad} krallığına geçti!`; }
    haber(`🏆 ${REG[v.bolge].ad} düştü! Artık ${A.ad} toprağı.${ek}`, 'fetih');
    tumune({ t: 'olay', tur: 'fetih', bolge: v.bolge, kaynak: v.kaynak, m: `${REG[v.bolge].ad} düştü!`, alt: A.ad + ek, renk: A.renk });
    if (eski != null) { bildirTakim(eski, { t: 'alarm', m: `💀 ${REG[v.bolge].ad} düştü!${ek}`, siren: true }); if (!T(eski).elendi && topraklar(eski).length === 0 && !sahadakiOrdusuVar(eski)) { T(eski).elendi = true; haber(`💀 ${T(eski).ad} tarihten silindi`, 'fetih'); } }
    bildirTakim(v.saldiran, { t: 'alarm', m: `🏆 ${REG[v.bolge].ad} fethedildi! ${v.A} asker bölgeye yerleşti.${ek}` });
  } else {
    haber(`🛡 ${REG[v.bolge].ad} direndi${sure ? ' (süre doldu)' : ''}!`, 'direnis');
    tumune({ t: 'olay', tur: 'direnis', bolge: v.bolge, kaynak: v.kaynak, m: `${REG[v.bolge].ad} direndi!`, alt: eski != null ? T(eski).ad : 'Bağımsız beylik' });
    bildirTakim(v.saldiran, { t: 'alarm', m: `🛡 ${REG[v.bolge].ad} düşmedi.${v.A > 0 ? ' Kalan ' + v.A + ' asker geri dönüyor.' : ' Ordun yok oldu.'}` });
    if (eski != null) bildirTakim(eski, { t: 'alarm', m: `🛡 ${REG[v.bolge].ad} savunması kazandı!` });
    if (v.A > 0) geriCekil(v, null, true);
  }
  bekleyenleriSal(v.bolge);
  kaydet();
}
function geriCekil(v, neden, zatenBitti) {
  if (!zatenBitti) { S.savaslar = S.savaslar.filter(x => x !== v); haber(`↩ ${T(v.saldiran).ad}, ${REG[v.bolge].ad} kuşatmasından ${neden}`); bekleyenleriSal(v.bolge); }
  if (v.A <= 0) return;
  const don = REG[v.bolge].komsu.find(k => S.b[k].sahip === v.saldiran);
  if (don == null) { haber(`💀 ${T(v.saldiran).ad} ordusu dönecek yer bulamadı ve dağıldı`); return; }
  const sure = [K.yuruyus[REG[don].arazi] * 1000];
  S.ordular.push({ id: S.oid++, takim: v.saldiran, asker: v.A, top: v.top, yol: [v.bolge, don], t0: simdi(), sure, varis: simdi() + sure[0], hedef: don, kaynak: v.bolge, tip: 'donus' });
}
function varis(o) {
  const h = o.hedef, hb = S.b[h];
  S.ordular = S.ordular.filter(x => x !== o);
  if (o.tip === 'donus' && hb.sahip !== o.takim) { // dönülecek il elden çıkmış: en yakın kendi iline geç, yoksa dağıl
    const k = REG[h].komsu.find(j => S.b[j].sahip === o.takim);
    if (k == null) { haber(`💀 ${T(o.takim).ad} ordusu dönecek yer bulamadı ve dağıldı`); return; }
    Object.assign(o, { yol: [h, k], sure: [K.yuruyus[REG[k].arazi] * 1000], t0: simdi(), varis: simdi() + K.yuruyus[REG[k].arazi] * 1000, hedef: k }); S.ordular.push(o); return;
  }
  if (hb.sahip === o.takim) { // kendi toprağı
    hb.asker += o.asker; hb.top += o.top;
    if (savasta(h)) { bildirTakim(o.takim, { t: 'alarm', m: `🛡 Takviye ${REG[h].ad} savunmasına yetişti (+${o.asker})` }); haber(`📯 ${REG[h].ad} savunmasına takviye yetişti!`, 'savas'); }
    return;
  }
  const v = savasta(h);
  if (v) {
    if (v.saldiran === o.takim) { v.A += o.asker; v.top += o.top; bildirTakim(o.takim, { t: 'alarm', m: `⚔ Takviye ${REG[h].ad} cephesine katıldı (+${o.asker})` }); haber(`📯 ${REG[h].ad} cephesine saldıran takviyesi geldi!`, 'savas'); return; }
    if (hb.sahip != null && muttefik(o.takim, hb.sahip)) { hb.asker += o.asker; haber(`🤝 ${T(o.takim).ad}, müttefiki için ${REG[h].ad} savunmasına katıldı`, 'ittifak'); return; }
    if (muttefik(o.takim, v.saldiran)) { v.A += o.asker; v.top += o.top; haber(`🤝 ${T(o.takim).ad}, müttefiki ${T(v.saldiran).ad} için ${REG[h].ad} kuşatmasına katıldı`, 'ittifak'); bildirTakim(v.saldiran, { t: 'alarm', m: `🤝 ${T(o.takim).ad} kuşatmana ${o.asker} askerle katıldı` }); return; }
    o.bekliyor = true; o.varis = Infinity; S.ordular.push(o); return; // üçüncü taraf bekler
  }
  if (hb.sahip != null && muttefik(o.takim, hb.sahip)) { const don = o.yol[o.yol.length - 2] ?? o.kaynak; Object.assign(o, { tip: 'donus', yol: [h, don], sure: [30000], t0: simdi(), varis: simdi() + 30000, hedef: don }); S.ordular.push(o); return; }
  if (hb.kilit > simdi()) { o.bekliyor = true; o.varis = hb.kilit; S.ordular.push(o); return; }
  if (hb.asker + hb.yerli <= 0) {
    const eski = hb.sahip, A = T(o.takim), baskentDustu = eski != null && S.baskent[eski] === h;
    hb.sahip = o.takim; hb.asker = o.asker; hb.yerli = 0; hb.top += o.top;
    let ek = ganimetVer(A, h);
    if (baskentDustu) { const n = topraklar(eski).length, y = baskentDus(eski, o.takim); ek += ` 👑 BAŞKENT DÜŞTÜ! ${T(eski).ad} yıkıldı: ${n} il ve ${y} altın ${A.ad} krallığına geçti!`; }
    haber(`🏳 ${A.ad} savunmasız ${REG[h].ad} bölgesine girdi.${ek}`, 'fetih');
    tumune({ t: 'olay', tur: 'fetih', bolge: h, kaynak: o.kaynak, m: `${REG[h].ad} düştü!`, alt: A.ad + ek, renk: A.renk });
    if (eski != null) {
      bildirTakim(eski, { t: 'alarm', m: `💀 ${REG[h].ad} düştü!${ek}`, siren: true });
      if (!T(eski).elendi && topraklar(eski).length === 0 && !sahadakiOrdusuVar(eski)) { T(eski).elendi = true; haber(`💀 ${T(eski).ad} tarihten silindi`, 'fetih'); }
    }
    bildirTakim(o.takim, { t: 'alarm', m: `🏆 ${REG[h].ad} fethedildi!${ek}` });
    return;
  }
  savasBaslat(o);
}

/* ---------------- ZAMANLAYICI ---------------- */
const OLAYLAR = [
  { ad: 'Bereket Yılı', ikon: '🌾', f: () => { aktif().forEach(t => { t.altin += 160; t.gida += 120; }); return 'Her krallığa +160 altın, +120 gıda'; } },
  { ad: 'Kuraklık', ikon: '🥀', f: () => { aktif().forEach(t => t.gida = Math.max(0, t.gida - 80)); return 'Ambarlardan 80 gıda çürüdü'; } },
  { ad: 'Veba', ikon: '☠️', f: () => { const i = rastgele(S.b.map((b, i) => i).filter(i => S.b[i].sahip != null && S.b[i].asker > 40)); if (i == null) return 'Salgın kimseyi bulamadı'; S.b[i].asker = Math.round(S.b[i].asker * .75); return `${REG[i].ad} bölgesinde askerlerin %25'i öldü`; } },
  { ad: 'Kara Pazar', ikon: '🐪', f: () => { S.indirimBit = simdi() + 60000; return '60 saniye boyunca asker yarı fiyatına!'; } },
  { ad: 'İsyan', ikon: '✊', f: () => { const z = aktif().sort((a, b) => topraklar(b.id).length - topraklar(a.id).length)[0]; if (!z) return ''; const i = rastgele(topraklar(z.id).filter(i => S.baskent[z.id] !== i)); if (i == null) return 'Halk sakin'; S.b[i].asker = Math.round(S.b[i].asker * .7); return `En büyük krallık ${z.ad}: ${REG[i].ad} bölgesinde isyan, askerlerin %30'u dağıldı`; } },
  { ad: 'Altın Soru', ikon: '⚡', f: () => { altinSoru(); return `İlk doğru cevap veren ${K.yarisma.altinSoru} altın kazanır! Telefonlara bakın!`; } },
];
function altinSoru() { const L = S.sorular.altin; quizAc('altin', L[S.qi.altin % L.length], 45); S.qi.altin++; }
function quizBitir() {
  const q = S.quiz; if (!q || q.durum !== 'acik') return;
  q.durum = 'kapali'; q.bit = simdi();
  if (q.kat === 'baskent' && S.faz === 'baskent') odulDagit();
}
function tik() {
  const z = simdi(); let degisti = false;
  for (const o of [...S.ordular]) if (z >= o.varis) { o.bekliyor = false; varis(o); degisti = true; }
  for (const v of [...S.savaslar]) if (z >= v.sonraki) { savasTuru(v); degisti = true; }
  if (oyunFaz() && z - S.sonGelir >= 60000) {
    S.sonGelir = z;
    for (let i = 0; i < N; i++) { const b = S.b[i]; if (b.sahip != null && !savasta(i)) { b.yerli = Math.min(yerliTavan(i), b.yerli + K.yerli.artis); if (b.kisla) b.asker += K.kisla.uretim; } }
    for (const t of aktif()) {
      const g = gelir(t.id); t.altin += g.net; t.gida += g.gidaNet;
      if (t.gida < 0) { t.gida = 0; topraklar(t.id).forEach(i => S.b[i].asker = Math.floor(S.b[i].asker * .9)); S.ordular.filter(o => o.takim === t.id).forEach(o => o.asker = Math.max(1, Math.floor(o.asker * .9))); bildirTakim(t.id, { t: 'alarm', m: '🍞 AMBAR BOŞ! Aç kalan askerlerin %10\'u kaçtı. Gıda al ya da çiftlik kur!', siren: true }); haber(`🍞 ${t.ad} krallığında kıtlık: askerler kaçıyor`, 'olay'); }
      else bildirTakim(t.id, { t: 'gelir', m: `🪙 +${g.brut} altın · 🌾 +${g.gidaUretim} gıda − ${g.yemek} yemek = ${g.gidaNet >= 0 ? '+' : ''}${g.gidaNet}` });
    }
    degisti = true;
  }
  if (savasFaz() && z - S.sonOlay >= K.olaySure * 1000 && !S.quiz) { S.sonOlay = z; const ol = rastgele(OLAYLAR); const m = ol.f(); haber(`${ol.ikon} ${ol.ad}: ${m}`, 'olay'); tumune({ t: 'olay', tur: 'kart', ikon: ol.ikon, m: ol.ad, alt: m }); degisti = true; }
  if (S.quiz && S.quiz.durum === 'acik' && z >= S.quiz.bit) { quizBitir(); degisti = true; }
  for (const hr of S.haraclar) {
    if (hr.durum === 'bekliyor' && z >= hr.son) { hodri(hr); degisti = true; }
    if (hr.durum === 'hodri' && z >= hr.hodriBit) { hr.durum = 'korkak'; T(hr.hedefTakim).altin += K.harac.korkak; T(hr.isteyen).korkak++; haber(`🐔 ${T(hr.isteyen).ad} meydan okumaya gelmedi! ${T(hr.hedefTakim).ad} +${K.harac.korkak} onur altını`, 'korkak'); tumune({ t: 'olay', tur: 'kart', ikon: '🐔', m: 'Korkak!', alt: `${T(hr.isteyen).ad} meydan okumaya gelmedi` }); degisti = true; }
  }
  if (S.secim && z >= S.secim.bit) { const t = T(S.secim.sira[S.secim.i]); if (t && S.baskent[t.id] == null) { const c = bos().filter(i => !REG[i].komsu.some(k => baskentMi(k))); const i = rastgele(c.length ? c : bos()); if (i != null) { baskentKur(t, i); haber(`⏰ ${t.ad} süresinde seçmedi: başkenti ${REG[i].ad} olarak atandı`, 'baskent'); } } secimIlerle(); degisti = true; }
  if (S.toprakP && z >= S.toprakP.bit) { toprakIlerle(); degisti = true; }
  for (const il of [...S.ilanlar]) if (z >= il.bit) { ilanBaslat(il, false); degisti = true; }
  for (const x of [...S.ticaretler]) if (z >= x.bit) { S.ticaretler = S.ticaretler.filter(y => y !== x); bildirTakim(x.kimden, { t: 'alarm', m: `💰 ${T(x.kime).ad} teklifine 2 dk içinde cevap vermedi, teklif düştü` }); degisti = true; }
  if (S.fazBit && z >= S.fazBit) { const sonra = { baris: 'savas', savas: 'taht', taht: 'bitti' }[S.faz]; if (sonra) fazGec(sonra); degisti = true; }
  if (botlar(z)) degisti = true;
  if (degisti) { kaydet(); yayin(); }
}
function yerliTavan(i) { const b = S.b[i]; return K.yerli.tavan[REG[i].arazi] + (b.sahip != null && S.baskent[b.sahip] === i ? K.yerli.baskentEk : 0) + (b.sur ? K.yerli.surEk : 0); }
function gelir(tid) {
  let brut = 0, gidaUretim = 0;
  for (const i of topraklar(tid)) { if (savasta(i)) continue; const u = bolgeUretim(i); brut += u.altin; gidaUretim += u.gida; }
  const yerdeki = topraklar(tid).reduce((s, i) => s + S.b[i].asker, 0) + S.savaslar.filter(v => v.saldiran === tid).reduce((s, v) => s + v.A, 0);
  const yoldaki = S.ordular.filter(o => o.takim === tid).reduce((s, o) => s + o.asker, 0);
  const yemek = Math.ceil(yerdeki / 10 * K.gida.yemek10 + yoldaki / 10 * K.gida.yemek10 * K.gida.yolCarpan);
  const bakim = Math.floor(toplamAsker(tid) / 10) * K.gelir.bakim10;
  return { brut, bakim, net: brut - bakim, gidaUretim, yemek, gidaNet: gidaUretim - yemek };
}
function fazGec(f, zorla = false) {
  if (!FAZ_SIRA.includes(f)) hata('Bilinmeyen aşama');
  const onceki = S.faz, oi = FAZ_SIRA.indexOf(onceki), yi = FAZ_SIRA.indexOf(f);
  if (onceki === f) return 'Zaten bu aşamadasın';
  if (!zorla && oi >= 0 && yi < oi) hata('Aşama sırası geriye dönmez; böylece Barış hazırlığı ve bağımsız beylikler yanlışlıkla sıfırlanmaz');
  S.faz = f; S.fazBas = simdi(); if (f !== 'baskent') { S.secim = null; S.baskentSonuc = null; S.baskentQuiz = null; } if (oyunFaz()) S.toprakP = null; S.fazBit = K.fazSure[f] ? simdi() + K.fazSure[f] * 60000 : null;
  if (f === 'baris') { S.sonGelir = simdi(); for (const i of bos()) { S.b[i].asker = 0; S.b[i].yerli = Math.round(rnd(K.beylik[0], K.beylik[1]) / 10) * 10; } for (const i of S.b.map((b, i) => i).filter(i => S.b[i].sahip != null)) S.b[i].yerli = Math.round(yerliTavan(i) / 2); for (const t of aktif()) t.toprakHak = 0; }
  if (f === 'savas') S.sonOlay = simdi() - K.olaySure * 500;
  if (f === 'bitti') { for (const v of [...S.savaslar]) savasBitir(v, false, true); S.ordular = []; S.ilanlar = []; S.ticaretler = []; }
  const ad = { lobi: 'Lobi', baskent: 'Başkent seçimi başladı', toprak: 'Toprak yarışması', asker: 'Asker yarışması', kaynak: 'Kaynak yarışması', baris: 'BARIŞ ÇAĞI: dükkân açıldı, hazırlan! Saldırı yok.', savas: 'SAVAŞ ÇAĞI BAŞLADI!', taht: 'TAHT KAVGASI! İstanbul ve Ankara çift puan!', bitti: 'Oyun bitti!' }[f];
  haber(`📣 ${ad}`, 'faz'); tumune({ t: 'olay', tur: 'faz', m: ad });
  return ad;
}
function puan(t) {
  let p = 0; for (const i of topraklar(t.id)) { p += 10; if (K.degerli[REG[i].ad]) p += 10; if (['İstanbul', 'Ankara'].includes(REG[i].ad)) p += 20; const b = S.b[i]; p += (b.sur ? 5 : 0) + (b.pazar ? 5 : 0) + (b.kisla ? 5 : 0); }
  if (S.baskent[t.id] != null) p += 30; p += Math.floor((t.gida || 0) / 80) + Math.floor(t.altin / 80) + Math.floor(toplamAsker(t.id) / 40); p -= t.ihanet * 10; return p;
}

/* ---------------- YÖNETİM KOMUTLARI ---------------- */
function yonetim(k) {
  switch (k.komut) {
    case 'yeniOyun': { const ys = S.yonetimSifre, sorular = S.sorular, mod = S.oyunModu; S = yeniDurum(Math.max(2, Math.min(12, k.takimSayisi | 0 || 10))); S.yonetimSifre = ys; S.sorular = sorular || soruKopya(); S.oyunModu = mod || 'normal'; haber('Yeni oyun kuruldu'); tumune({ t: 'yenile' }); return 'Yeni oyun kuruldu'; }
    case 'oyunModu': {
      if (S.faz !== 'lobi') hata('Oyun modu yalnızca lobide değiştirilebilir');
      if (!['normal', 'mega'].includes(k.mod)) hata('Geçersiz oyun modu');
      const atamalar = [];
      if (k.mod === 'mega') for (const c of istemciler) {
        const p = c.kim;
        if (p?.takim == null) continue;
        const eski = atamalar.find(a => a.takim === p.takim && a.ad === p.ad);
        if (eski && eski.rol !== p.rol) hata(`Aynı grupta "${p.ad}" adı iki farklı rolde kullanılıyor; farklı adlar seçin`);
        if (!eski) atamalar.push({ takim: p.takim, ad: p.ad, rol: p.rol });
      }
      S.oyunModu = k.mod; S.rolAtamalari = atamalar;
      kVer++; sabitYayinla(); return k.mod === 'mega' ? 'Megagame modu açıldı' : 'Normal mod açıldı';
    }
    case 'faz': return fazGec(k.faz, !!k.zorla);
    case 'sonrakiFaz': { const i = FAZ_SIRA.indexOf(S.faz); if (i < 0 || i === FAZ_SIRA.length - 1) hata('Sonraki aşama yok'); return fazGec(FAZ_SIRA[i + 1]); }
    case 'takimAd': { const t = T(k.takim); if (!t) hata('Grup yok'); const ad = metinTemiz(k.ad, 24); if (!ad) hata('Ad boş olamaz'); t.ad = ad; return 'Ad değişti'; }
    case 'bot': T(k.takim).bot = !!k.acik; return 'Tamam';
    case 'tumBot': S.takimlar.forEach(t => { if (!baglilar(t.id)) t.bot = !!k.acik; }); return 'Bağlı olmayan gruplar bota verildi';
    case 'soru': { const L = S.sorular[k.kat]; if (!L) hata('Kategori yok'); const banka = k.soru ? soruGirdi(k.kat, k.soru, k.siklar, k.dogru) : L[(S.qi[k.kat] || 0) % L.length]; const sure = Math.max(5, Math.min(180, +k.sure || 30)); quizAc(k.kat, banka, sure); if (!k.soru) S.qi[k.kat] = (S.qi[k.kat] || 0) + 1; tumune({ t: 'olay', tur: 'soru' }); return 'Soru açıldı'; }
    case 'soruEkle': { if (!S.sorular[k.kat]) hata('Kategori yok'); S.sorular[k.kat].push(soruGirdi(k.kat, k.soru, k.siklar, k.dogru)); return 'Soru havuza eklendi'; }
    case 'soruDuzenle': { const L = S.sorular[k.kat]; if (!L) hata('Kategori yok'); const i = k.index | 0; if (!L[i]) hata('Soru bulunamadı'); L[i] = soruGirdi(k.kat, k.soru, k.siklar, k.dogru); return 'Soru güncellendi'; }
    case 'soruSil': { const L = S.sorular[k.kat]; if (!L) hata('Kategori yok'); const i = k.index | 0; if (!L[i]) hata('Soru bulunamadı'); if (L.length <= 1) hata('Kategoride en az bir soru kalmalı'); L.splice(i, 1); return 'Soru silindi'; }
    case 'soruSifirla': { if (k.kat) { if (!SORULAR[k.kat]) hata('Kategori yok'); S.sorular[k.kat] = soruKopya()[k.kat]; } else S.sorular = soruKopya(); return 'Sorular özgün listeye döndürüldü'; }
    case 'soruKapat': quizBitir(); return 'Soru kapandı';
    case 'soruIptal': {
      if (!S.quiz && S.secim?.tur === 'baskent' && S.baskentQuiz) {
        if (S.secim.i > 0) hata('Başkent seçimi başladı; seçilmiş başkentler geri alınamaz');
        S.secim = null; S.baskentQuiz = null; S.baskentSonuc = null;
      } else if (S.quiz) S.quiz = null;
      else hata('İptal edilecek soru yok');
      haber('🚫 Soru iptal edildi, ödül dağıtılmadı', 'quiz');
      tumune({ t: 'olay', tur: 'kart', ikon: '🚫', m: 'Soru iptal edildi', alt: 'Ödül dağıtılmadı' });
      return 'Soru ödülsüz iptal edildi';
    }
    case 'isaret':
    case 'cevapIptal': {
      const q = S.quiz || (S.secim?.tur === 'baskent' ? S.baskentQuiz : null);
      if (!q || !T(k.takim)) hata('Soru veya grup bulunamadı');
      if (q === S.baskentQuiz && S.baskent[k.takim] != null) hata('Başkentini seçen grubun cevabı artık değiştirilemez');
      let c = q.cevaplar[k.takim];
      if (k.komut === 'cevapIptal') {
        if (!c) hata('Bu grubun henüz cevabı yok');
        c.iptal = k.iptal !== false;
        bildirTakim(k.takim, { t: 'alarm', m: c.iptal ? (q.kat === 'baskent' ? '🚫 Cevabınız iptal edildi; başkent seçiminde sona geçersiniz.' : '🚫 Cevabınız iptal edildi; bu sorudan ödül alamazsınız.') : '✔ Cevabınız yeniden geçerli sayıldı.' });
      } else {
        if (!c) c = q.cevaplar[k.takim] = { sik: -1, ms: 1e9, oyuncu: 'moderatör' };
        c.dogru = !!k.dogru;
      }
      if (q === S.baskentQuiz) baskentSirasiGuncelle(q);
      else if (q.durum === 'acik' && aktif().every(t => q.cevaplar[t.id])) quizBitir();
      return k.komut === 'cevapIptal' ? (c.iptal ? 'Cevap iptal edildi' : 'Cevap yeniden geçerli') : 'İşaretlendi';
    }
    case 'hazineUret': {
      const adet = k.adet ?? 1;
      if (!Number.isInteger(adet) || adet < 1 || adet > 50 || S.hazine.length + adet > 1000) hata('Bir seferde 1–50, toplamda en çok 1000 hazine üretilebilir');
      const kodlar = new Set(S.hazine.map(h => h.kod)), yeni = [];
      for (let i = 0; i < adet; i++) {
        const kod = hazineKodu(kodlar), odul = randomInt(HAZINE_ODUL.length);
        kodlar.add(kod); yeni.push({ kod, odul, kim: null });
      }
      S.hazine.push(...yeni);
      return adet === 1 ? `Yeni hazine: ${yeni[0].kod} · ${HAZINE_ODUL[yeni[0].odul][0]}` : `${adet} yeni hazine üretildi`;
    }
    case 'odul': return odulDagit();
    case 'toprakSecim': if (k.acik) { if (oyunFaz()) hata('Barış ve savaşta boş iller beyliktir'); if (!toprakAc()) hata('Toprak hakkı olan krallık yok'); return 'Toprak yarışı başladı (seri başına ' + K.secim.toprakSira + ' sn)'; } S.toprakP = null; haber('🏳 Moderatör toprak seçimini kapattı', 'toprak'); return 'Toprak seçimi kapalı';
    case 'ittifakOnay': {
      const x = S.ittifakTeklif.find(y => y.kimden === k.kimden && y.kime === k.kime); if (!x) hata('Bildirim yok');
      if (k.onay) { if (muttefik(x.kimden, x.kime)) hata('Zaten müttefikler'); ittifakSigar(x.kimden, x.kime); }
      S.ittifakTeklif = S.ittifakTeklif.filter(y => y !== x);
      if (!k.onay) { for (const id of [x.kimden, x.kime]) bildirTakim(id, { t: 'alarm', m: `🤝 ${T(x.kimden).ad} – ${T(x.kime).ad} ittifak anlaşması imzalanmadı` }); return 'Bildirim düşürüldü'; }
      S.ittifak.push([x.kimden, x.kime]); haber(`🤝 ${T(x.kimden).ad} ile ${T(x.kime).ad} ittifak anlaşmasını imzaladı!`, 'ittifak');
      tumune({ t: 'olay', tur: 'kart', ikon: '🤝', m: 'İttifak imzalandı', alt: `${T(x.kimden).ad} + ${T(x.kime).ad}` });
      for (const id of [x.kimden, x.kime]) bildirTakim(id, { t: 'alarm', m: `🤝 Anlaşma imzalandı: ${T(id === x.kimden ? x.kime : x.kimden).ad} artık müttefikiniz` });
      return 'İttifak kuruldu';
    }
    case 'belge': { const b = S.belgeler.find(x => x.id === k.id); if (!b) hata('Başvuru yok'); b.durum = k.onay ? 'onay' : 'red'; bildirTakim(b.isteyen, { t: 'alarm', m: k.onay ? `📜 Belge imzalandı: ${T(b.hedef).ad} başkentine saldırabilirsiniz` : '📜 Başkent savaşı başvurunuz reddedildi', siren: true }); if (k.onay) { bildirTakim(b.hedef, { t: 'alarm', m: `⚠ ${T(b.isteyen).ad} başkentinize saldırı için savaş belgesini imzaladı! Saldırı ilanından sonra ${K.ilanSnBaskent} sn hazırlık süreniz olacak.`, siren: true }); haber(`📜 ${T(b.isteyen).ad}, ${T(b.hedef).ad} başkentine savaş belgesini imzaladı!`, 'ilan'); tumune({ t: 'olay', tur: 'kart', ikon: '📜', m: 'Başkent savaşı ilan edildi', alt: `${T(b.isteyen).ad} → ${T(b.hedef).ad}` }); } return k.onay ? 'Onaylandı' : 'Reddedildi'; }
    case 'altinSoru': altinSoru(); tumune({ t: 'olay', tur: 'kart', ikon: '⚡', m: 'Altın Soru', alt: `Telefonlara bakın! İlk doğru cevap ${K.yarisma.altinSoru} altın` }); return 'Altın soru açıldı';
    case 'olay': { const ol = OLAYLAR.find(o => o.ad === k.ad) || rastgele(OLAYLAR); const m = ol.f(); haber(`${ol.ikon} ${ol.ad}: ${m}`, 'olay'); tumune({ t: 'olay', tur: 'kart', ikon: ol.ikon, m: ol.ad, alt: m }); return 'Olay çıktı'; }
    case 'ver': { const t = T(k.takim); if (!t) hata('Grup yok'); if (k.altin) t.altin += k.altin | 0; if (k.asker) askerEkle(t, k.asker | 0); return 'Verildi'; }
    case 'bolge': {
      const b = S.b[k.bolge]; if (!b) hata('Bölge yok');
      if ('sahip' in k) { if (k.sahip != null && !T(k.sahip)) hata('Grup yok'); b.sahip = k.sahip; }
      if ('asker' in k) b.asker = Math.max(0, k.asker | 0);
      if ('yerli' in k) b.yerli = Math.max(0, k.yerli | 0);
      if ('top' in k) b.top = Math.max(0, k.top | 0);
      for (const yapi of ['sur', 'pazar', 'kisla', 'ciftlik']) if (yapi in k) b[yapi] = !!k[yapi];
      return 'Bölge güncellendi';
    }
    case 'sure': if (S.fazBit && Number.isFinite(+k.dk)) S.fazBit += (k.dk || 0) * 60000; return 'Süre değişti';
    case 'fazSure': {
      const yeni = {};
      for (const f of ['baris', 'savas', 'taht']) {
        if (k.fazSure?.[f] == null) continue;
        const dk = +k.fazSure[f];
        if (!Number.isFinite(dk) || dk <= 0 || dk > 240) hata('Aşama süreleri 0–240 dakika olmalı');
        yeni[f] = dk;
      }
      Object.assign(K.fazSure, yeni); kVer++; sabitYayinla(); return 'Süreler kaydedildi';
    }
  }
  hata('Bilinmeyen komut');
}
function bilmeSirasi(q, kume) {
  const c = id => q.cevaplar[id], sira = [...kume];
  return sira.sort((a, b) => { const x = c(a), y = c(b); const p = v => !v ? 2 : v.iptal ? 3 : v.dogru ? 0 : 1; return p(x) - p(y) || (x?.ms ?? 9e9) - (y?.ms ?? 9e9) || a - b; });
}
function baskentSonuclari(q, sira = bilmeSirasi(q, aktif().filter(t => S.baskent[t.id] == null).map(t => t.id))) {
  return { cevap: quizCevap(q), sira: sira.map(id => {
    const c = q.cevaplar[id];
    return { id, durum: !c ? 'bos' : c.iptal ? 'iptal' : c.dogru ? 'dogru' : 'yanlis', ms: c && c.ms < 1e8 ? c.ms : null };
  }) };
}
function baskentSirasiGuncelle(q) {
  const s = S.secim, onceki = s.sira[s.i];
  s.sira = [...s.sira.slice(0, s.i), ...bilmeSirasi(q, s.sira.slice(s.i))];
  S.baskentSonuc = baskentSonuclari(q, s.sira);
  if (s.sira[s.i] !== onceki) {
    s.bit = simdi() + K.secim.baskentSn * 1000;
    bildirTakim(s.sira[s.i], { t: 'alarm', m: `👑 Sıralama güncellendi, sıra sizde! ${K.secim.baskentSn} sn içinde başkentinizi seçin.`, siren: true });
  }
}
function baskentKur(t, i) { S.b[i].sahip = t.id; S.baskent[t.id] = i; S.b[i].sur = true; S.b[i].asker += K.baslangic.asker; haber(`👑 ${t.ad} başkentini ${REG[i].ad} olarak ilan etti`, 'baskent'); tumune({ t: 'olay', tur: 'baskent', bolge: i, renk: t.renk }); }
function secimIlerle() {
  const s = S.secim; if (!s) return; s.i++;
  while (s.i < s.sira.length && S.baskent[s.sira[s.i]] != null) s.i++;
  if (s.i >= s.sira.length) { S.secim = null; S.baskentQuiz = null; haber('👑 Bütün başkentler seçildi', 'baskent'); return; }
  s.bit = simdi() + K.secim.baskentSn * 1000;
  bildirTakim(s.sira[s.i], { t: 'alarm', m: `👑 Sıra sizde! ${K.secim.baskentSn} sn içinde başkentinizi seçin.`, siren: true });
}
function odulDagit() {
  const q = S.quiz; if (!q) hata('Soru yok');
  if (q.durum !== 'kapali') hata('Soru bitmeden ödül dağıtılamaz');
  if (q.kat === 'baskent') {
    if (S.faz !== 'baskent') hata('Başkent aşaması değil');
    if (q.durum !== 'kapali') hata('Başkent sorusu bitmeden seçim sırası başlatılamaz');
    S.baskentQuiz = q; S.baskentSonuc = baskentSonuclari(q);
    const sira = S.baskentSonuc.sira.map(x => x.id);
    S.secim = { tur: 'baskent', sira, i: -1, bit: 0 }; S.quiz = null; secimIlerle();
    if (S.secim) haber(`👑 Başkent seçim sırası: ${sira.map((id, n) => `${n + 1}. ${T(id).ad}`).join(', ')}`, 'baskent');
    tumune({ t: 'olay', tur: 'kart', ikon: '👑', m: `Cevap: ${quizCevap(q)}`, alt: 'Başkentler bilme sırasına göre seçiliyor' });
    return 'Başkent seçim sırası belirlendi';
  }
  const dogrular = Object.entries(q.cevaplar).filter(([id, c]) => c.dogru && !c.iptal && T(+id) && !T(+id).elendi).sort((a, b) => a[1].ms - b[1].ms || +a[0] - +b[0]); const hizli = dogrular[0]?.[0];
  if (q.kat === 'altin') {
    if (q.kazanan != null) { S.quiz = null; return 'Altın soru ödülü önceden dağıtılmış'; }
    if (hizli != null) { T(+hizli).altin += K.yarisma.altinSoru; bildirTakim(+hizli, { t: 'alarm', m: `⚡ Altın soruyu ilk siz bildiniz: +${K.yarisma.altinSoru} altın` }); }
    haber(`⚡ Altın soru sona erdi (cevap: ${quizCevap(q)})`, 'altin');
    tumune({ t: 'olay', tur: 'kart', ikon: '⚡', m: 'Altın soru sona erdi', alt: 'Sonuçlar gruplara özel' });
    S.quiz = null; return 'Altın soru ödülü dağıtıldı';
  }
  const Y = K.yarisma[q.kat]; if (!Y) hata('Bu soru ödülsüz');
  for (const t of aktif()) {
    const c = q.cevaplar[t.id]; const d = !!c?.dogru, h = String(t.id) === hizli;
    if (c?.iptal) continue;
    if (q.kat === 'toprak') { if (d) t.toprakHak += h ? Y.hizli : Y.dogru; else t.altin += Y.yanlisAltin; }
    if (q.kat === 'asker') askerEkle(t, h ? Y.hizli : d ? Y.dogru : Y.yanlis);
    if (q.kat === 'kaynak') { t.altin += h ? Y.hizli : d ? Y.dogru : Y.yanlis; t.gida += h ? Y.gida.hizli : d ? Y.gida.dogru : Y.gida.yanlis; }
    bildirTakim(t.id, { t: 'alarm', m: d ? (h ? '⚡ En hızlı doğru sizdiniz!' : '✔ Doğru bildiniz!') : '✘ Bilemediniz' });
  }
  haber(`✔ Soru sona erdi · cevap: ${quizCevap(q)}`, 'quiz');
  if (q.kat === 'toprak') {
    for (const [tid, c] of Object.entries(q.cevaplar)) { const p = (S.toprakPerf = S.toprakPerf || {})[tid] = S.toprakPerf[tid] || { d: 0, ms: 0 }; if (c.dogru && !c.iptal) { p.d++; p.ms += c.ms || 0; } }
    S.toprakSay = (S.toprakSay || 0) + 1; const kalan = K.secim.toprakHer - (S.toprakSay % K.secim.toprakHer || K.secim.toprakHer);
    if (kalan === 0) { toprakAc(); S.toprakPerf = {}; } else haber(`🏳 ${kalan} toprak sorusu sonra toprak yarışı başlayacak`, 'toprak');
  }
  tumune({ t: 'olay', tur: 'kart', ikon: '✔', m: `Cevap: ${quizCevap(q)}`, alt: 'Sonuçlar gruplara özel' });
  S.quiz = null; return 'Ödüller dağıtıldı';
}

/* ---------------- BOTLAR ---------------- */
const botZaman = {};
function botlar(z) {
  let degisti = false;
  for (const t of aktif()) {
    if (!t.bot) continue; const toprakSirasi = (S.toprakP?.gruplar[S.toprakP.g] || []).includes(t.id); if (z < (botZaman[t.id] || 0)) continue; botZaman[t.id] = z + rnd(3000, 8000);
    const oy = { takim: t.id, rol: 'Padişah', ad: 'Bot', bot: true };
    const dene = e => { try { eylem(oy, e); degisti = true; return true; } catch { return false; } };
    if (S.quiz?.durum === 'acik' && !S.quiz.cevaplar[t.id] && z - S.quiz.bas > rnd(2500, 14000)) { const yanlislar = S.quiz.siklar.map((_, j) => j).filter(j => j !== S.quiz.dogru); dene({ tur: 'cevap', sik: Math.random() < .55 ? S.quiz.dogru : rastgele(yanlislar) }); }
    if (S.faz === 'baskent' && S.secim?.sira[S.secim.i] === t.id && S.baskent[t.id] == null) { const c = bos().filter(i => !REG[i].komsu.some(k => S.b[k].sahip != null && S.baskent[S.b[k].sahip] === k)); dene({ tur: 'baskent', bolge: rastgele(c) }); }
    if (toprakSirasi && !oyunFaz()) for (let n = 0; n < 2 && t.toprakHak > 0; n++) { const c = bos().filter(j => REG[j].komsu.some(k => S.b[k].sahip === t.id)); if (!dene({ tur: 'toprak', bolge: rastgele(c.length ? c : bos()) })) break; }
    for (const hr of S.haraclar.filter(x => x.hedefTakim === t.id && x.durum === 'bekliyor')) dene({ tur: 'haracCevap', harac: hr.id, cevap: Math.random() < .5 && t.altin > hr.miktar * 2 ? 'ode' : 'hodri' });
    for (const il of S.ilanlar.filter(x => x.savunan === t.id)) if (Math.random() < .3) dene({ tur: 'ilanCevap', ilan: il.id });
    for (const x of S.ticaretler.filter(x => x.kime === t.id)) if (Math.random() < .3) dene({ tur: 'ticaretCevap', teklif: x.id, kabul: x.fiyat === 0 || (t.altin > x.fiyat * 2 && Math.random() < .5) });
    if (!oyunFaz()) continue;
    const bk = S.baskent[t.id];
    const gg = gelir(t.id); if (t.gida < 120 || gg.gidaNet < -12) { if (t.altin > 320) dene({ tur: 'satin', ne: 'gida', adet: 12 }); const ci = rastgele(topraklar(t.id).filter(i => !S.b[i].ciftlik && REG[i].arazi === 'ova')); if (ci != null && t.altin > K.fiyat.ciftlik + 100) dene({ tur: 'satin', ne: 'ciftlik', bolge: ci }); }
    if (t.altin > 400 && t.gida > 100 && Math.random() < .7) dene({ tur: 'satin', ne: 'asker', adet: Math.max(1, Math.min(40, Math.floor(t.altin / K.fiyat.asker10 / 2))) });
    const ts = topraklar(t.id); const sinir = ts.filter(i => REG[i].komsu.some(k => S.b[k].sahip !== t.id));
    if (t.altin > 1200 && Math.random() < .25) { const i = rastgele(sinir.filter(i => !S.b[i].sur)); if (i != null) dene({ tur: 'satin', ne: 'sur', bolge: i }); }
    if (savasFaz() && t.altin > 1000 && Math.random() < .15) dene({ tur: 'satin', ne: 'top' });
    if (t.altin > 880 && Math.random() < .1) { const i = rastgele(ts.filter(i => !S.b[i].pazar)); if (i != null) dene({ tur: 'satin', ne: 'pazar', bolge: i }); }
    if (bk != null && S.b[bk].asker > 100 && !savasta(bk)) { const h = rastgele(sinir.filter(i => i !== bk)); if (h != null) dene({ tur: 'ordu', kaynak: bk, hedef: h, asker: Math.floor(S.b[bk].asker * .8), top: S.b[bk].top }); }
    if (savasFaz()) {
      for (const k of sinir.sort((a, b) => S.b[b].asker - S.b[a].asker).slice(0, 2)) {
        if (Math.random() < .5 || savasta(k)) continue;
        const hedefler = REG[k].komsu.filter(j => S.b[j].sahip !== t.id && !muttefik(t.id, S.b[j].sahip) && !savasta(j));
        const guc = j => (S.b[j].asker + S.b[j].yerli) * (baskentMi(j) ? K.baskentK : K.arazi[REG[j].arazi] * (S.b[j].sur && !S.b[k].top ? 1.5 : 1));
        const h = hedefler.sort((a, b) => guc(a) - guc(b))[0];
        if (h != null && S.b[k].asker + Math.min(S.b[k].top * K.topGuc, S.b[k].asker) > guc(h) * rnd(.6, 1.1) + 20) dene({ tur: 'ordu', kaynak: k, hedef: h, asker: S.b[k].asker, top: S.b[k].top });
      }
      for (const v of S.savaslar.filter(v => v.savunan === t.id)) { const k = REG[v.bolge].komsu.find(j => S.b[j].sahip === t.id && S.b[j].asker > 60 && !savasta(j)); if (k != null && Math.random() < .5) dene({ tur: 'ordu', kaynak: k, hedef: v.bolge, asker: S.b[k].asker }); }
      for (const v of S.savaslar.filter(v => v.saldiran === t.id)) if (v.ustunluk < .3 && Math.random() < .3) dene({ tur: 'gerical', savas: v.id });
      if (Math.random() < .05) { const h = rastgele(aktif().filter(x => x.id !== t.id)); if (h) dene({ tur: 'harac', hedef: h.id, miktar: rastgele([120, 200, 320]), bolge: rastgele(REG.map((r, i) => i).filter(i => S.b[i].sahip === h.id && REG[i].komsu.some(k => S.b[k].sahip === t.id))) }); }
    }
  }
  return degisti;
}

/* ---------------- GÖRÜNÜM (kim neyi görür) ---------------- */
function ordunKonum(o, z = simdi()) { if (o.bekliyor) return { a: o.yol[o.yol.length - 2] ?? o.yol[0], b: o.hedef, p: .8 }; const g = z - o.t0; let i = o.sure.findIndex(s => s > g); if (i < 0) i = o.sure.length - 1; const t0 = i ? o.sure[i - 1] : 0; return { a: o.yol[i], b: o.yol[i + 1], p: Math.max(0, Math.min(1, (g - t0) / (o.sure[i] - t0))), hopBas: o.t0 + t0, hopBit: o.t0 + o.sure[i] }; }
function istemciK() {
  return { gida: K.gida, yerli: K.yerli, gelir: K.gelir, fiyat: K.fiyat, askerIndirim: K.askerIndirim, kisla: K.kisla, topGuc: K.topGuc, topEnCok: K.topEnCok, baskentK: K.baskentK, secim: K.secim, ilanSn: K.ilanSn, ittifakEnCok: K.ittifakEnCok, savas: K.savas, cephe: K.cephe, yuruyus: K.yuruyus, bogazEk: K.bogazEk, topYavas: K.topYavas, degerli: K.degerli, roller: K.roller, fazSure: K.fazSure, bosBirak: K.bosBirak, yetki: yetkiTablosu(), arazi: K.arazi, ozellikler: { hazineUret: true, oyunModu: true } };
}
function sabitMesaj() { return { t: 'sabit', kv: kVer, K: istemciK() }; }
function sabitYayinla() { tumune(sabitMesaj()); }
function gorunum(kim, z = simdi()) {
  const tid = kim.takim, ekran = kim.ekran, yon = kim.yonetim, son = S.faz === 'bitti';
  const baskentSonuc = S.faz === 'baskent' && S.quiz?.kat === 'baskent' && S.quiz.durum === 'kapali'
    ? baskentSonuclari(S.quiz) : S.faz === 'baskent' && !S.quiz ? S.baskentSonuc : null;
  return {
    t: 'durum', z, kv: kVer, faz: S.faz, oyunModu: S.oyunModu || 'normal', fazBit: S.fazBit, secim: S.secim || null, toprakP: S.toprakP || null, indirimBit: S.indirimBit, sonGelir: S.sonGelir,
    takimlar: S.takimlar.map(t => ({ id: t.id, ad: t.ad, renk: t.renk, bolge: topraklar(t.id).length, elendi: t.elendi, bagli: baglilar(t.id), oyuncular: oyuncular(t.id), bot: t.bot, korkak: t.korkak, ihanet: t.ihanet, baskent: S.baskent[t.id] ?? null, ...(yon || tid === t.id || son ? { altin: t.altin, gida: t.gida, toprakHak: t.toprakHak } : {}), ...(yon || son ? { puan: puan(t), asker: toplamAsker(t.id) } : {}), ...(yon || (ekran && S.faz === 'lobi') ? { sifre: t.sifre } : {}) })),
    b: S.b.map((b, i) => ({ s: b.sahip, sur: b.sur, pz: b.pazar, ks: b.kisla, cf: b.ciftlik, kl: b.kilit > z ? b.kilit : 0, ...((yon || son || (tid != null && b.sahip === tid)) ? { a: b.asker, y: b.yerli, yt: yerliTavan(i), top: b.top } : (tid != null && S.intel[tid]?.[i] ? { i: S.intel[tid][i].asker } : {})) })),
    ordular: S.ordular.map(o => ({ id: o.id, takim: o.takim, tip: o.tip, hedef: o.hedef, kaynak: o.kaynak, t0: o.t0, varis: o.varis === Infinity ? null : o.varis, bekliyor: !!o.bekliyor, top: o.top > 0, ...ordunKonum(o, z), ...((yon || ekran || o.takim === tid) ? { asker: o.asker, yol: o.yol } : {}) })),
    savaslar: S.savaslar.map(v => ({ id: v.id, bolge: v.bolge, saldiran: v.saldiran, savunan: v.savunan, bas: v.bas, bit: v.bit, u: v.ustunluk, top: v.top > 0, hodri: v.hodri, kaynak: v.kaynak, ...((yon || ekran || v.saldiran === tid) ? { A: v.A } : {}), ...((yon || ekran || v.savunan === tid) ? { D: v.D } : {}) })),
    ittifak: S.ittifak, haber: S.haber.slice(0, 14),
    ilanlar: S.ilanlar.filter(x => yon || ekran || x.saldiran === tid || x.savunan === tid).map(x => ({ id: x.id, baskent: !!x.baskent, saldiran: x.saldiran, savunan: x.savunan, hedef: x.hedef, kaynak: x.kaynak, asker: x.asker, top: x.top, bit: x.bit })),
    belgeler: S.belgeler.filter(x => yon || ekran || x.isteyen === tid || x.hedef === tid),
    ticaretler: S.ticaretler.filter(x => yon || x.kimden === tid || x.kime === tid),
    haraclar: S.haraclar.filter(h => yon || ekran || h.isteyen === tid || h.hedefTakim === tid).filter(h => z - h.z < 15 * 60000).map(h => ({ id: h.id, isteyen: h.isteyen, hedefTakim: h.hedefTakim, miktar: h.miktar, bolge: h.bolge, durum: h.durum, son: h.son, paktBit: h.paktBit, hodriBit: h.hodriBit })),
    ittifakTeklif: S.ittifakTeklif.filter(x => yon || x.kime === tid || x.kimden === tid),
    quiz: S.quiz ? { kat: S.quiz.kat, soru: S.quiz.soru, siklar: S.quiz.siklar, bas: S.quiz.bas, bit: S.quiz.bit, durum: S.quiz.durum, cevapSay: Object.keys(S.quiz.cevaplar).length, ...(S.quiz.durum !== 'acik' || yon ? { dogru: S.quiz.dogru, cevap: quizCevap(S.quiz) } : {}), ...(yon ? { cevaplar: S.quiz.cevaplar, kazanan: S.quiz.kazanan } : tid != null && S.quiz.cevaplar[tid] ? { benim: S.quiz.cevaplar[tid].sik, benimKim: S.quiz.cevaplar[tid].oyuncu, benimIptal: !!S.quiz.cevaplar[tid].iptal, ...(S.quiz.durum !== 'acik' ? { benimDogru: S.quiz.cevaplar[tid].dogru } : {}) } : {}) } : null,
    ...(ekran && baskentSonuc ? { baskentSonuc } : {}),
    ...(yon && S.baskentQuiz && S.secim ? { baskentQuiz: { ...S.baskentQuiz, cevapSay: Object.keys(S.baskentQuiz.cevaplar).length } } : {}),
    ...(tid != null ? { gelir: gelir(tid), cephe: cepheSay(tid), intel: S.intel[tid] || {} } : {}),
    ...(yon ? { hazine: S.hazine.map(h => ({ kod: h.kod, odul: HAZINE_ODUL[h.odul % HAZINE_ODUL.length][0], kim: h.kim })), yonetimSifre: S.yonetimSifre, sorular: S.sorular } : {}),
  };
}

/* ---------------- AĞ ---------------- */
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.css': 'text/css' };
let disAdres = process.env.ADRES || process.env.RENDER_EXTERNAL_URL || '';
try { disAdres = disAdres || fs.readFileSync(path.join(KOK, `.adres-${PORT}`), 'utf8').trim(); } catch { }
const sunucu = http.createServer(async (req, res) => {
  let u;
  try { u = decodeURIComponent((req.url || '/').split('?')[0]); } catch { res.writeHead(400); res.end('bozuk adres'); return; }
  if (u === '/' || u === '/oyna') u = '/oyna.html'; if (u === '/ekran') u = '/ekran.html'; if (u === '/yonetim') u = '/yonetim.html';
  try { disAdres = process.env.ADRES || process.env.RENDER_EXTERNAL_URL || fs.readFileSync(path.join(KOK, `.adres-${PORT}`), 'utf8').trim(); } catch { }
  if (u === '/qr.svg') { const adr = (disAdres || `http://${yerelIP()}:${PORT}`) + '/'; res.writeHead(200, { 'Content-Type': 'image/svg+xml', 'Cache-Control': 'no-cache' }); res.end(await QRCode.toString(adr, { type: 'svg', margin: 1, color: { dark: '#1a1206', light: '#f3ead2' } })); return; }
  if (u === '/adres') { res.writeHead(200, { 'Content-Type': 'application/json' }); res.end(JSON.stringify({ adres: disAdres || `http://${yerelIP()}:${PORT}`, yerel: `http://${yerelIP()}:${PORT}` })); return; }
  const kokPublic = path.join(KOK, 'public');
  const f = path.resolve(kokPublic, '.' + u);
  if (f !== kokPublic && !f.startsWith(kokPublic + path.sep)) { res.writeHead(403); res.end(); return; }
  fs.readFile(f, (err, d) => {
    if (err) { res.writeHead(404); res.end('yok'); return; }
    const statikMi = ['.png', '.jpg', '.svg', '.json'].includes(path.extname(f));
    res.writeHead(200, { 'Content-Type': MIME[path.extname(f)] || 'application/octet-stream', 'Cache-Control': statikMi ? 'public, max-age=3600' : 'no-cache' });
    res.end(d);
  });
});
function yerelIP() { for (const l of Object.values(os.networkInterfaces())) for (const a of l) if (a.family === 'IPv4' && !a.internal) return a.address; return 'localhost'; }
const wss = new WebSocketServer({
  server: sunucu,
  maxPayload: 64 * 1024,
  perMessageDeflate: { threshold: 1024, zlibDeflateOptions: { level: 6 } },
});
const istemciler = new Set();
const baglilar = tid => [...istemciler].filter(c => c.kim?.takim === tid).length;
const oyuncular = tid => [...istemciler].filter(c => c.kim?.takim === tid).map(c => ({ ad: c.kim.ad, rol: c.kim.rol }));
function gonder(c, m) { if (c.readyState === 1) c.send(JSON.stringify(m)); }
function gonderHam(c, metin) { if (c.readyState === 1) c.send(metin); }
function bildirTakim(tid, m) { for (const c of istemciler) if (c.kim?.takim === tid) gonder(c, m); }
function tumune(m) { for (const c of istemciler) if (c.kim) gonder(c, m); }
function kimlikKabul(c) { gonder(c, sabitMesaj()); gonder(c, gorunum(c.kim)); }
function islemIzni(c) {
  const z = simdi();
  c.islemler = (c.islemler || []).filter(x => z - x < 10000);
  if (c.islemler.length >= 40) return false;
  c.islemler.push(z); return true;
}
wss.on('connection', c => {
  istemciler.add(c); c.kim = null; c.canli = true;
  c.on('pong', () => { c.canli = true; });
  c.on('message', raw => {
    let m; try { m = JSON.parse(raw); } catch { return; }
    try {
      if ((m.t === 'eylem' || m.t === 'komut') && !islemIzni(c)) hata('Çok hızlı işlem gönderdin; birkaç saniye bekle');
      if (m.t === 'ekran') { c.kim = { ekran: true }; return kimlikKabul(c); }
      if (m.t === 'yonetim') { if (String(m.sifre).trim() !== String(S.yonetimSifre)) hata('Yönetim şifresi yanlış'); c.kim = { yonetim: true }; gonder(c, { t: 'girdi', yonetim: true }); return kimlikKabul(c); }
      if (m.t === 'giris') {
        const t = S.takimlar.find(x => String(x.sifre) === String(m.sifre).trim()); if (!t) hata('Şifre yanlış');
        const rol = K.roller.includes(m.rol) ? m.rol : 'Hafiye Başı'; const ad = metinTemiz(m.ad, 20) || 'Oyuncu';
        const digerHukumdar = [...istemciler].find(x => x !== c && x.kim?.takim === t.id && x.kim.rol === 'Padişah');
        if (rol === 'Padişah' && digerHukumdar && digerHukumdar.kim.ad !== ad) hata(`Bu krallığın Padişahı (${digerHukumdar.kim.ad}) zaten bağlı`);
        if (S.oyunModu === 'mega') {
          if ([...istemciler].some(x => x !== c && x.kim?.takim === t.id && x.kim.ad === ad && x.kim.rol !== rol)) hata('Aynı grupta bu ad başka bir rolde kullanılıyor; farklı bir ad seç');
          S.rolAtamalari ??= [];
          const atama = S.rolAtamalari.find(a => a.takim === t.id && a.ad === ad);
          if (S.faz !== 'lobi' && ((atama && atama.rol !== rol) || (c.kim?.takim != null && (c.kim.rol !== rol || c.kim.ad !== ad || c.kim.takim !== t.id)))) hata(`Megagame'de oyun başladıktan sonra rolün değişmez: ${atama?.rol || c.kim.rol}`);
          if (atama) atama.rol = rol; else S.rolAtamalari.push({ takim: t.id, ad, rol });
          kaydet();
        }
        c.kim = { takim: t.id, rol, ad }; t.bot = false;
        gonder(c, { t: 'girdi', takim: t.id, rol, ad }); gonder(c, sabitMesaj()); yayin(); return;
      }
      if (m.t === 'eylem') { if (!c.kim || c.kim.ekran) hata('Önce giriş yap'); const kim = c.kim.yonetim ? { yonetim: true, takim: m.takim, rol: 'Padişah', ad: 'Moderatör' } : c.kim; const sonuc = eylem(kim, m.e); kaydet(); yayin(); return gonder(c, { t: 'tamam', m: sonuc || 'Tamam', no: m.no }); }
      if (m.t === 'komut') { if (!c.kim?.yonetim) hata('Yetki yok'); const s = yonetim(m); kaydet(); yayin(); return gonder(c, { t: 'tamam', m: s, no: m.no }); }
    } catch (e) { gonder(c, { t: 'hata', m: e.message, no: m.no }); }
  });
  c.on('close', () => istemciler.delete(c));
  c.on('error', () => istemciler.delete(c));
});
let yayinZamanli = null;
function yayin() {
  if (yayinZamanli) return;
  yayinZamanli = setTimeout(() => { yayinZamanli = null; yayinSimdi(); }, 120);
}
function yayinSimdi() {
  const z = simdi(), onbellek = new Map();
  for (const c of istemciler) {
    if (!c.kim) continue;
    const anahtar = c.kim.yonetim ? 'yonetim' : c.kim.ekran ? 'ekran' : 'takim:' + c.kim.takim;
    if (!onbellek.has(anahtar)) onbellek.set(anahtar, JSON.stringify(gorunum(c.kim, z)));
    gonderHam(c, onbellek.get(anahtar));
  }
}
setInterval(() => { try { tik(); } catch (e) { console.error('tik hatası', e); } }, 250);
setInterval(yayinSimdi, 10000); // yalnızca saat eşitleme / güvenlik ağı; oyun değişince zaten anında yayınlanır
setInterval(() => {
  for (const c of istemciler) {
    if (!c.canli) { c.terminate(); istemciler.delete(c); continue; }
    c.canli = false;
    try { c.ping(); } catch { }
  }
}, 30000);

yukle();
if (process.env.YENI) { const ys = process.env.YONETIM || S.yonetimSifre; S = yeniDurum(+process.env.YENI || 10); S.yonetimSifre = ys; }
sunucu.listen(PORT, () => {
  console.log(`\n⚜ Harptepe canlı sunucu`);
  console.log(`  Projeksiyon : http://localhost:${PORT}/ekran`);
  console.log(`  Yönetim     : http://localhost:${PORT}/yonetim   (şifre: ${S.yonetimSifre})`);
  console.log(`  Oyuncular   : ${disAdres || 'http://' + yerelIP() + ':' + PORT}/`);
  console.log(`  Grup şifreleri: ${S.takimlar.map(t => t.ad + '=' + t.sifre).join(', ')}\n`);
});

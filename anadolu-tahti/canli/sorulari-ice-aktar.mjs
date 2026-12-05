// Soru bankası içe aktarıcısı.
// Kök dizindeki üç txt dosyasını okur, "ok" işaretli soruları (Çıtır'da hepsi) alır,
// cevap anahtarıyla eşleştirir ve sorular.json üretir.
// Kullanım: node sorulari-ice-aktar.mjs
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const kok = path.dirname(fileURLToPath(import.meta.url));
const kokdizin = path.join(kok, '..', '..');
const HARF = { A: 0, B: 1, C: 2, D: 3 };

const KAYNAKLAR = [
  { dosya: 'sorular-Şemsiyye Soruları — Mantık (1).txt', ad: 'Şemsiyye (Mantık)', sadeceOk: true },
  { dosya: 'sorular-Usûl Soruları — Mirkât (Kitap ve Sünnet).txt', ad: 'Mirkât (Usûl)', sadeceOk: true },
  { dosya: 'sorular-Genel Kültür Soruları — Çıtır.txt', ad: 'Çıtır (Genel Kültür)', sadeceOk: false },
];

// Cevap anahtarı tabloları: alanlar \r ile ayrılmış, dosyada birden çok "No" başlıklı tablo olabilir.
function anahtariCoz(blob, sutun) {
  const alan = blob.split('\r').map(x => x.trim()).filter(Boolean);
  const cevaplar = new Map();
  const hatalar = [];
  let i = 0, sonNo = 0;
  while (i < alan.length) {
    if (alan[i] === 'No') { i += sutun; continue; } // tablo başlığı: No, Cevap, [Doğru şık,] Kaynak/Bölüm
    const no = +alan[i], harf = alan[i + 1];
    if (Number.isInteger(no) && String(no) === alan[i] && /^[ABCD]$/.test(harf || '')) {
      if (no !== sonNo + 1) hatalar.push(`anahtar sırası bozuk: ${sonNo} sonrası ${no}`);
      sonNo = no;
      cevaplar.set(no, { harf, dogruMetin: sutun === 4 ? alan[i + 2] : null });
      i += sutun;
    } else i++;
  }
  return { cevaplar, hatalar };
}

function dosyayiOku(cfg) {
  const yol = path.join(kokdizin, cfg.dosya);
  const metin = fs.readFileSync(yol, 'utf8').replace(/^﻿/, '');
  const satirlar = metin.split('\n').map(x => x.replace(/\r$/, ''));
  const anahtarBas = satirlar.findIndex(x => x.trim() === 'Cevap Anahtarı');
  if (anahtarBas < 0) throw new Error(`${cfg.ad}: cevap anahtarı bulunamadı`);
  const sutun = cfg.dosya.includes('Çıtır') ? 4 : 3;
  const { cevaplar, hatalar } = anahtariCoz(satirlar.slice(anahtarBas + 1).join('\r'), sutun);

  const sorular = [];
  let isinma = false, sonNo = 0, aktif = null;
  for (const satir of satirlar.slice(0, anahtarBas)) {
    const t = satir.trim();
    if (!t) continue;
    if (t === 'Isınma') { isinma = true; continue; }
    const numarali = t.match(/^(?:ok\s*)?(\d+)\.\s*(.+)$/);
    if (numarali) {
      const n = +numarali[1];
      if (n <= sonNo) { isinma = false; aktif = null; continue; } // geriye dönük numara: "1. Makale" gibi başlık
      sonNo = n;
      const okIsaretli = cfg.sadeceOk ? /^ok/.test(t) : true;
      if (okIsaretli) {
        aktif = { no: n, metin: numarali[2].trim(), isinma, siklar: [] };
        sorular.push(aktif);
      } else aktif = null;
      continue;
    }
    const sik = t.match(/^•\s*([A-D])\)\s*(.+)$/);
    if (sik) { if (aktif) aktif.siklar.push(sik[2].trim()); continue; }
    // Ne soru ne şık olan dolu satır: bölüm başlığı (Kitap, Siyer...) — ısınma biter
    if (!t.startsWith('•')) { isinma = false; aktif = null; }
  }
  return { cfg, sorular, cevaplar, hatalar, atlanan: [] };
}

// Kaynak dosyadaki cevap anahtarının içerik bilgisiyle doğrulanmış hataları.
// (dosya adı → soru no → doğru harf; gerekçeler aktarım raporunda yazılır)
const DUZELTMELER = {
  'sorular-Şemsiyye Soruları — Mantık (1).txt': {
    1: 'A', // Şemsiyye mantık kitabıdır, usul değil
    2: 'B', // Müellif Necmeddin Ömer b. Ali el-Kâtibi; Fahreddin er-Râzî değil
    3: 'A', // Lafzın delâleti üç kısımdır: mutâbakî, tazammunî, iltizâmî
  },
  'sorular-Usûl Soruları — Mirkât (Kitap ve Sünnet).txt': {
    9: 'A', // Vukûf itibariyle taksim zâhir/nas/müfesser/muhkemdir; ibare-işare-delâlet-iktizâ ayrı itibarın (delâlet) kısımlarıdır
  },
};

const rapor = [];
const banka = { baskent: [], toprak: [], asker: [], kaynak: [], altin: [] };
const kuyruklar = [];
let toplam = 0, atlananToplam = 0;

for (const kaynak of KAYNAKLAR.map(dosyayiOku)) {
  rapor.push(...kaynak.hatalar.map(h => `  ⚠ ${kaynak.cfg.ad}: ${h}`));
  const alinan = [];
  for (const q of kaynak.sorular) {
    const cevap = kaynak.cevaplar.get(q.no);
    if (!cevap) { kaynak.atlanan.push([q.no, 'cevap anahtarında yok']); continue; }
    const duzeltme = DUZELTMELER[kaynak.cfg.dosya]?.[q.no];
    if (duzeltme && duzeltme !== cevap.harf) {
      rapor.push(`  ✎ ${kaynak.cfg.ad} s${q.no}: anahtar ${cevap.harf} → ${duzeltme} olarak düzeltildi`);
      cevap.harf = duzeltme;
    }
    const metin = q.metin.replace(/\[KT\]\s*/g, '').replace(/\s{2,}/g, ' ').trim();
    if (q.siklar.length !== 4) { kaynak.atlanan.push([q.no, `${q.siklar.length} şık var (4 gerekli)`]); continue; }
    if (new Set(q.siklar).size !== 4) { kaynak.atlanan.push([q.no, 'şıklar birbirinin aynısı']); continue; }
    if (metin.length > 270) { kaynak.atlanan.push([q.no, `soru çok uzun (${metin.length}>270)`]); continue; }
    const uzunSik = q.siklar.find(x => x.length > 90);
    if (uzunSik) rapor.push(`  ⚠ uzun şık (${uzunSik.length} kr): ${kaynak.cfg.ad} s${q.no}`);
    // Çıtır'da doğru şık metniyle çapraz doğrulama
    if (cevap.dogruMetin) {
      const secilen = q.siklar[HARF[cevap.harf]];
      if (!secilen.includes(cevap.dogruMetin.slice(0, 12)) && !cevap.dogruMetin.includes(secilen.slice(0, 12))) {
        kaynak.atlanan.push([q.no, `anahtar metni uyuşmuyor: "${cevap.dogruMetin}" ≠ "${secilen}"`]);
        continue;
      }
    }
    alinan.push({ kayit: { s: metin, sik: q.siklar, d: HARF[cevap.harf] }, isinma: q.isinma, no: q.no });
  }
  const isinmalar = alinan.filter(x => x.isinma);
  rapor.push(`${kaynak.cfg.ad}: ${alinan.length} soru alındı (${isinmalar.length} ısınma), ${kaynak.atlanan.length} atlandı`);
  for (const [no, sebep] of kaynak.atlanan) rapor.push(`  ✘ s${no}: ${sebep}`);
  toplam += alinan.length; atlananToplam += kaynak.atlanan.length;
  banka.baskent.push(...isinmalar.map(x => x.kayit));
  kuyruklar.push(...alinan.filter(x => !x.isinma).map(x => ({ ...x.kayit, kaynak: kaynak.cfg.ad })));
}

// Kaynakları harmanlayıp kategorilere nöbetleşe dağıt: her kategori her kaynaktan dengeli alsın.
// Kaynak sırası sabit tur ile döner; böylece ardışık sorular farklı derslerden gelir.
const kategoriler = ['toprak', 'asker', 'kaynak', 'altin'];
const kaynakGruplari = {};
for (const q of kuyruklar) (kaynakGruplari[q.kaynak] ??= []).push(q);
const sirali = Object.values(kaynakGruplari).map(g => [...g]);
let ki = 0;
while (sirali.some(g => g.length)) {
  for (const grup of sirali) {
    if (!grup.length) continue;
    const { kaynak, ...kayit } = grup.shift();
    banka[kategoriler[ki % kategoriler.length]].push(kayit);
    ki++;
  }
}

fs.writeFileSync(path.join(kok, 'sorular.json'), JSON.stringify(banka, null, 1) + '\n');

console.log('— Soru aktarım raporu —');
console.log(rapor.join('\n'));
console.log(`\nToplam ${toplam} soru alındı, ${atlananToplam} soru atlandı.`);
for (const k of ['baskent', ...kategoriler]) console.log(`  ${k}: ${banka[k].length} soru`);
const duz = Object.values(banka).flat();
console.log(`en uzun soru: ${Math.max(...duz.map(x => x.s.length))} karakter (sınır 270)`);
console.log(`en uzun şık: ${Math.max(...duz.flatMap(x => x.sik.map(s => s.length)))} karakter (sınır 90)`);
let hata = false;
for (const k of ['baskent', ...kategoriler]) if (!banka[k].length) { console.error(`HATA: ${k} havuzu boş!`); hata = true; }
if (hata) process.exit(1);
console.log('✔ sorular.json yazıldı');

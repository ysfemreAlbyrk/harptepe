// server.mjs savaş motorunun birebir kopyası (rastgelelik ortalama 1 alınır) + ekonomi özeti
const K = { arazi: { ova: 1, orman: 1.25, tepe: 1.4, dag: 5 / 3 }, savas: { min: 120, max: 300, tur: 10, oran: 1.1, tavan: 0.10 }, surK: 1.5, topK: 1.25 };
function savas(A, D, arazi = 'ova', sur = false, top = 0, opt = {}) {
  const k = { ...K.savas, ...opt };
  const dur = Math.max(k.min, Math.min(k.max, k.min + (A + D) / 100 * 30));
  const turSay = dur / k.tur, r = k.oran / turSay;
  const atkK = top > 0 ? K.topK : 1, defK = K.arazi[arazi] * (sur && !top ? K.surK : 1);
  for (let t = 1; t <= turSay; t++) {
    const sA = A * atkK, sD = D * defK;
    const kD = D > 0 ? Math.max(1, Math.min(D, Math.round(sA * r), Math.ceil(D * k.tavan))) : 0;
    const kA = A > 0 && sD > 0 ? Math.max(1, Math.min(A, Math.round(sD * r), Math.ceil(A * k.tavan))) : 0;
    A -= kA; D -= kD;
    if (A <= 0) return `KAYBETTİ (${t * 10} sn), savunan ${D} kaldı`;
    if (D <= 0) return `ALDI (${t * 10} sn), ${A} asker kaldı`;
  }
  return `SÜRE DOLDU (${dur} sn) → savunan kazanır · A=${A} D=${D}`;
}
const sen = [
  ['Sıradan il, ova, 20 yerli', 30, 20], ['', 60, 20], ['', 150, 20],
  ['Dağ ili, 25 yerli', 60, 25], ['', 150, 25],
  ['İl: 20 yerli + 30 ordu', 100, 50], ['', 200, 50], ['', 400, 50],
  ['Başkent ova: 40 yerli + 80 ordu', 200, 120], ['', 400, 120], ['', 800, 120],
  ['Başkent surlu ova 50+80 (top yok)', 400, 130, 'ova', true], ['', 400, 130, 'ova', true, 2],
];
console.log('=== ŞU ANKİ MOTOR ===');
for (const [ad, A, D, ar, sur, top] of sen) console.log((ad || '   ').padEnd(36), `A=${A} vs D=${D}`.padEnd(14), savas(A, D, ar, sur, top));
console.log('\n=== ÖNERİ: tavan %25, süre = 60 sn + (A+D)/100*20, en çok 240 ===');
for (const [ad, A, D, ar, sur, top] of sen) console.log((ad || '   ').padEnd(36), `A=${A} vs D=${D}`.padEnd(14), savas(A, D, ar, sur, top, { tavan: .25, min: 90, max: 240 }));

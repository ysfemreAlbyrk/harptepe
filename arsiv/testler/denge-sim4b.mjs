// server.mjs savaş motorunun birebir kopyası (rastgelelik ortalama 1 alınır) + ekonomi özeti
const K = { arazi: { ova: 1, orman: 1.25, tepe: 1.4, dag: 5 / 3 }, savas: { min: 90, max: 240, kisiBasina: 400, saniyeEk: 20, tur: 10, oran: 1.1, tavan: 0.25 }, surK: 1.5, topK: 1.25 };
function savas(A, D, arazi = 'ova', sur = false, top = 0, opt = {}) {
  const k = { ...K.savas, ...opt };
  const dur = Math.max(k.min, Math.min(k.max, k.min + (A + D) / k.kisiBasina * k.saniyeEk));
  const turSay = dur / k.tur, r = k.oran / turSay;
  const atkK = top > 0 ? K.topK : 1, defK = K.arazi[arazi] * (sur && !top ? K.surK : 1);
  const A0 = A, D0 = D;
  for (let t = 1; t <= turSay; t++) {
    const sA = A * atkK, sD = D * defK;
    const kD = D > 0 ? Math.max(1, Math.min(D, Math.round(sA * r), Math.ceil(D0 * k.tavan))) : 0;
    const kA = A > 0 && sD > 0 ? Math.max(1, Math.min(A, Math.round(sD * r), Math.ceil(A0 * k.tavan))) : 0;
    A -= kA; D -= kD;
    if (A <= 0) return `KAYBETTİ (${t * 10} sn), savunan ${D} kaldı`;
    if (D <= 0) return `ALDI (${t * 10} sn), ${A} asker kaldı`;
  }
  return `SÜRE DOLDU (${dur} sn) → savunan kazanır · A=${A} D=${D}`;
}
const sen = [
  ['Ova il, 80 yerli', 60, 80], ['', 120, 80], ['', 240, 80],
  ['Dağ il, 120 yerli', 120, 120], ['', 240, 120], ['', 400, 120],
  ['İl 80 yerli + 120 ordu', 200, 200], ['', 300, 200], ['', 500, 200],
  ['Başkent ova 160 yerli + 300 ordu', 400, 460], ['', 700, 460], ['', 1000, 460],
  ['Surlu başkent 200+300, top yok', 1000, 500, 'ova', true], ['', 1000, 500, 'ova', true, 2],
];
console.log('=== 4x SAYILAR, YENİ MOTOR ===');
for (const [ad, A, D, ar, sur, top] of sen) console.log((ad || '   ').padEnd(36), `A=${A} vs D=${D}`.padEnd(16), savas(A, D, ar, sur, top));

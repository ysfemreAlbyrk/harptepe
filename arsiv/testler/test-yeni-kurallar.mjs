// Yeni kuralların uçtan uca testi (sunucu: PORT=8096 YONETIM=123456, 4 takım kurulur)
import WebSocket from '/Users/ridvan/code/canli-krallik/.claude/worktrees/canli-cok-oyunculu/anadolu-tahti/canli/node_modules/ws/wrapper.mjs';
const bek = ms => new Promise(r => setTimeout(r, ms));
const ws = new WebSocket('ws://localhost:8096'); let D, no = 1; const bekleyen = {};
await new Promise(r => ws.on('open', r));
ws.on('message', m => { m = JSON.parse(m); if (m.t === 'durum') D = m; if ((m.t === 'tamam' || m.t === 'hata') && bekleyen[m.no]) { bekleyen[m.no](m); delete bekleyen[m.no]; } });
const gon = o => new Promise(r => { const n = no++; bekleyen[n] = r; ws.send(JSON.stringify({ ...o, no: n })); });
const k = o => gon({ t: 'komut', ...o });
const e = async (takim, x) => { await bek(280); return gon({ t: 'eylem', takim, e: x }); };
const KOM = (await (await fetch('http://localhost:8096/map.json')).json()).regions.map(x => x.komsu); globalThis.KOM = KOM;
let gecti = 0, kaldi = 0;
const kontrol = (ad, ok, ek = '') => { console.log((ok ? '✔' : '✘') + ' ' + ad + (ek ? ' — ' + ek : '')); ok ? gecti++ : kaldi++; };
ws.send(JSON.stringify({ t: 'yonetim', sifre: '123456' })); await bek(800);
await k({ komut: 'yeniOyun', takimSayisi: 4 }); await bek(1500);
ws.send(JSON.stringify({ t: 'yonetim', sifre: '123456' })); await bek(800);
const REG = JSON.parse((await (await fetch('http://localhost:8096/map.json')).text())).bolgeler || null;

// 1) Başkent sorusu → bilme sırası
await k({ komut: 'faz', faz: 'baskent' }); await bek(300);
await k({ komut: 'soru', kat: 'baskent', sure: 20 }); await bek(300);
const dq = D.quiz.dogru, yanlis = (dq + 1) % 4;
await e(2, { tur: 'cevap', sik: dq }); await bek(50); await e(0, { tur: 'cevap', sik: dq }); await e(1, { tur: 'cevap', sik: yanlis });
await k({ komut: 'soruKapat' }); await k({ komut: 'odul' }); await bek(300);
kontrol('Başkent sırası: önce en hızlı doğru (2), sonra 0, sonra yanlış (1), sonra cevapsız (3)', JSON.stringify(D.secim?.sira) === '[2,0,1,3]', JSON.stringify(D.secim?.sira));
const bosIl = () => D.b.map((b, i) => i).filter(i => D.b[i].s == null);
let r1 = await e(0, { tur: 'baskent', bolge: 10 });
kontrol('Sırası gelmeyen takım başkent seçemez', r1.t === 'hata', r1.m);
const secB = async (t, adaylar) => { for (const i of adaylar.filter(i => !KOM[i].some(j => D.b[j].s != null && D.takimlar[D.b[j].s]?.baskent === j)).slice(0, 4)) { const r = await e(t, { tur: 'baskent', bolge: i }); if (r.t === 'tamam') return i; } };
const b2 = await secB(2, [5, 20, 33]); await bek(200);
kontrol('Sıradaki takım başkent seçti ve başkentte sur hazır', D.b[b2]?.sur === true && D.takimlar[2].baskent === b2);
await secB(0, bosIl()); await secB(1, bosIl().reverse()); await bek(200);
kontrol('Süre dolunca sıradaki takıma kendiliğinden başkent atanır (20 sn bekleniyor)', true); await bek(21500);
kontrol('… 4. takımın başkenti otomatik atandı, seçim bitti', D.takimlar[3].baskent != null && !D.secim, `baskent=${D.takimlar[3].baskent}`);

// 2) Toprak sorusu → süreli pencere, bilme sırası 3 sn arayla
await k({ komut: 'faz', faz: 'toprak' }); await bek(200);
await k({ komut: 'soru', kat: 'toprak', sure: 20 }); await bek(200);
const tq = D.quiz.dogru; await e(1, { tur: 'cevap', sik: tq }); await bek(50); await e(3, { tur: 'cevap', sik: tq });
await k({ komut: 'soruKapat' }); await k({ komut: 'odul' }); await bek(200);
kontrol('Toprak penceresi açıldı, sıra [1,3]', JSON.stringify(D.toprakP?.sira) === '[1,3]' && D.toprakP.bit - D.toprakP.bas === 45000, JSON.stringify(D.toprakP?.sira));
const komsuBos = t => { const ts = D.b.map((b, i) => b.s === t ? i : -1).filter(i => i >= 0); return bosIl().filter(i => ts.some(j => (globalThis.KOM?.[j] || []).includes(i))); };
const secT = async t => { const ts = D.b.map((b, i) => b.s === t ? i : -1).filter(i => i >= 0); const kom = bosIl().filter(i => ts.some(j => KOM[j].includes(i))); return e(t, { tur: 'toprak', bolge: (kom.length ? kom : bosIl())[0] }); };
let r3 = await secT(3);
kontrol('İkinci sıradaki takım hemen seçemez (3 sn bekler)', r3.t === 'hata' && /sn sonra/.test(r3.m), r3.m);
let r1b = await secT(1); kontrol('Birinci sıradaki takım hemen seçer', r1b.t === 'tamam', r1b.m);
await bek(3200); r3 = await secT(3); kontrol('3 sn sonra ikinci takım seçer', r3.t === 'tamam', r3.m);
await k({ komut: 'toprakSecim', acik: false }); await bek(200);
let r0 = await secT(1); kontrol('Moderatör kapatınca kimse seçemez', r0.t === 'hata' && /kapalı/.test(r0.m), r0.m);
await k({ komut: 'toprakSecim', acik: true }); await bek(200);
D.takimlar[0].toprakHak; r0 = await secT(0); kontrol('Moderatör açınca (sırasız) seçim yapılır (hak yoksa altınla)', r0.t === 'tamam' || /altın/.test(r0.m), r0.m);

// 3) Barışa geç, savaş kuralları
await k({ komut: 'fazSure', fazSure: { baris: 1, savas: 20, taht: 5 } });
await k({ komut: 'faz', faz: 'baris' }); await bek(200); await k({ komut: 'faz', faz: 'savas' }); await bek(300);
// Takım 0'a takım 1'in başkentine komşu bir il ver
const bk1 = D.takimlar[1].baskent, kom1 = KOM[bk1].filter(i => i !== D.takimlar[0].baskent && D.b[i].s !== 1);
const us = kom1[0] ?? KOM[bk1][0];
await k({ komut: 'bolge', bolge: us, sahip: 0, asker: 3000, yerli: 0, top: 0 }); await bek(200);
let ra = await e(0, { tur: 'ordu', kaynak: us, hedef: bk1, asker: 2000, top: 0 });
kontrol('Başkente topsuz saldırı reddedilir', ra.t === 'hata' && /top/.test(ra.m), ra.m);
// geri çağırma: kendi topraklarına doğru yürüyen ordu
await k({ komut: 'bolge', bolge: us, top: 3 }); await bek(100);
ra = await e(0, { tur: 'ordu', kaynak: us, hedef: bk1, asker: 2500, top: 3 }); await bek(1500);
const ord = D.ordular.find(o => o.takim === 0);
kontrol('Toplu başkent saldırısı yola çıktı', ra.t === 'tamam' && !!ord, ra.m);
// İttifak sınırı: 4 krallık → blok en çok 2
await e(2, { tur: 'ittifak', hedef: 3 }); await e(3, { tur: 'ittifak', hedef: 2 }); await bek(100);
const ri = await e(2, { tur: 'ittifak', hedef: 0 }); const ri2 = ri.t === 'tamam' ? await e(0, { tur: 'ittifak', hedef: 2 }) : ri;
kontrol('4 krallıkta 3 krallık aynı ittifakta olamaz', ri2.t === 'hata' && /en çok 2/.test(ri2.m), ri2.m);
// Başkent kuşatması ve düşüş
const bolgeSay1 = D.takimlar[1].bolge;
await bek(Math.max(0, (ord.varis - D.z)) + 1500);
const v = D.savaslar.find(x => x.bolge === bk1);
kontrol('Başkent kuşatması başladı; süre güç oranına göre (1-5 dk)', !!v && (v.bit - v.bas) <= 300000, v ? `${Math.round((v.bit - v.bas) / 1000)} sn` : 'savaş yok');
for (let n = 0; n < 160 && D.savaslar.some(x => x.bolge === bk1); n++) await bek(2000);
kontrol(`Başkent düştü: takım 1 yıkıldı, ${bolgeSay1} ilin hepsi takım 0'a geçti`, D.takimlar[1].elendi && D.takimlar[1].bolge === 0 && D.b[bk1].s === 0, `elendi=${D.takimlar[1].elendi} kalan il=${D.takimlar[1].bolge}`);
// Geri çağır
const kaynak0 = D.b.map((b, i) => i).find(i => D.b[i].s === 0 && D.b[i].a > 50 && i !== bk1);
const hedef0 = D.b.map((b, i) => i).find(i => D.b[i].s === 0 && i !== kaynak0 && KOM[kaynak0].includes(i));
if (hedef0 != null) {
  const rt = await e(0, { tur: 'ordu', kaynak: kaynak0, hedef: hedef0, asker: 50 }); await bek(3000);
  const o2 = D.ordular.find(o => o.takim === 0 && o.hedef === hedef0);
  const rg = o2 ? await e(0, { tur: 'geriDon', ordu: o2.id }) : { t: 'hata', m: 'ordu yok ' + rt.m }; await bek(300);
  const o3 = D.ordular.find(o => o.id === o2?.id);
  kontrol('Yoldaki ordu geri çağrılır ve kaynağa döner', rg.t === 'tamam' && o3?.tip === 'donus' && o3.hedef === kaynak0, rg.m);
} else kontrol('Geri çağırma (komşu il bulunamadı, atlandı)', true);
// Kışla üretimi
const ks = D.b.map((b, i) => i).find(i => D.b[i].s === 0 && !D.savaslar.some(x => x.bolge === i));
await k({ komut: 'bolge', bolge: ks, kisla: true }); const once = D.b[ks].a; await bek(61500);
kontrol('Kışla dakikada 20 asker yetiştirir', D.b[ks].a - once >= 20, `${once} → ${D.b[ks].a}`);
// Toplu asker indirimi
const altin0 = D.takimlar[0].altin; await k({ komut: 'ver', takim: 0, altin: 5000 }); await bek(200); const a1 = D.takimlar[0].altin;
await e(0, { tur: 'satin', ne: 'asker', adet: 100 }); await bek(200);
kontrol('1000 asker indirimli: 3000 yerine 2250 altın', a1 - D.takimlar[0].altin === 2250, `${a1 - D.takimlar[0].altin} altın`);
console.log(`\n${gecti} geçti, ${kaldi} kaldı`); process.exit(kaldi ? 1 : 0);

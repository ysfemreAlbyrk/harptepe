// Uçtan uca hızlı sistem testi: sunucu, websocket protokolü, aşama sırası ve kritik oyun kuralları.
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import WebSocket from 'ws';

const KOK = path.dirname(fileURLToPath(import.meta.url));
const PORT = 8300 + (process.pid % 500);
const KAYIT = path.join(os.tmpdir(), `anadolu-tahti-test-${process.pid}.json`);
const sunucu = spawn(process.execPath, ['server.mjs'], {
  cwd: KOK,
  env: { ...process.env, PORT: String(PORT), HIZLI: '1', YENI: '4', YONETIM: '123456', KAYIT },
  stdio: ['ignore', 'pipe', 'pipe'],
});
let sunucuCikti = '';
sunucu.stdout.on('data', d => { sunucuCikti += d; });
sunucu.stderr.on('data', d => { sunucuCikti += d; });

const beklems = ms => new Promise(r => setTimeout(r, ms));
function assert(kosul, mesaj) { if (!kosul) throw new Error(mesaj); }
async function bekleSart(f, mesaj, ms = 4000) {
  const son = Date.now() + ms;
  while (Date.now() < son) { const v = f(); if (v) return v; await beklems(40); }
  throw new Error(mesaj + '\n--- sunucu ---\n' + sunucuCikti);
}
const acikIstemciler = [];
function istemci() {
  const ws = new WebSocket(`ws://localhost:${PORT}`);
  const c = { ws, mesajlar: [], durumlar: [], sabitler: [] };
  acikIstemciler.push(c);
  ws.on('message', d => {
    const m = JSON.parse(d);
    c.mesajlar.push(m);
    if (m.t === 'durum') c.durumlar.push(m);
    if (m.t === 'sabit') c.sabitler.push(m);
  });
  return c;
}
function gonder(c, m) { c.ws.send(JSON.stringify(m)); }
async function cevapIste(c, no, ms = 3000) {
  return bekleSart(() => c.mesajlar.find(m => m.no === no && (m.t === 'tamam' || m.t === 'hata')), 'cevap gelmedi', ms);
}
async function komut(c, o) {
  const no = Math.floor(Math.random() * 1e9);
  const p = cevapIste(c, no); gonder(c, { t: 'komut', ...o, no }); return p;
}
async function eylem(c, e) {
  const no = Math.floor(Math.random() * 1e9);
  const p = cevapIste(c, no); gonder(c, { t: 'eylem', e, no }); return p;
}
async function giris(c, m) {
  if (c.ws.readyState === 0) await new Promise((res, rej) => { c.ws.once('open', res); c.ws.once('error', rej); });
  gonder(c, m);
  await bekleSart(() => c.mesajlar.some(x => x.t === 'girdi'), 'giriş kabul edilmedi');
  await bekleSart(() => c.durumlar.length > 0, 'ilk durum gelmedi');
}

try {
  await bekleSart(() => sunucuCikti.includes('canlı sunucu') || null, 'sunucu açılmadı');
  assert((await fetch(`http://localhost:${PORT}/adres`)).ok, '/adres çalışmıyor');
  assert((await fetch(`http://localhost:${PORT}/oyna.html`)).ok, '/oyna.html servis edilmiyor');
  assert((await fetch(`http://localhost:${PORT}/oyna`)).ok, '/oyna servis edilmiyor');
  assert((await fetch(`http://localhost:${PORT}/%2e%2e/%2e%2e/server.mjs`)).status !== 200, 'statik dosya yol kaçışı engellenmemiş');

  const admin = istemci();
  await giris(admin, { t: 'yonetim', sifre: '123456' });
  assert(admin.sabitler.length >= 1, 'sabit kural paketi gelmedi');
  assert(!admin.durumlar.at(-1).K, 'durum paketi hâlâ statik kuralları tekrarlıyor');
  assert(admin.durumlar.at(-1).kv >= 1, 'durum paketinde kural sürümü yok');
  const moderator = istemci();
  await giris(moderator, { t: 'yonetim', sifre: '123456' });
  const eskiKodlar = new Set(moderator.durumlar.at(-1).hazine.map(h => h.kod));
  assert((await komut(moderator, { komut: 'hazineUret' })).t === 'tamam', 'yeni hazine üretilemedi');
  const yeniHazine = await bekleSart(() => moderator.durumlar.at(-1)?.hazine?.find(h => !eskiKodlar.has(h.kod)), 'yeni hazine görünmedi');
  assert(/^[ACDEFHKLMNPRTUVYZ234679]{4}$/.test(yeniHazine.kod), 'üretilen hazine kodu geçersiz');
  assert((await komut(moderator, { komut: 'hazineUret', adet: 3 })).t === 'tamam', 'toplu hazine üretilemedi');
  await bekleSart(() => moderator.durumlar.at(-1)?.hazine?.length === eskiKodlar.size + 4, 'toplu hazine kodları görünmedi');
  assert(new Set(moderator.durumlar.at(-1).hazine.map(h => h.kod)).size === eskiKodlar.size + 4, 'üretilen hazine kodları tekrarlı');
  assert((await komut(moderator, { komut: 'hazineUret', adet: 51 })).t === 'hata', 'geçersiz hazine miktarı kabul edildi');

  const sifre = admin.durumlar.at(-1).takimlar[0].sifre;
  const oyuncu = istemci();
  await giris(oyuncu, { t: 'giris', ad: '<img src=x>Test', sifre, rol: 'Padişah' });
  const girdi = oyuncu.mesajlar.find(x => x.t === 'girdi');
  assert(!girdi.ad.includes('<'), 'oyuncu adı HTML temizlenmedi');
  const oyuncu2 = istemci(), oyuncu3 = istemci(), oyuncu4 = istemci();
  await giris(oyuncu2, { t: 'giris', ad: 'İkinci', sifre: admin.durumlar.at(-1).takimlar[1].sifre, rol: 'Padişah' });
  await giris(oyuncu3, { t: 'giris', ad: 'Üçüncü', sifre: admin.durumlar.at(-1).takimlar[2].sifre, rol: 'Padişah' });
  await giris(oyuncu4, { t: 'giris', ad: 'Dördüncü', sifre: admin.durumlar.at(-1).takimlar[3].sifre, rol: 'Padişah' });
  const ekran = istemci();
  await new Promise((res, rej) => { ekran.ws.once('open', res); ekran.ws.once('error', rej); });
  gonder(ekran, { t: 'ekran' });
  await bekleSart(() => ekran.durumlar.length > 0, 'projeksiyona durum gelmedi');

  assert(admin.sabitler.at(-1).K.ozellikler?.hazineUret, 'hazine komutu desteği bildirilmedi');
  assert((await komut(moderator, { komut: 'oyunModu', mod: 'mega' })).t === 'tamam', 'megagame modu açılamadı');
  await bekleSart(() => oyuncu.sabitler.at(-1)?.K.yetki.ordu.join() === 'Serasker', 'megagame yetkileri oyuncuya iletilmedi');
  let yetkiSonuc = await eylem(oyuncu, { tur: 'ordu', kaynak: 0, hedef: 1, asker: 10 });
  assert(yetkiSonuc.t === 'hata' && yetkiSonuc.m.includes('Serasker'), 'megagame Padişahının ordu yetkisi engellenmedi');
  const ayniAd = istemci();
  await new Promise((res, rej) => { ayniAd.ws.once('open', res); ayniAd.ws.once('error', rej); });
  gonder(ayniAd, { t: 'giris', ad: '<img src=x>Test', sifre, rol: 'Sadrazam' });
  const ayniAdHata = await bekleSart(() => ayniAd.mesajlar.find(m => m.t === 'hata'), 'aynı ad için uyarı gelmedi');
  assert(ayniAdHata.m.includes('farklı bir ad'), 'aynı grubun iki rolünde aynı oyuncu adı kabul edildi');
  const serasker = istemci();
  await giris(serasker, { t: 'giris', ad: 'Komutan', sifre, rol: 'Serasker' });
  yetkiSonuc = await eylem(serasker, { tur: 'ordu', kaynak: 0, hedef: 1, asker: 10 });
  assert(yetkiSonuc.t === 'hata' && yetkiSonuc.m.includes('aşaması'), 'Serasker yetkisinden geçemedi');
  assert((await komut(moderator, { komut: 'oyunModu', mod: 'normal' })).t === 'tamam', 'normal moda dönülemedi');
  await bekleSart(() => oyuncu.sabitler.at(-1)?.K.yetki.ordu.includes('Padişah'), 'normal yetkiler geri gelmedi');
  yetkiSonuc = await eylem(oyuncu, { tur: 'ordu', kaynak: 0, hedef: 1, asker: 10 });
  assert(yetkiSonuc.t === 'hata' && yetkiSonuc.m.includes('aşaması'), 'normal modda Padişahın yetkisi değişti');

  oyuncu.durumlar.length = 0;
  await beklems(2200);
  assert(oyuncu.durumlar.length <= 1, `boş oyunda fazla yayın: ${oyuncu.durumlar.length} durum/2.2sn`);

  let r = await komut(admin, { komut: 'faz', faz: 'baskent' });
  assert(r.t === 'tamam', 'başkent aşamasına geçilemedi: ' + r.m);
  r = await eylem(oyuncu, { tur: 'baskent', bolge: 0 });
  assert(r.t === 'hata', 'sorudan önce başkent seçilebildi');
  r = await komut(admin, { komut: 'faz', faz: 'lobi' });
  assert(r.t === 'hata' && r.m.includes('geriye'), 'aşama sırası geriye dönebiliyor');
  r = await komut(admin, { komut: 'faz', faz: 'olmayan' });
  assert(r.t === 'hata', 'geçersiz aşama kabul edildi');

  assert(admin.durumlar.at(-1).sorular?.toprak?.length > 0, 'yönetim durumunda soru havuzu yok');
  assert(admin.durumlar.at(-1).sorular.toprak.every(x => x.sik?.length === 4 && Number.isInteger(x.d)), 'havuz soruları 4 şıklı formatta değil');
  r = await komut(admin, { komut: 'soruDuzenle', kat: 'toprak', index: 0, soru: 'Havuz test sorusu?', siklar: ['41', '42', '43', '44'], dogru: 1 });
  assert(r.t === 'tamam', 'soru düzenlenemedi: ' + r.m);
  await bekleSart(() => admin.durumlar.at(-1).sorular?.toprak?.[0]?.s === 'Havuz test sorusu?', 'düzenlenen soru durumda görünmedi');
  r = await komut(admin, { komut: 'soruEkle', kat: 'toprak', soru: 'Eklenen <b>test</b> sorusu?', siklar: ['evet', 'hayır', 'belki', 'hiçbiri'], dogru: 0 });
  assert(r.t === 'tamam', 'soru eklenemedi: ' + r.m);
  await bekleSart(() => admin.durumlar.at(-1).sorular?.toprak?.some(x => x.s.includes('Eklenen test')), 'eklenen soru durumda görünmedi');
  assert(!admin.durumlar.at(-1).sorular.toprak.some(x => x.s.includes('<b>')), 'soru metni HTML temizlenmedi');
  r = await komut(admin, { komut: 'soruEkle', kat: 'toprak', soru: 'Bozuk soru?', siklar: ['aynı', 'aynı', 'farklı', 'farklı2'], dogru: 0 });
  assert(r.t === 'hata', 'tekrarlı şıklar reddedilmedi');
  r = await komut(admin, { komut: 'soruEkle', kat: 'toprak', soru: 'Üç şıklı soru?', siklar: ['a', 'b', 'c'], dogru: 0 });
  assert(r.t === 'hata', '3 şıklı soru reddedilmedi');
  r = await komut(admin, { komut: 'soru', kat: 'toprak', sure: 30 });
  assert(r.t === 'tamam', 'havuzdan soru açılamadı: ' + r.m);
  await bekleSart(() => admin.durumlar.at(-1).quiz?.soru === 'Havuz test sorusu?', 'otomatik soru özelleştirilmiş havuzdan gelmedi');

  // Şıklı yarışma akışı: oyuncu doğru şıkkı işaretler, ödül dağıtılır
  let q = admin.durumlar.at(-1).quiz;
  assert(q.siklar?.length === 4, 'açık soruda 4 şık yok');
  assert(q.siklar.includes('42'), 'karıştırılan şıklar içinde doğru cevap kayboldu');
  assert(Number.isInteger(q.dogru) && q.siklar[q.dogru] === '42', 'yönetim görünümünde doğru şık yok/yanlış');
  const oyuncuQuiz = await bekleSart(() => oyuncu.durumlar.at(-1)?.quiz?.siklar?.length === 4 ? oyuncu.durumlar.at(-1).quiz : null, 'oyuncuya şıklar gelmiyor');
  assert(oyuncuQuiz.dogru === undefined && oyuncuQuiz.cevap === undefined, 'açık soruda doğru şık oyuncuya sızdı');
  const yanlisSik = q.siklar.findIndex((m, j) => j !== q.dogru);
  r = await eylem(oyuncu, { tur: 'cevap', sik: yanlisSik });
  assert(r.t === 'tamam', 'şık cevabı gönderilemedi: ' + r.m);
  r = await eylem(oyuncu, { tur: 'cevap', sik: q.dogru });
  assert(r.t === 'hata', 'takım ikinci kez cevap verebildi');
  r = await eylem(oyuncu, { tur: 'cevap', sik: 9 });
  assert(r.t === 'hata', 'geçersiz şık reddedilmedi');
  await bekleSart(() => oyuncu.durumlar.at(-1)?.quiz?.benim === yanlisSik, 'oyuncu kendi cevabını göremedi');
  r = await komut(admin, { komut: 'isaret', takim: 0, dogru: true });
  assert(r.t === 'tamam', 'moderatör doğru işaretleyemedi');
  r = await komut(admin, { komut: 'soruKapat' });
  assert(r.t === 'tamam', 'soru kapatılamadı');
  await bekleSart(() => oyuncu.durumlar.at(-1)?.quiz?.dogru !== undefined, 'kapalı soruda doğru şık oyuncuya gelmedi');
  await bekleSart(() => oyuncu.durumlar.at(-1)?.quiz?.benimDogru === true, 'işaretlenen doğru oyuncuya yansımadı');
  await bekleSart(() => ekran.durumlar.at(-1)?.quiz?.durum === 'kapali', 'projeksiyonda soru kapanmadı');
  assert(!ekran.durumlar.at(-1).baskentSonuc && !ekran.durumlar.at(-1).quiz.cevaplar, 'toprak sorusunda grup sonuçları projeksiyona sızdı');
  r = await komut(admin, { komut: 'odul' });
  assert(r.t === 'tamam', 'ödüller dağıtılamadı: ' + r.m);
  await bekleSart(() => admin.durumlar.at(-1).quiz === null, 'ödül sonrası soru temizlenmedi');
  await bekleSart(() => admin.durumlar.at(-1).takimlar[0].toprakHak > 0, 'doğru cevaba toprak hakkı verilmedi');

  r = await komut(admin, { komut: 'soru', kat: 'toprak', soru: 'Tek seferlik özel soru?', siklar: ['x1', 'x2', 'x3', 'x4'], dogru: 2, sure: 10 });
  assert(r.t === 'tamam', 'özel soru açılamadı: ' + r.m);
  await bekleSart(() => admin.durumlar.at(-1).quiz?.soru === 'Tek seferlik özel soru?', 'özel soru açılmadı');
  assert(!admin.durumlar.at(-1).sorular.toprak.some(x => x.s === 'Tek seferlik özel soru?'), 'tek seferlik soru havuza karıştı');
  r = await komut(admin, { komut: 'soruIptal' });
  assert(r.t === 'tamam', 'test sorusu iptal edilemedi');
  const eklenenIndex = admin.durumlar.at(-1).sorular.toprak.findIndex(x => x.s.includes('Eklenen test'));
  r = await komut(admin, { komut: 'soruSil', kat: 'toprak', index: eklenenIndex });
  assert(r.t === 'tamam', 'eklenen soru silinemedi: ' + r.m);

  const kaynakOnce = moderator.durumlar.at(-1).takimlar.map(t => ({ altin: t.altin, gida: t.gida }));
  assert((await komut(moderator, { komut: 'soru', kat: 'kaynak', sure: 30 })).t === 'tamam', 'kaynak sorusu açılamadı');
  q = await bekleSart(() => moderator.durumlar.at(-1)?.quiz?.kat === 'kaynak' && moderator.durumlar.at(-1).quiz, 'kaynak sorusu görünmedi');
  assert((await komut(moderator, { komut: 'soru', kat: 'asker' })).t === 'hata', 'mevcut soru yeni soruyla üzerine yazıldı');
  assert((await eylem(oyuncu, { tur: 'cevap', sik: q.dogru })).t === 'tamam', 'ilk kaynak cevabı alınmadı');
  await beklems(40);
  assert((await eylem(oyuncu2, { tur: 'cevap', sik: q.dogru })).t === 'tamam', 'ikinci kaynak cevabı alınmadı');
  assert((await komut(moderator, { komut: 'odul' })).t === 'hata', 'soru açıkken ödül dağıtıldı');
  assert((await komut(moderator, { komut: 'soruKapat' })).t === 'tamam', 'kaynak sorusu kapanmadı');
  assert((await komut(moderator, { komut: 'cevapIptal', takim: 0 })).t === 'tamam', 'grubun cevabı iptal edilemedi');
  await bekleSart(() => oyuncu.durumlar.at(-1)?.quiz?.benimIptal, 'cevap iptali oyuncuya bildirilmedi');
  assert((await komut(moderator, { komut: 'odul' })).t === 'tamam', 'kaynak ödülleri dağıtılamadı');
  await bekleSart(() => moderator.durumlar.at(-1)?.quiz === null, 'kaynak sorusu temizlenmedi');
  let gruplar = moderator.durumlar.at(-1).takimlar;
  assert(gruplar[0].altin === kaynakOnce[0].altin && gruplar[0].gida === kaynakOnce[0].gida, 'iptal edilen cevap ödül aldı');
  assert(gruplar[1].altin === kaynakOnce[1].altin + 600 && gruplar[1].gida === kaynakOnce[1].gida + 160, 'en hızlı geçerli cevaba ödül verilmedi');
  assert((await komut(moderator, { komut: 'soru', kat: 'kaynak', sure: 30 })).t === 'tamam', 'iptal testi sorusu açılamadı');
  q = await bekleSart(() => moderator.durumlar.at(-1)?.quiz?.kat === 'kaynak' && moderator.durumlar.at(-1).quiz, 'iptal testi sorusu görünmedi');
  assert((await eylem(oyuncu2, { tur: 'cevap', sik: q.dogru })).t === 'tamam', 'iptal testi cevabı alınmadı');
  assert((await komut(moderator, { komut: 'soruIptal' })).t === 'tamam', 'soru ödülsüz iptal edilemedi');
  await bekleSart(() => moderator.durumlar.at(-1)?.quiz === null, 'iptal edilen soru temizlenmedi');
  assert(moderator.durumlar.at(-1).takimlar[1].altin === kaynakOnce[1].altin + 600, 'iptal edilen soru ödül dağıttı');
  const ilkAskerSoru = moderator.durumlar.at(-1).sorular.asker[0].s;
  assert((await komut(moderator, { komut: 'soru', kat: 'asker' })).t === 'tamam', 'ilk asker sorusu açılamadı');
  q = await bekleSart(() => moderator.durumlar.at(-1)?.quiz?.kat === 'asker' && moderator.durumlar.at(-1).quiz, 'asker sorusu görünmedi');
  assert(q.soru === ilkAskerSoru, 'reddedilen soru açma girişimi havuzdaki sırayı ilerletti');
  assert((await komut(moderator, { komut: 'soruIptal' })).t === 'tamam', 'asker test sorusu iptal edilemedi');

  r = await komut(admin, { komut: 'soru', kat: 'baskent', soru: 'Başkent test sorusu?', siklar: ['doğru', 'yanlış 1', 'yanlış 2', 'yanlış 3'], dogru: 0, sure: 30 });
  assert(r.t === 'tamam', 'başkent sorusu açılamadı: ' + r.m);
  q = await bekleSart(() => admin.durumlar.at(-1)?.quiz?.kat === 'baskent' ? admin.durumlar.at(-1).quiz : null, 'başkent sorusu görünmedi');
  r = await eylem(oyuncu, { tur: 'baskent', bolge: 0 });
  assert(r.t === 'hata', 'soru açıkken başkent seçilebildi');
  r = await komut(admin, { komut: 'odul' });
  assert(r.t === 'hata', 'soru bitmeden seçim sırası başlatılabildi');
  assert((await eylem(oyuncu, { tur: 'cevap', sik: q.dogru })).t === 'tamam', 'ilk doğru cevap gönderilemedi');
  await beklems(60);
  assert((await eylem(oyuncu2, { tur: 'cevap', sik: q.dogru })).t === 'tamam', 'ikinci doğru cevap gönderilemedi');
  assert((await eylem(oyuncu3, { tur: 'cevap', sik: (q.dogru + 1) % 4 })).t === 'tamam', 'yanlış cevap gönderilemedi');
  await bekleSart(() => ekran.durumlar.at(-1)?.quiz?.cevapSay === 3, 'başkent cevapları projeksiyona ulaşmadı');
  assert(!ekran.durumlar.at(-1).baskentSonuc && !ekran.durumlar.at(-1).quiz.cevaplar, 'açık sorunun cevapları sızdı');
  assert((await komut(admin, { komut: 'soruKapat' })).t === 'tamam', 'başkent sorusu kapatılamadı');
  const sonuc = await bekleSart(() => ekran.durumlar.at(-1)?.baskentSonuc, 'başkent sonuçları projeksiyonda görünmedi');
  assert(sonuc.sira.map(x => x.id).join(',') === '0,1,2,3', 'başkent cevap sıralaması yanlış');
  assert(sonuc.sira.map(x => x.durum).join(',') === 'dogru,dogru,yanlis,bos', 'doğru, yanlış veya boş cevap yanlış gösterildi');
  assert(sonuc.sira[0].ms < sonuc.sira[1].ms && sonuc.sira[3].ms === null, 'cevap süreleri yanlış');
  await bekleSart(() => !oyuncu.durumlar.at(-1)?.quiz && oyuncu.durumlar.at(-1)?.secim, 'soru kapanınca oyuncuda seçim açılmadı');
  assert(!oyuncu.durumlar.at(-1).baskentSonuc, 'başkent cevapları oyuncu verisine sızdı');
  await bekleSart(() => ekran.durumlar.at(-1)?.secim?.sira?.length === 4, 'başkent seçimi açılmadı');
  assert(ekran.durumlar.at(-1).secim.sira.join(',') === sonuc.sira.map(x => x.id).join(','), 'seçim sırası sonuçlarla farklı');
  assert(ekran.durumlar.at(-1).baskentSonuc, 'seçim sırasında sonuçlar kayboldu');
  assert((await komut(moderator, { komut: 'cevapIptal', takim: 0 })).t === 'tamam', 'başkent cevabı iptal edilemedi');
  await bekleSart(() => ekran.durumlar.at(-1)?.secim?.sira?.[0] === 1 && ekran.durumlar.at(-1)?.baskentSonuc?.sira?.at(-1)?.durum === 'iptal', 'başkent sırası iptal sonrası güncellenmedi');
  assert((await komut(moderator, { komut: 'cevapIptal', takim: 0, iptal: false })).t === 'tamam', 'başkent cevabı geri alınamadı');
  await bekleSart(() => ekran.durumlar.at(-1)?.secim?.sira?.[0] === 0, 'başkent sırası geri alınmadı');
  r = await eylem(oyuncu2, { tur: 'baskent', bolge: 3 });
  assert(r.t === 'hata', 'sırası gelmeyen grup başkent seçebildi');
  const eskiAltin = admin.durumlar.at(-1).takimlar[0].altin;
  r = await eylem(oyuncu, { tur: 'baskent', bolge: 0 });
  assert(r.t === 'tamam', 'başkent kurulamadı: ' + r.m);
  await bekleSart(() => admin.durumlar.at(-1).takimlar[0].baskent === 0, 'başkent durumda görünmedi');
  assert(admin.durumlar.at(-1).takimlar[0].altin === eskiAltin, 'başkent seçimi altın harcadı');
  assert((await komut(moderator, { komut: 'cevapIptal', takim: 0 })).t === 'hata', 'seçimi tamamlayan grubun cevabı değiştirilebildi');
  assert((await eylem(oyuncu, { tur: 'hazine', kod: yeniHazine.kod })).t === 'tamam', 'yeni hazine kodu kullanılamadı');
  assert((await eylem(oyuncu, { tur: 'hazine', kod: yeniHazine.kod })).t === 'hata', 'hazine kodu iki kez kullanılabildi');
  r = await komut(admin, { komut: 'faz', faz: 'baris' });
  assert(r.t === 'tamam', 'barış aşamasına geçilemedi: ' + r.m);
  await bekleSart(() => ekran.durumlar.at(-1)?.faz === 'baris', 'projeksiyon yeni aşamaya geçmedi');
  assert(!ekran.durumlar.at(-1).baskentSonuc, 'başkent sonuçları sonraki aşamada kaldı');
  assert((await komut(admin, { komut: 'bolge', bolge: 5, sahip: 1 })).t === 'tamam', 'test için bölge atanamadı');
  assert((await komut(admin, { komut: 'ver', takim: 1, altin: 1000 })).t === 'tamam', 'test için altın verilemedi');
  r = await eylem(oyuncu2, { tur: 'satin', ne: 'baskent', bolge: 5 });
  assert(r.t === 'hata' && r.m.includes('satın alınamaz'), 'başkent altınla satın alınabildi');
  r = await komut(admin, { komut: 'soru', kat: 'altin', soru: 'Gizli sonuç testi?', siklar: ['evet', 'hayır', 'belki', 'bilinmez'], dogru: 0, sure: 30 });
  assert(r.t === 'tamam', 'altın sorusu açılamadı');
  q = await bekleSart(() => admin.durumlar.at(-1)?.quiz?.soru === 'Gizli sonuç testi?' ? admin.durumlar.at(-1).quiz : null, 'altın sorusu görünmedi');
  const ekranMesajSay = ekran.mesajlar.length;
  const altinOnce = admin.durumlar.at(-1).takimlar[0].altin;
  assert((await eylem(oyuncu, { tur: 'cevap', sik: q.dogru })).t === 'tamam', 'altın sorusu cevaplanamadı');
  for (const o of [oyuncu2, oyuncu3, oyuncu4]) assert((await eylem(o, { tur: 'cevap', sik: (q.dogru + 1) % 4 })).t === 'tamam', 'altın sorusuna cevap verilemedi');
  const altinQuiz = await bekleSart(() => ekran.durumlar.at(-1)?.quiz?.durum === 'kapali' && ekran.durumlar.at(-1).quiz.kat === 'altin' ? ekran.durumlar.at(-1).quiz : null, 'altın sorusu kapanmadı');
  await bekleSart(() => admin.durumlar.at(-1)?.quiz?.durum === 'kapali', 'tüm cevaplardan sonra soru kapanmadı');
  assert(admin.durumlar.at(-1).takimlar[0].altin === altinOnce, 'onaydan önce altın ödülü dağıtıldı');
  assert(altinQuiz.kazanan === undefined && !altinQuiz.cevaplar && !ekran.durumlar.at(-1).baskentSonuc, 'altın sorusunda kazanan projeksiyona sızdı');
  const birinciAd = admin.durumlar.at(-1).takimlar[0].ad;
  assert(!ekran.mesajlar.slice(ekranMesajSay).some(m => m.t === 'olay' && (m.m?.includes(birinciAd) || m.alt?.includes(birinciAd))), 'altın soru kazananı ortak duyuruldu');
  assert((await komut(admin, { komut: 'soruIptal' })).t === 'tamam', 'altın soru temizlenemedi');
  await bekleSart(() => moderator.durumlar.at(-1)?.quiz === null, 'iptal edilen altın sorusu temizlenmedi');
  const altinlar = moderator.durumlar.at(-1).takimlar.map(t => t.altin);
  assert((await komut(moderator, { komut: 'soru', kat: 'altin', sure: 30 })).t === 'tamam', 'ödül testi için altın sorusu açılamadı');
  q = await bekleSart(() => moderator.durumlar.at(-1)?.quiz?.kat === 'altin' && moderator.durumlar.at(-1).quiz, 'ödül testi sorusu görünmedi');
  assert((await eylem(oyuncu, { tur: 'cevap', sik: q.dogru })).t === 'tamam', 'ilk altın cevabı alınmadı');
  await beklems(40);
  assert((await eylem(oyuncu2, { tur: 'cevap', sik: q.dogru })).t === 'tamam', 'ikinci altın cevabı alınmadı');
  for (const o of [oyuncu3, oyuncu4]) assert((await eylem(o, { tur: 'cevap', sik: (q.dogru + 1) % 4 })).t === 'tamam', 'diğer altın cevabı alınmadı');
  await bekleSart(() => moderator.durumlar.at(-1)?.quiz?.durum === 'kapali', 'altın sorusu tüm cevaplardan sonra kapanmadı');
  assert((await komut(moderator, { komut: 'cevapIptal', takim: 0 })).t === 'tamam', 'altın cevabı iptal edilemedi');
  assert((await komut(moderator, { komut: 'odul' })).t === 'tamam', 'altın sorusu ödülü onaylanamadı');
  await bekleSart(() => moderator.durumlar.at(-1)?.quiz === null, 'altın ödülünden sonra soru temizlenmedi');
  assert(moderator.durumlar.at(-1).takimlar[0].altin === altinlar[0], 'iptal edilen altın cevabı ödül aldı');
  assert(moderator.durumlar.at(-1).takimlar[1].altin === altinlar[1] + 400, 'ilk geçerli altın cevabı ödül almadı');
  r = await komut(admin, { komut: 'ver', takim: 0, altin: 500 });
  assert(r.t === 'tamam', 'test altını verilemedi');
  r = await eylem(oyuncu, { tur: 'satin', ne: 'top', bolge: 0 });
  assert(r.t === 'tamam', 'top satın alınamadı: ' + r.m);
  await bekleSart(() => admin.durumlar.at(-1).b[0].top === 1, 'top durumda görünmedi');

  r = await komut(admin, { komut: 'bolge', bolge: 0, asker: 100 });
  assert(r.t === 'tamam', 'kaynak bölgeye asker konulamadı');
  r = await komut(admin, { komut: 'bolge', bolge: 1, sahip: 0, asker: 100 });
  assert(r.t === 'tamam', 'ikinci bölge ayarlanamadı');
  r = await eylem(oyuncu, { tur: 'ordu', kaynak: 0, hedef: 1, asker: 10, top: -5 });
  assert(r.t === 'tamam', 'kendi bölgesine ordu taşıması başarısız: ' + r.m);
  await bekleSart(() => {
    const d = admin.durumlar.at(-1);
    return d.b[0].top === 1 && d.ordular.length === 1;
  }, 'negatif top sayısı kaynak bölgede top üretti veya ordu oluşmadı');

  r = await komut(admin, { komut: 'soruEkle', kat: 'altin', soru: 'Kalıcı özel soru?', siklar: ['evet', 'hayır', 'belki', 'bilinmez'], dogru: 0 });
  assert(r.t === 'tamam', 'kalıcılık test sorusu eklenemedi');
  await bekleSart(() => admin.durumlar.at(-1).sorular?.altin?.some(x => x.s === 'Kalıcı özel soru?'), 'kalıcılık test sorusu görünmedi');
  r = await komut(admin, { komut: 'yeniOyun', takimSayisi: 4 });
  assert(r.t === 'tamam', 'yeni oyun kurulamadı: ' + r.m);
  await bekleSart(() => {
    const d = admin.durumlar.at(-1);
    return d.faz === 'lobi' && d.takimlar.length === 4 && d.sorular?.altin?.some(x => x.s === 'Kalıcı özel soru?');
  }, 'özel sorular yeni oyuna taşınmadı');
  assert((await komut(moderator, { komut: 'oyunModu', mod: 'mega' })).t === 'tamam', 'yeni oyunda megagame seçilemedi');
  await bekleSart(() => admin.durumlar.at(-1)?.oyunModu === 'mega', 'megagame durumu görünmedi');
  await beklems(3400);
  assert(fs.readFileSync(KAYIT, 'utf8').includes('Kalıcı özel soru?'), 'özel sorular kayıt dosyasına yazılmadı');
  assert(JSON.parse(fs.readFileSync(KAYIT, 'utf8')).oyunModu === 'mega', 'oyun modu kaydedilmedi');
  assert((await komut(admin, { komut: 'faz', faz: 'baskent' })).t === 'tamam', 'yeni oyunda başkent aşamasına geçilemedi');
  assert((await komut(moderator, { komut: 'oyunModu', mod: 'normal' })).t === 'hata', 'oyun başladıktan sonra mod değiştirildi');
  const eskiMesaj = oyuncu.mesajlar.length;
  gonder(oyuncu, { t: 'giris', ad: '<img src=x>Test', sifre: admin.durumlar.at(-1).takimlar[0].sifre, rol: 'Serasker' });
  const rolHata = await bekleSart(() => oyuncu.mesajlar.slice(eskiMesaj).find(m => m.t === 'hata'), 'megagame rol kilidi yanıtı gelmedi');
  assert(rolHata.m.includes('rolün değişmez'), 'oyun başladıktan sonra oyuncu rol değiştirebildi');
  assert((await komut(admin, { komut: 'soru', kat: 'baskent', sure: 5 })).t === 'tamam', 'süreli başkent sorusu açılamadı');
  await bekleSart(() => admin.durumlar.at(-1)?.quiz?.kat === 'baskent', 'süreli başkent sorusu görünmedi');
  await bekleSart(() => admin.durumlar.at(-1)?.secim?.tur === 'baskent', 'süre bitince başkent seçimi otomatik başlamadı', 8000);
  assert(admin.durumlar.at(-1).quiz === null, 'süre sonunda soru kapanmadı');
  assert((await komut(moderator, { komut: 'soruIptal' })).t === 'tamam', 'ilk seçimden önce başkent sorusu iptal edilemedi');
  await bekleSart(() => !moderator.durumlar.at(-1)?.secim, 'iptal edilen başkent seçimi kapanmadı');
  assert((await komut(moderator, { komut: 'soru', kat: 'baskent', sure: 30 })).t === 'tamam', 'yeniden başkent sorusu açılamadı');
  q = await bekleSart(() => moderator.durumlar.at(-1)?.quiz?.kat === 'baskent' && moderator.durumlar.at(-1).quiz, 'yeni başkent sorusu görünmedi');
  for (const o of [oyuncu, oyuncu2, oyuncu3, oyuncu4]) assert((await eylem(o, { tur: 'cevap', sik: q.dogru })).t === 'tamam', 'başkent sorusuna grup cevabı alınmadı');
  await bekleSart(() => moderator.durumlar.at(-1)?.secim?.tur === 'baskent', 'tüm gruplar cevaplayınca başkent seçimi otomatik başlamadı');
  assert(moderator.durumlar.at(-1).quiz === null, 'tüm gruplar cevapladıktan sonra başkent sorusu açık kaldı');

  assert((await komut(admin, { komut: 'faz', faz: 'baris' })).t === 'tamam', 'megagame yetki testi için Barış açılamadı');
  assert((await komut(admin, { komut: 'bolge', bolge: 0, sahip: 0, asker: 200 })).t === 'tamam', 'megagame kaynak ili ayarlanamadı');
  assert((await komut(admin, { komut: 'bolge', bolge: 1, sahip: 0, asker: 40 })).t === 'tamam', 'megagame hedef ili ayarlanamadı');
  assert((await komut(admin, { komut: 'bolge', bolge: 2, sahip: 1, asker: 10 })).t === 'tamam', 'megagame casus hedefi ayarlanamadı');
  assert((await komut(admin, { komut: 'ver', takim: 0, altin: 3000 })).t === 'tamam', 'megagame test altını verilemedi');
  for (const [e, rol] of [
    [{ tur: 'ordu', kaynak: 0, hedef: 1, asker: 10 }, 'Serasker'],
    [{ tur: 'satin', ne: 'kisla', bolge: 0 }, 'Kazasker'],
    [{ tur: 'satin', ne: 'top', bolge: 0 }, 'Defterdar'],
    [{ tur: 'casus', bolge: 2 }, 'Hafiye Başı'],
  ]) {
    const sonuc = await eylem(oyuncu, e);
    assert(sonuc.t === 'hata' && sonuc.m.includes(rol), `megagame Padişahı ${rol} işini yapabildi`);
  }
  assert((await eylem(oyuncu, { tur: 'ittifak', hedef: 1 })).t === 'tamam', 'megagame Padişahı diplomasi yapamadı');
  assert((await eylem(serasker, { tur: 'ordu', kaynak: 0, hedef: 1, asker: 10 })).t === 'tamam', 'megagame Seraskeri ordu gönderemedi');
  const yeniSifre = admin.durumlar.at(-1).takimlar[0].sifre;
  const kazasker = istemci(), defterdar = istemci(), hafiye = istemci();
  await giris(kazasker, { t: 'giris', ad: 'İnşaatçı', sifre: yeniSifre, rol: 'Kazasker' });
  await giris(defterdar, { t: 'giris', ad: 'Hazinedar', sifre: yeniSifre, rol: 'Defterdar' });
  await giris(hafiye, { t: 'giris', ad: 'İzci', sifre: yeniSifre, rol: 'Hafiye Başı' });
  assert((await eylem(kazasker, { tur: 'satin', ne: 'kisla', bolge: 0 })).t === 'tamam', 'megagame Kazaskeri kışla kuramadı');
  assert((await eylem(defterdar, { tur: 'satin', ne: 'top', bolge: 0 })).t === 'tamam', 'megagame Defterdarı top alamadı');
  assert((await eylem(hafiye, { tur: 'casus', bolge: 2 })).t === 'tamam', 'megagame Hafiyesi casus yollayamadı');

  console.log('✔ sistem testleri geçti');
} finally {
  for (const tc of acikIstemciler) { try { tc.ws.close(); } catch { } }
  sunucu.kill();
  try { fs.unlinkSync(KAYIT); } catch { }
  try { fs.unlinkSync(KAYIT + '.tmp'); } catch { }
}

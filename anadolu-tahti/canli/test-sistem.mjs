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
  assert((await fetch(`http://localhost:${PORT}/%2e%2e/%2e%2e/server.mjs`)).status !== 200, 'statik dosya yol kaçışı engellenmemiş');

  const admin = istemci();
  await giris(admin, { t: 'yonetim', sifre: '123456' });
  assert(admin.sabitler.length >= 1, 'sabit kural paketi gelmedi');
  assert(!admin.durumlar.at(-1).K, 'durum paketi hâlâ statik kuralları tekrarlıyor');
  assert(admin.durumlar.at(-1).kv >= 1, 'durum paketinde kural sürümü yok');

  const sifre = admin.durumlar.at(-1).takimlar[0].sifre;
  const oyuncu = istemci();
  await giris(oyuncu, { t: 'giris', ad: '<img src=x>Test', sifre, rol: 'Padişah' });
  const girdi = oyuncu.mesajlar.find(x => x.t === 'girdi');
  assert(!girdi.ad.includes('<'), 'oyuncu adı HTML temizlenmedi');

  oyuncu.durumlar.length = 0;
  await beklems(2200);
  assert(oyuncu.durumlar.length <= 1, `boş oyunda fazla yayın: ${oyuncu.durumlar.length} durum/2.2sn`);

  let r = await komut(admin, { komut: 'faz', faz: 'baskent' });
  assert(r.t === 'tamam', 'başkent aşamasına geçilemedi: ' + r.m);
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

  r = await eylem(oyuncu, { tur: 'baskent', bolge: 0 });
  assert(r.t === 'tamam', 'başkent kurulamadı: ' + r.m);
  r = await komut(admin, { komut: 'faz', faz: 'baris' });
  assert(r.t === 'tamam', 'barış aşamasına geçilemedi: ' + r.m);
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
  await beklems(3400);
  assert(fs.readFileSync(KAYIT, 'utf8').includes('Kalıcı özel soru?'), 'özel sorular kayıt dosyasına yazılmadı');

  console.log('✔ sistem testleri geçti');
} finally {
  for (const tc of acikIstemciler) { try { tc.ws.close(); } catch { } }
  sunucu.kill();
  try { fs.unlinkSync(KAYIT); } catch { }
  try { fs.unlinkSync(KAYIT + '.tmp'); } catch { }
}

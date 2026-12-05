import { spawn } from 'child_process';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { fileURLToPath } from 'url';
import WebSocket from 'ws';

const kok = path.dirname(fileURLToPath(import.meta.url));
const kayit = path.join(os.tmpdir(), `harptepe-ganimet-${process.pid}.json`);
const port = 9000 + process.pid % 500;
const bekle = ms => new Promise(r => setTimeout(r, ms));
const assert = (ok, mesaj) => { if (!ok) throw new Error(mesaj); };
async function bekleSart(f, mesaj, sure = 7000) {
  const son = Date.now() + sure;
  while (Date.now() < son) { const sonuc = f(); if (sonuc) return sonuc; await bekle(40); }
  throw new Error(mesaj + '\n' + cikti);
}
let sunucu, cikti = '', ws;
function baslat(yeni) {
  const env = { ...process.env, PORT: String(port), KAYIT: kayit, YONETIM: '123456', HIZLI: '1' };
  if (yeni) env.YENI = '4'; else delete env.YENI;
  sunucu = spawn(process.execPath, ['server.mjs'], { cwd: kok, env, stdio: ['ignore', 'pipe', 'pipe'] });
  sunucu.stdout.on('data', d => { cikti += d; });
  sunucu.stderr.on('data', d => { cikti += d; });
}
async function durdur() {
  if (!sunucu || sunucu.exitCode !== null) return;
  const bitti = new Promise(r => sunucu.once('exit', r));
  sunucu.kill(); await bitti;
}
async function yonetim() {
  ws = new WebSocket(`ws://localhost:${port}`);
  const c = { durum: null, mesajlar: [] };
  ws.on('message', raw => { const m = JSON.parse(raw); c.mesajlar.push(m); if (m.t === 'durum') c.durum = m; });
  await new Promise((r, reject) => { ws.once('open', r); ws.once('error', reject); });
  ws.send(JSON.stringify({ t: 'yonetim', sifre: '123456' }));
  await bekleSart(() => c.durum, 'yönetim bağlanamadı');
  return c;
}

try {
  baslat(true);
  await bekleSart(() => cikti.includes('canlı sunucu'), 'ilk sunucu açılmadı');
  const ilk = await yonetim();
  ws.send(JSON.stringify({ t: 'komut', komut: 'ver', takim: 0, altin: 1, no: 1 }));
  await bekleSart(() => ilk.mesajlar.find(m => m.no === 1 && m.t === 'tamam'), 'örnek oyun kaydedilemedi');
  await bekleSart(() => fs.existsSync(kayit), 'örnek kayıt yazılmadı');
  ws.close(); await durdur();

  const S = JSON.parse(fs.readFileSync(kayit, 'utf8')), map = JSON.parse(fs.readFileSync(path.join(kok, 'public/map.json'), 'utf8'));
  const baslangic = { altin: S.takimlar[0].altin, gida: S.takimlar[0].gida }, z = Date.now();
  S.faz = 'savas'; S.fazBit = null; S.sonGelir = z; S.sonOlay = z;
  S.baskent = { 0: 0, 1: 3 }; S.b[0].sahip = 0; S.b[3].sahip = 1;
  Object.assign(S.b[1], { sahip: 1, asker: 0, yerli: 0, pazar: true, ciftlik: true });
  Object.assign(S.b[2], { sahip: 1, asker: 1, yerli: 0 });
  Object.assign(S.b[4], { sahip: 1, asker: 1000, yerli: 0 });
  S.ordular = [{ id: 1, takim: 0, asker: 100, top: 0, yol: [0, 1], sure: [100], t0: z - 1000, varis: z - 1, hedef: 1, kaynak: 0, tip: 'saldiri' }];
  const cephe = (id, bolge, A, D) => ({ id, bolge, saldiran: 0, savunan: 1, A, D, Aen: A, Den: D, top: 0, bas: z, bit: z + 60000, sonraki: z - 1, ustunluk: .5, bogaz: false, hodri: false, kaynak: 0 });
  S.savaslar = [cephe(2, 2, 5000, 1), cephe(3, 4, 1, 1000)];
  fs.writeFileSync(kayit, JSON.stringify(S));

  cikti = ''; baslat(false);
  await bekleSart(() => cikti.includes('canlı sunucu'), 'kayıtlı sunucu açılmadı');
  const admin = await yonetim();
  const d = await bekleSart(() => {
    const x = admin.durum;
    return x?.b[1].s === 0 && x.b[2].s === 0 && x.savaslar.length === 0 && x;
  }, 'fetihler veya kaybedilen savaş tamamlanmadı');
  const degerli = { İstanbul: 120, Ankara: 80, İzmir: 80, Bursa: 80, Zonguldak: 80, Mersin: 80 };
  const gida = { ova: 16, orman: 8, tepe: 8, dag: 8 };
  const beklenenAltin = baslangic.altin + 5 * ((degerli[map.regions[1].ad] ?? 40) + 60 + (degerli[map.regions[2].ad] ?? 40));
  const beklenenGida = baslangic.gida + 5 * (gida[map.regions[1].arazi] + 36 + gida[map.regions[2].arazi]);
  assert(d.takimlar[0].altin === beklenenAltin && d.takimlar[0].gida === beklenenGida, 'fetih ganimeti üretimin beş katı değil');
  assert(d.b[4].s === 1, 'kaybedilen savaşta bölge el değiştirdi');
  await bekle(600);
  assert(admin.durum.takimlar[0].altin === beklenenAltin && admin.durum.takimlar[0].gida === beklenenGida, 'ganimet birden fazla kez verildi');
  console.log('✔ ganimet testleri geçti: savunmasız fetih, savaş zaferi ve mağlubiyet');
} finally {
  if (ws) ws.close();
  await durdur();
  for (const dosya of [kayit, kayit + '.tmp']) if (fs.existsSync(dosya)) fs.unlinkSync(dosya);
}

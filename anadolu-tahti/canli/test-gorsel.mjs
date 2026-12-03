// Görsel doğrulama: Kahoot tarzı soru overlay'ini gerçek tarayıcıda açıp ekran görüntüsü alır.
// Çalıştırma: node test-gorsel.mjs  (çıktılar /tmp ya da OUT klasörüne png olarak düşer)
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import puppeteer from 'puppeteer-core';

const KOK = path.dirname(fileURLToPath(import.meta.url));
const PORT = 8600 + (process.pid % 300);
const KAYIT = path.join(os.tmpdir(), `at-gorsel-${process.pid}.json`);
const OUT = process.env.OUT || path.join(os.tmpdir(), 'at-gorsel');
fs.mkdirSync(OUT, { recursive: true });
const CHROME = process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe';

const sunucu = spawn(process.execPath, ['server.mjs'], {
  cwd: KOK,
  env: { ...process.env, PORT: String(PORT), HIZLI: '1', YENI: '4', YONETIM: '123456', KAYIT },
  stdio: ['ignore', 'pipe', 'pipe'],
});
let cikti = '';
sunucu.stdout.on('data', d => { cikti += d; });
sunucu.stderr.on('data', d => { cikti += d; });
const bekle = ms => new Promise(r => setTimeout(r, ms));
const hatalar = [];

try {
  for (let i = 0; i < 50 && !cikti.includes('canlı sunucu'); i++) await bekle(100);
  if (!cikti.includes('canlı sunucu')) throw new Error('sunucu açılmadı\n' + cikti);
  const sifre1 = cikti.match(/Kızıl Ejder=(\d+)/)?.[1];
  console.log('takım şifresi:', sifre1);

  const tarayici = await puppeteer.launch({
    executablePath: CHROME, headless: 'new',
    args: ['--no-sandbox', '--disable-dev-shm-usage', '--autoplay-policy=no-user-gesture-required'],
  });
  const konsolYakala = (p, ad) => {
    p.on('console', m => { if (m.type() === 'error') hatalar.push(`${ad} konsol: ${m.text().slice(0, 200)}`); });
    p.on('pageerror', e => hatalar.push(`${ad} SAYFA HATASI: ${String(e).slice(0, 300)}`));
  };

  // --- Oyuncu (telefon boyutu) ---
  const oyuncu = await tarayici.newPage();
  konsolYakala(oyuncu, 'oyuncu');
  await oyuncu.setViewport({ width: 390, height: 844, isMobile: true, hasTouch: true, deviceScaleFactor: 2 });
  await oyuncu.goto(`http://localhost:${PORT}/`, { waitUntil: 'networkidle2' });
  await oyuncu.type('#g-ad', 'Test Padişah');
  await oyuncu.type('#g-sifre', sifre1);
  await oyuncu.evaluate(() => girisYap());
  await bekle(1500);

  // --- Yönetim ---
  const yonetim = await tarayici.newPage();
  konsolYakala(yonetim, 'yonetim');
  await yonetim.setViewport({ width: 1280, height: 900 });
  await yonetim.goto(`http://localhost:${PORT}/yonetim`, { waitUntil: 'networkidle2' });
  await yonetim.type('#sifre', '123456');
  await yonetim.evaluate(() => gir());
  await bekle(1200);
  await yonetim.screenshot({ path: path.join(OUT, '1-yonetim-havuz.png'), fullPage: true });

  // --- Ekran (projeksiyon) ---
  const ekran = await tarayici.newPage();
  konsolYakala(ekran, 'ekran');
  await ekran.setViewport({ width: 1600, height: 900 });
  await ekran.goto(`http://localhost:${PORT}/ekran`, { waitUntil: 'networkidle2' });
  await bekle(1200);

  // --- Soru aç (yönetim üzerinden komut) ---
  await yonetim.evaluate(() => k({ komut: 'soru', kat: 'toprak', sure: 30 }));
  await bekle(1600);
  await oyuncu.screenshot({ path: path.join(OUT, '2-oyuncu-soru-acik.png') });
  await ekran.screenshot({ path: path.join(OUT, '3-ekran-soru-acik.png') });

  // --- Oyuncu bir şıkka dokun (2. şık) ---
  await oyuncu.evaluate(() => { document.querySelectorAll('.sq-sik')[1]?.click(); });
  await bekle(1300);
  await oyuncu.screenshot({ path: path.join(OUT, '4-oyuncu-cevap-sonrasi.png') });

  // --- Soruyu kapat, doğru cevap gösterimi ---
  await yonetim.evaluate(() => k({ komut: 'soruKapat' }));
  await bekle(1300);
  await oyuncu.screenshot({ path: path.join(OUT, '5-oyuncu-sonuc.png') });
  await ekran.screenshot({ path: path.join(OUT, '6-ekran-sonuc.png') });
  await yonetim.screenshot({ path: path.join(OUT, '7-yonetim-izleme.png') });

  // --- Arka planın gerçekten deaktif olduğunu sınamak: overlay varken haritaya tıklama panel açmamalı ---
  const overlayBilgi = await oyuncu.evaluate(() => {
    const s = document.getElementById('soru');
    const r = s.getBoundingClientRect();
    const el = document.elementFromPoint(window.innerWidth / 2, window.innerHeight - 60);
    return { acik: s.classList.contains('acik'), kaplamax: r.width >= window.innerWidth - 2, alttakiEleman: el?.id || el?.className || el?.tagName, zIndex: getComputedStyle(s).zIndex };
  });
  console.log('overlay bilgisi:', JSON.stringify(overlayBilgi));

  // --- Soru dağıtılıp kapatıldıktan sonra overlay kapanıyor mu ---
  await yonetim.evaluate(() => k({ komut: 'odul' }));
  await bekle(1300);
  const kapandiMi = await oyuncu.evaluate(() => !document.getElementById('soru').classList.contains('acik'));
  console.log('ödül sonrası overlay kapandı:', kapandiMi);
  await oyuncu.screenshot({ path: path.join(OUT, '8-oyuncu-soru-sonrasi.png') });

  console.log('çıktılar:', OUT);
  if (hatalar.length) { console.error('\n--- SAYFA HATALARI ---'); hatalar.forEach(h => console.error(h)); process.exitCode = 1; }
  else console.log('✔ sayfa hatası yok');
  await tarayici.close();
} finally {
  sunucu.kill();
  try { fs.unlinkSync(KAYIT); } catch { }
  try { fs.unlinkSync(KAYIT + '.tmp'); } catch { }
}

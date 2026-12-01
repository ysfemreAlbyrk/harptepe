// Tek tıkla başlat: sunucu + ücretsiz internet tüneli + ekranları aç
import { spawn, execSync } from 'child_process';
import fs from 'fs';
import path from 'path';
const KOK = path.dirname(new URL(import.meta.url).pathname);
import net from 'net';
const bosMu = port => new Promise(r => { const t = net.createServer().once('error', () => r(false)).once('listening', () => t.close(() => r(true))).listen(port); });
let PORT = +(process.env.PORT || 8080);
while (!(await bosMu(PORT))) { console.log(`Port ${PORT} dolu, ${PORT + 1} deneniyor…`); PORT++; }
process.env.PORT = PORT;
fs.writeFileSync(path.join(KOK, `.adres-${PORT}`), '');
let acildi = false;
function ekranlariAc() { if (acildi || process.env.NOAC) return; acildi = true; try { execSync(`open "http://localhost:${PORT}/ekran"`); execSync(`open "http://localhost:${PORT}/yonetim"`); } catch { } }
try {
  const cf = spawn('cloudflared', ['tunnel', '--no-autoupdate', '--url', `http://localhost:${PORT}`], { stdio: ['ignore', 'pipe', 'pipe'] });
  const oku = d => { const m = String(d).match(/https:\/\/[a-z0-9-]+\.trycloudflare\.com/); if (m && !fs.readFileSync(path.join(KOK, `.adres-${PORT}`), 'utf8')) { fs.writeFileSync(path.join(KOK, `.adres-${PORT}`), m[0]); console.log(`\n🌍 İnternet adresi (telefonlar buraya): ${m[0]}\n`); setTimeout(ekranlariAc, 1500); } };
  cf.stdout.on('data', oku); cf.stderr.on('data', oku);
  cf.on('exit', () => console.log('⚠ Tünel kapandı; telefonlar aynı Wi-Fi’dan yerel adresle bağlanabilir.'));
  process.on('exit', () => cf.kill());
  process.on('SIGINT', () => { cf.kill(); process.exit(0); });
} catch { console.log('cloudflared bulunamadı; sadece yerel ağ.'); }
setTimeout(ekranlariAc, 12000); // tünel gecikirse yine aç
await import('./server.mjs');

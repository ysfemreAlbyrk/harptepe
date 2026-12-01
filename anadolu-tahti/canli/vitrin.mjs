// Gösterim: botları açar, yarışmaları hızlıca geçip oyunu savaş çağına getirir, sonra çıkar (botlar oynamaya devam eder).
import WebSocket from 'ws';
const U = 'ws://localhost:' + (process.env.PORT || 8080), SIFRE = process.env.YONETIM;
const bek = ms => new Promise(r => setTimeout(r, ms));
const ws = new WebSocket(U); await new Promise(r => ws.on('open', r));
ws.send(JSON.stringify({ t: 'yonetim', sifre: SIFRE }));
const k = o => ws.send(JSON.stringify({ t: 'komut', ...o }));
await bek(1000);
k({ komut: 'tumBot', acik: true });
await bek(8000);
k({ komut: 'faz', faz: 'baskent' }); await bek(12000);
k({ komut: 'faz', faz: 'toprak' });
for (let i = 0; i < 6; i++) { k({ komut: 'soru', kat: 'toprak', sure: 10 }); await bek(10500); k({ komut: 'odul' }); await bek(6000); }
k({ komut: 'faz', faz: 'asker' }); for (let i = 0; i < 2; i++) { k({ komut: 'soru', kat: 'asker', sure: 9 }); await bek(9500); k({ komut: 'odul' }); await bek(2500); }
k({ komut: 'faz', faz: 'kaynak' }); k({ komut: 'soru', kat: 'kaynak', sure: 9 }); await bek(9500); k({ komut: 'odul' }); await bek(2500);
k({ komut: 'faz', faz: 'baris' }); await bek(45000);
k({ komut: 'faz', faz: 'savas' }); await bek(2000);
console.log('Savaş çağı başladı; botlar oynuyor.'); ws.close(); process.exit(0);

// Tünel üzerinden sayfa + websocket + giriş testi
import WebSocket from 'ws';
const U = process.argv[2];
const r = await fetch(U + '/'); console.log('sayfa', r.status, (await r.text()).includes('Anadolu Tahtı') ? 'içerik OK' : 'içerik YOK');
const ws = new WebSocket(U.replace('https', 'wss'));
ws.on('open', () => { console.log('websocket açıldı'); ws.send(JSON.stringify({ t: 'ekran' })); });
ws.on('message', m => { m = JSON.parse(m); if (m.t === 'durum') { console.log('durum geldi · aşama', m.faz, '· takım', m.takimlar.length, '· savaş', m.savaslar.length); process.exit(0); } });
ws.on('error', e => { console.log('HATA', e.message); process.exit(1); });
setTimeout(() => { console.log('ZAMAN AŞIMI'); process.exit(1); }, 15000);

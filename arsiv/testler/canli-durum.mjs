import WebSocket from '/Users/ridvan/code/canli-krallik/.claude/worktrees/canli-cok-oyunculu/anadolu-tahti/canli/node_modules/ws/wrapper.mjs';
const ws = new WebSocket('ws://localhost:' + (process.argv[2] || 8080)); let D;
await new Promise(r => ws.on('open', r));
ws.on('message', m => { m = JSON.parse(m); if (m.t === 'durum') D = m; });
ws.send(JSON.stringify({ t: 'yonetim', sifre: process.argv[3] || '246810' }));
await new Promise(r => setTimeout(r, 1200));
console.log('faz', D?.faz, '| oyuncu', D?.takimlar?.map(t => `${t.ad}:${(t.oyuncular || []).length}`).join(' '));
process.exit(0);

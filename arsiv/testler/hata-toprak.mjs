// Harptepe kural testi v2 (sunucu: PORT=8096 YONETIM=123456)
import WebSocket from '/Users/ridvan/code/canli-krallik/.claude/worktrees/canli-cok-oyunculu/anadolu-tahti/canli/node_modules/ws/wrapper.mjs';
const bek = ms => new Promise(r => setTimeout(r, ms));
const URL = 'ws://localhost:8096';
const baglan = async () => {
  const ws = new WebSocket(URL); let no = 1; const bekleyen = {}; const c = { D: null };
  await new Promise(r => ws.on('open', r));
  ws.on('message', m => { m = JSON.parse(m); if (m.t === 'durum') c.D = m; if ((m.t === 'tamam' || m.t === 'hata') && bekleyen[m.no]) { bekleyen[m.no](m); delete bekleyen[m.no]; } });
  c.gon = o => new Promise(r => { const n = no++; bekleyen[n] = r; ws.send(JSON.stringify({ ...o, no: n })); });
  c.ham = o => ws.send(JSON.stringify(o)); return c;
};
const Y = await baglan(); const D = () => Y.D;
const k = o => Y.gon({ t: 'komut', ...o });
const e = async (takim, x) => { await bek(280); return Y.gon({ t: 'eylem', takim, e: x }); };
const KOM = (await (await fetch('http://localhost:8096/map.json')).json()).regions.map(x => x.komsu);
let gecti = 0, kaldi = 0;
const kontrol = (ad, ok, ek = '') => { console.log((ok ? '✔' : '✘') + ' ' + ad + (ek ? ' — ' + ek : '')); ok ? gecti++ : kaldi++; };
Y.ham({ t: 'yonetim', sifre: '123456' }); await bek(800);
await k({ komut: 'yeniOyun', takimSayisi: 4 }); await bek(1500);
Y.ham({ t: 'yonetim', sifre: '123456' }); await bek(800);
const bosIl = () => D().b.map((b, i) => i).filter(i => D().b[i].s == null);
const soruCevap = async (kat, cevaplar) => { await k({ komut: 'soru', kat, sure: 20 }); await bek(300); const dq = D().quiz.dogru; for (const [t, d] of cevaplar) { await e(t, { tur: 'cevap', sik: d ? dq : (dq + 1) % 4 }); await bek(60); } await k({ komut: 'soruKapat' }); await k({ komut: 'odul' }); await bek(300); };

// 1) Başkentler (hızlı)
await k({ komut: 'faz', faz: 'baskent' }); await bek(300);
await soruCevap('baskent', [[0, 1], [1, 1], [2, 1], [3, 1]]);
for (const t of D().secim.sira) { for (const i of bosIl().filter(i => !KOM[i].some(j => D().b[j].s != null && D().takimlar[D().b[j].s]?.baskent === j))) { const r = await e(t, { tur: 'baskent', bolge: i }); if (r.t === 'tamam') break; } }
await bek(300); kontrol('Dört krallığın başkenti kuruldu', D().takimlar.every(t => t.baskent != null));

// 2) Toprak: 3 soruda bir tur, sırayla 10 sn, yalnız Padişah/Sadrazam
await k({ komut: 'faz', faz: 'toprak' }); await bek(200);
await soruCevap('toprak', [[1, 1], [3, 1]]);
kontrol('1. toprak sorusundan sonra seçim açılmaz', !D().toprakP);
await soruCevap('toprak', [[1, 1], [3, 1]]);
kontrol('2. toprak sorusundan sonra da açılmaz', !D().toprakP);
await soruCevap('toprak', [[3, 1], [1, 1]]);
const P = D().toprakP;
kontrol('3. sorudan sonra seçim turu açıldı: sıra çok hakkı olan önce [1,3], ilk sıra 10 sn', P && JSON.stringify(P.sira) === '[1,3]' && P.sira[P.i] === 1 && Math.abs(P.bit - D().z - 10000) < 1500, JSON.stringify(P) + ` hak1=${D().takimlar[1].toprakHak} hak3=${D().takimlar[3].toprakHak}`);
const komsuBos = t => { const ts = D().b.map((b, i) => b.s === t ? i : -1).filter(i => i >= 0); const kom = bosIl().filter(i => ts.some(j => KOM[j].includes(i))); return (kom.length ? kom : bosIl())[0]; };
let r = await e(3, { tur: 'toprak', bolge: komsuBos(3) }); kontrol('Sırası olmayan krallık seçemez', r.t === 'hata' && /Sıra/.test(r.m), r.m);
const O = await baglan(); O.ham({ t: 'giris', ad: 'Test Serasker', sifre: D().takimlar[1].sifre, rol: 'Serasker' }); await bek(600);
r = await O.gon({ t: 'eylem', e: { tur: 'toprak', bolge: komsuBos(1) } }); kontrol('Serasker toprak seçemez (yalnız Padişah/Sadrazam)', r.t === 'hata' && /Padişah/.test(r.m), r.m);
for (let n = 0; n < 6; n++) { const b = komsuBos(1); r = await e(1, { tur: "toprak", bolge: b }); console.log("seçim", b, r.t, r.m, D().takimlar[1].toprakHak, JSON.stringify(D().toprakP)); }
process.exit(0);
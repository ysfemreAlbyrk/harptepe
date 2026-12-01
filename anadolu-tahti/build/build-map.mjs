// Gerçek il sınırlarından 60 oyun bölgesi üretir (bazı iller komşusuyla birleşir).
import pc from 'polygon-clipping';
import fs from 'fs';

const K = 60, KY = 78, LON0 = 25.6, LAT0 = 42.3;
const P = ([lon, lat]) => [+((lon - LON0) * K).toFixed(1), +((LAT0 - lat) * KY).toFixed(1)];

// [ad, arazi, bölge-grubu]
const R = [
  ['Edirne','ova','trakya'],['Kırklareli','orman','trakya'],['Tekirdağ','ova','trakya'],['İstanbul','ova','trakya'],
  ['Kocaeli','tepe','marmara'],['Sakarya','ova','marmara'],['Bursa','dag','marmara'],['Balıkesir','tepe','marmara'],['Çanakkale','tepe','marmara'],
  ['İzmir','ova','ege'],['Manisa','ova','ege'],['Aydın','ova','ege'],['Muğla','dag','ege'],['Denizli','tepe','ege'],['Kütahya','dag','ege'],['Afyon','ova','ege'],
  ['Antalya','dag','akdeniz'],['Isparta','dag','akdeniz'],['Mersin','dag','akdeniz'],['Adana','ova','akdeniz'],['Hatay','dag','akdeniz'],['Kahramanmaraş','dag','akdeniz'],
  ['Eskişehir','ova','ic'],['Ankara','ova','ic'],['Konya','ova','ic'],['Aksaray','ova','ic'],['Niğde','dag','ic'],['Nevşehir','tepe','ic'],['Yozgat','tepe','ic'],['Kayseri','dag','ic'],['Sivas','dag','ic'],['Çankırı','tepe','ic'],
  ['Bolu','orman','karadeniz'],['Zonguldak','orman','karadeniz'],['Kastamonu','orman','karadeniz'],['Sinop','orman','karadeniz'],['Çorum','tepe','karadeniz'],['Samsun','ova','karadeniz'],['Tokat','tepe','karadeniz'],['Ordu','orman','karadeniz'],['Giresun','orman','karadeniz'],['Trabzon','dag','karadeniz'],['Rize','dag','karadeniz'],['Artvin','dag','karadeniz'],
  ['Erzincan','dag','dogu'],['Erzurum','dag','dogu'],['Kars','tepe','dogu'],['Ağrı','dag','dogu'],['Malatya','tepe','dogu'],['Elazığ','tepe','dogu'],['Muş','ova','dogu'],['Van','tepe','dogu'],['Bitlis','dag','dogu'],['Hakkari','dag','dogu'],
  ['Gaziantep','ova','gdogu'],['Adıyaman','tepe','gdogu'],['Şanlıurfa','ova','gdogu'],['Diyarbakır','ova','gdogu'],['Mardin','tepe','gdogu'],['Şırnak','dag','gdogu'],
];
const BIRLES = {Kırıkkale:'Ankara',Bilecik:'Bursa',Yalova:'Kocaeli',Düzce:'Bolu',Bartın:'Zonguldak',Karabük:'Zonguldak',Kilis:'Gaziantep',Osmaniye:'Adana',Iğdır:'Ağrı',Ardahan:'Kars',Bayburt:'Erzurum',Gümüşhane:'Trabzon',Tunceli:'Erzincan',Bingöl:'Muş',Batman:'Diyarbakır',Siirt:'Bitlis',Amasya:'Tokat',Uşak:'Kütahya',Burdur:'Isparta',Karaman:'Mersin',Kırşehir:'Nevşehir'};

const geo = JSON.parse(fs.readFileSync(new URL('./assets/tr.json', import.meta.url)));
const il = {};
for (const f of geo.features) { const g = f.geometry; il[f.properties.name] = g.type === 'Polygon' ? [g.coordinates] : g.coordinates; }
const idx = Object.fromEntries(R.map((r, i) => [r[0], i]));
const uyeler = R.map(r => [r[0]]);
for (const [a, b] of Object.entries(BIRLES)) uyeler[idx[b]].push(a);
for (const n of Object.keys(il)) if (idx[n] == null && !BIRLES[n]) throw new Error('eşlenmemiş il ' + n);

// il komşuluğu: iki ilin köşeleri 0.03° yakınsa komşu
const pts = {}; for (const n in il) pts[n] = il[n].flatMap(poly => poly[0]);
const bbox = {}; for (const n in pts) { const xs = pts[n].map(p => p[0]), ys = pts[n].map(p => p[1]); bbox[n] = [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)]; }
const ilKomsu = (a, b) => { const A = bbox[a], B = bbox[b]; if (A[0] > B[2] + .05 || B[0] > A[2] + .05 || A[1] > B[3] + .05 || B[1] > A[3] + .05) return false;
  for (const p of pts[a]) for (const q of pts[b]) if (Math.abs(p[0] - q[0]) < .03 && Math.abs(p[1] - q[1]) < .03) return true; return false; };

const adj = R.map(() => new Set());
const adlar = Object.keys(il);
for (let i = 0; i < adlar.length; i++) for (let j = i + 1; j < adlar.length; j++) {
  const a = adlar[i], b = adlar[j]; const ra = idx[a] ?? idx[BIRLES[a]], rb = idx[b] ?? idx[BIRLES[b]];
  if (ra === rb) continue; if (ilKomsu(a, b)) { adj[ra].add(rb); adj[rb].add(ra); }
}

function pip(pt, ring) { let [x, y] = pt, c = false; for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) { const [xi, yi] = ring[i], [xj, yj] = ring[j]; if ((yi > y) != (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) c = !c; } return c; }
function segDist(p, a, b) { const dx = b[0] - a[0], dy = b[1] - a[1]; let t = ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / (dx * dx + dy * dy || 1); t = Math.max(0, Math.min(1, t)); return Math.hypot(p[0] - a[0] - t * dx, p[1] - a[1] - t * dy); }
function etiketNoktasi(mp) { // en büyük parçada kenarlardan en uzak nokta
  let best = null, bd = -1;
  const area = r => Math.abs(r.reduce((s, p, i) => { const q = r[(i + 1) % r.length]; return s + p[0] * q[1] - q[0] * p[1]; }, 0) / 2);
  const poly = mp.slice().sort((a, b) => area(b[0]) - area(a[0]))[0];
  const ring = poly[0]; const xs = ring.map(p => p[0]), ys = ring.map(p => p[1]);
  const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  const st = Math.max((x1 - x0), (y1 - y0)) / 40;
  for (let x = x0; x <= x1; x += st) for (let y = y0; y <= y1; y += st) {
    if (!pip([x, y], ring) || poly.slice(1).some(h => pip([x, y], h))) continue;
    let d = Infinity; for (const r of poly) for (let i = 0; i < r.length - 1; i++) d = Math.min(d, segDist([x, y], r[i], r[i + 1]));
    if (d > bd) { bd = d; best = [x, y]; }
  }
  return best;
}

const regions = R.map((r, i) => {
  const parcalar = uyeler[i].map(n => il[n].map(poly => poly.map(ring => ring.map(P))));
  const birlesik = pc.union(...parcalar);
  const d = birlesik.map(poly => poly.map(ring => 'M' + ring.slice(0, -1).map(p => p[0] + ',' + p[1]).join('L') + 'Z').join('')).join('');
  const [x, y] = etiketNoktasi(birlesik);
  return { id: i, ad: r[0], arazi: r[1], grup: r[2], iller: uyeler[i].slice(1), x: +x.toFixed(1), y: +y.toFixed(1), d };
});
const tum = pc.union(...regions.map((_, i) => uyeler[i].flatMap(n => il[n].map(poly => poly.map(ring => ring.map(P))))));
const outline = tum.map(poly => poly.map(ring => 'M' + ring.slice(0, -1).map(p => p[0] + ',' + p[1]).join('L') + 'Z').join('')).join('');

const bogaz = [['İstanbul', 'Kocaeli'], ['Çanakkale', 'Tekirdağ'], ['Çanakkale', 'Edirne']].map(([a, b]) => [idx[a], idx[b]]).filter(([a, b]) => adj[a].has(b));
const out = { regions: regions.map((r, i) => ({ ...r, komsu: [...adj[i]].sort((a, b) => a - b) })), bogaz, outline,
  resim: { x: +((25.4 - LON0) * K).toFixed(1), y: +((LAT0 - 42.5) * KY).toFixed(1), w: +(19.6 * K).toFixed(1), h: +(7 * KY).toFixed(1) } };
fs.writeFileSync(new URL('./map.json', import.meta.url), JSON.stringify(out));
console.log('bölge', regions.length, 'boyut', (JSON.stringify(out).length / 1024).toFixed(0) + 'KB', 'boğaz', bogaz.length);
for (const r of out.regions) if (!r.komsu.length) console.log('KOMŞUSUZ', r.ad);
console.log(out.regions.map(r => r.ad + ':' + r.komsu.map(k => out.regions[k].ad).join(',')).join('\n'));

// Ortak harita çizici (projeksiyon + telefon)
const NS = 'http://www.w3.org/2000/svg';
const el = (tag, at = {}, ust) => { const e = document.createElementNS(NS, tag); for (const k in at) e.setAttribute(k, at[k]); if (ust) ust.appendChild(e); return e; };
const IMG = { saray: 'img/3d/saray.png', sur: 'img/3d/sur.png', kule: 'img/3d/beylik.png', pazar: 'img/3d/pazar.png', kisla: 'img/3d/kisla.png', ciftlik: 'img/3d/ciftlik.png', top: 'img/3d/top.png', mancinik: 'img/3d/mancinik.png', asker: 'img/3d/asker.png', asker2: 'img/3d/asker.png', agac: 'img/medievalEnvironment_03.png', kaya: 'img/medievalEnvironment_10.png', tepe: 'img/medievalEnvironment_15.png' };
const ARMA_AD = ['dragon-head', 'eagle-emblem', 'stag-head', 'lion', 'barn-owl', 'hawk-emblem', 'dolphin', 'rose', 'bear-head', 'wolf-head', 'ram', 'horse-head'];
const ARAZI_AD = { ova: 'Ova', orman: 'Orman', tepe: 'Tepelik', dag: 'Dağlık' };
const ARAZI_NOT = { ova: '1 saldıran = 1 savunan', orman: '5 saldıran = 4 savunan', tepe: '7 saldıran = 5 savunan', dag: '5 saldıran = 3 savunan' };
let ARMA = [];
let armaYukleme;
async function armalarYukle() {
  if (!armaYukleme) armaYukleme = Promise.all(ARMA_AD.map(async n => { const s = await (await fetch('img/' + n + '.svg')).text(); return [...s.matchAll(/<path[^>]*\sd="([^"]+)"/g)].map(x => x[1]).filter(x => x !== 'M0 0h512v512H0z').join(' '); })).then(a => ARMA = a).catch(e => { armaYukleme = null; throw e; });
  return armaYukleme;
}
function armaSVG(i, renk, boy = 24) {
  return `<svg class="arma" width="${boy}" height="${boy * 1.18}" viewBox="0 0 100 118"><path d="M6 6h88v46c0 34-22 52-44 62C28 104 6 86 6 52z" fill="${renk}" stroke="#e8c66a" stroke-width="7"/><g transform="translate(20,18) scale(.117)"><path d="${ARMA[i % 12] || ''}" fill="#fff" stroke="#1a1206" stroke-width="10" paint-order="stroke"/></g></svg>`;
}
const askerImg = t => t == null ? IMG.asker : `img/3d/asker${t % 12}.png`;
const topSVG = (x, y, s, ust) => { const im = el('image', { href: IMG.top, x: x - 9 * s, y: y - 9 * s, width: 18 * s, height: 18 * s, class: 'sprite' }, ust); return im;
};
const eskiTopSVG = (x, y, s, ust) => { const g = el('g', { transform: `translate(${x},${y}) scale(${s})`, class: 'sprite' }, ust); el('rect', { x: -7, y: -3, width: 13, height: 5, rx: 2, fill: '#2b2b2b', transform: 'rotate(-18)' }, g); el('circle', { cx: -3, cy: 3, r: 3.2, fill: '#6b4a24', stroke: '#2a1a08', 'stroke-width': .8 }, g); el('circle', { cx: 3, cy: 3, r: 3.2, fill: '#6b4a24', stroke: '#2a1a08', 'stroke-width': .8 }, g); return g; };

class Harita {
  constructor(svg, { mod = 'ekran', onTik } = {}) { this.svg = svg; this.mod = mod; this.onTik = onTik; this.secili = new Set(); this.hedefler = new Set(); this.kaynak = null; this.fark = 0; this.kam = null; this.aktif = true; }
  async kur() {
    this.MAP = await (await fetch('map.json')).json(); this.REG = this.MAP.regions; await armalarYukle();
    const svg = this.svg, Rm = this.MAP.resim; this.tam = [Rm.x, Rm.y, Rm.w, Rm.h]; svg.setAttribute('viewBox', this.tam.join(' '));
    svg.innerHTML = '';
    const defs = el('defs', {}, svg);
    defs.innerHTML = `<pattern id="tarama" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><line x1="0" y1="0" x2="0" y2="6" stroke="#5a4a32" stroke-width="1.6" opacity=".45"/></pattern>
      <mask id="disMaske"><rect x="-50" y="-50" width="1300" height="650" fill="#fff"/><path d="${this.MAP.outline}" fill="#000"/></mask>
      <marker id="okucu" viewBox="0 0 10 10" refX="6" refY="5" markerWidth="4" markerHeight="4" orient="auto"><path d="M0 0L10 5L0 10z" fill="context-stroke"/></marker>`;
    el('image', { href: 'img/relief.jpg', x: Rm.x, y: Rm.y, width: Rm.w, height: Rm.h, preserveAspectRatio: 'none' }, svg);
    el('rect', { x: Rm.x, y: Rm.y, width: Rm.w, height: Rm.h, fill: '#f3eee2', opacity: .5, mask: 'url(#disMaske)', 'pointer-events': 'none' }, svg);
    [['K A R A D E N İ Z', 300, 40, 0], ['A K D E N İ Z', 430, 512, 0], ['E G E', 14, 300, -90]].forEach(([t, x, y, r]) => { const e = el('text', { x, y, class: 'deniz-ad' }, svg); e.textContent = t; if (r) e.setAttribute('transform', `rotate(${r} ${x} ${y})`); });
    this.kBolge = el('g', {}, svg);
    this.REG.forEach((r, i) => { const p = el('path', { d: r.d, class: 'bolge', 'data-i': i }, this.kBolge); p.addEventListener('click', ev => { if (this._surukledi) return; this.onTik && this.onTik(i, ev); }); });
    el('path', { d: this.MAP.outline, fill: 'none', stroke: '#3b2a14', 'stroke-width': 1.4, 'pointer-events': 'none' }, svg);
    this.kArazi = el('g', { 'pointer-events': 'none' }, svg);
    this.REG.forEach(r => { const h = { dag: IMG.kaya, orman: IMG.agac, tepe: IMG.tepe }[r.arazi]; if (h) this.img(this.kArazi, h, r.x + 17, r.y + 11, this.mod === 'oyuncu' ? 19 : 16); });
    this.kIttifak = el('g', { 'pointer-events': 'none' }, svg);
    this.kUst = el('g', { 'pointer-events': 'none' }, svg);
    this.kSavas = el('g', { 'pointer-events': 'none' }, svg);
    this.kOrdu = el('g', { 'pointer-events': 'none' }, svg);
    this.kEfekt = el('g', { 'pointer-events': 'none' }, svg);
    if (this.mod === 'oyuncu' || this.mod === 'yonetim') {
      svg.setAttribute('preserveAspectRatio', 'xMidYMid slice');
      this.kaydirmaKur();
      this.kam = this.sigdirmaKare(); svg.setAttribute('viewBox', this.kam.join(' '));
      // #oyun başta gizli olduğu için ekran oranı geç ölçülebilir; boyut değişince oranı yeniden uygula
      new ResizeObserver(() => { if (!this.kam || !this.aktif || this.kamHedef) return; this.kam = this.sinirla(this.kam); svg.setAttribute('viewBox', this.kam.join(' ')); }).observe(svg);
    }
    requestAnimationFrame(() => this.animasyon());
  }
  img(ust, href, x, y, w, cls = 'sprite') { return el('image', { href, x: x - w / 2, y: y - w / 2, width: w, height: w, class: cls }, ust); }
  sinir(a, b) { const A = this.REG[a], B = this.REG[b]; return [A.x + (B.x - A.x) * .55, A.y + (B.y - A.y) * .55]; }
  renk(t) { return this.D?.takimlar[t]?.renk || '#6b6253'; }
  ciz(D, benim) {
    if (this.D !== D) this.fark = D.z - Date.now();
    this.D = D; this.benim = benim;
    const key = JSON.stringify([D.faz, D.b, D.ittifak, D.takimlar.map(t => [t.renk, t.baskent]), D.savaslar, benim, this.kaynak, [...this.hedefler]]);
    if (key === this.cizKey) return;
    this.cizKey = key;
    const REG = this.REG;
    this.kBolge.querySelectorAll('path').forEach(p => {
      const i = +p.dataset.i, b = D.b[i];
      p.style.fill = b.s != null ? this.renk(b.s) : (['baris', 'savas', 'taht', 'bitti'].includes(D.faz) ? 'url(#tarama)' : 'rgba(255,255,255,0.01)');
      p.style.fillOpacity = b.s != null ? .6 : 1;
      p.classList.toggle('sahipli', b.s != null); p.classList.toggle('benim', benim != null && b.s === benim);
      p.classList.toggle('kaynak', this.kaynak === i); p.classList.toggle('hedef', this.hedefler.has(i)); p.classList.toggle('kilitli', !!b.kl);
    });
    this.kIttifak.innerHTML = '';
    for (const [a, b] of D.ittifak) { const x = D.takimlar[a].baskent ?? D.b.findIndex(q => q.s === a), y = D.takimlar[b].baskent ?? D.b.findIndex(q => q.s === b); if (x < 0 || y < 0) continue; el('path', { class: 'ittifak', d: `M${REG[x].x},${REG[x].y}Q${(REG[x].x + REG[y].x) / 2},${Math.min(REG[x].y, REG[y].y) - 50} ${REG[y].x},${REG[y].y}` }, this.kIttifak); }
    const u = this.kUst; u.innerHTML = '';
    const baskent = {}; D.takimlar.forEach(t => { if (t.baskent != null) baskent[t.baskent] = t.id; });
    const savasBolge = new Set(D.savaslar.map(v => v.bolge));
    REG.forEach((r, i) => {
      const b = D.b[i], isB = baskent[i] != null;
      if (isB) this.saray(u, r.x, r.y - 12, baskent[i]);
      else if (b.s == null && ['baris', 'savas', 'taht', 'bitti'].includes(D.faz)) this.img(u, IMG.kule, r.x - 15, r.y + 1, 20);
      const et = el('text', { x: r.x, y: isB ? r.y + 22 : r.y - 9, class: 'etiket' + (b.s != null && ['#2b3a8f', '#4a4a4a', '#8b5a2b', '#8a4fc8'].includes(this.renk(b.s)) ? ' koyu' : '') }, u); et.textContent = r.ad;
      const goster = b.s != null || (['baris', 'savas', 'taht', 'bitti'].includes(D.faz));
      if (goster && !savasBolge.has(i)) {
        const kx = isB ? r.x + 19 : r.x, ky = isB ? r.y - 2 : r.y + 5;
        const g = el('g', { class: 'kalkan', transform: `translate(${kx},${ky})` }, u);
        el('path', { d: 'M-10-9h20v7c0 7-5 11-10 13c-5-2-10-6-10-13z', fill: '#1b1f2a', stroke: b.s != null ? this.renk(b.s) : '#6b6253', 'stroke-width': 2.2 }, g);
        let yaz = '?'; if (b.a != null) yaz = b.a; else if (b.i != null) yaz = '≈' + b.i;
        if (b.y != null && b.s != null) { const yt = el('text', { x: 0, y: 17, class: 'sayac-yazi', style: 'font-size:6.5px' }, g); yt.textContent = '🛡' + b.y; }
        const t = el('text', { y: 1 }, g); t.textContent = yaz; if (String(yaz).length > 2) t.style.fontSize = '7.5px';
        if (b.kl) { const k = el('text', { x: 13, y: -8, class: 'ikon' }, g); k.textContent = '🔒'; }
      }
      const yapi = [b.sur && IMG.sur, b.pz && IMG.pazar, b.ks && IMG.kisla, b.cf && IMG.ciftlik].filter(Boolean);
      yapi.forEach((h, j) => this.img(u, h, r.x - ((yapi.length - 1) * 8.5) + j * 17, r.y + (isB ? 34 : 25), 18));
      if (b.top) { topSVG(r.x - 17, r.y + 15, 1, u); if (b.top > 1) { const t = el('text', { x: r.x - 22, y: r.y + 12, class: 'etiket', style: 'font-size:7px' }, u); t.textContent = '×' + b.top; } }
    });
    this.savasCiz();
  }
  saray(ust, x, y, tid) {
    const renk = this.renk(tid), g = el('g', { transform: `translate(${x},${y})` }, ust);
    el('ellipse', { cx: 0, cy: 9, rx: 16, ry: 4, fill: 'rgba(0,0,0,.25)' }, g);
    this.img(g, IMG.saray, 0, -6, 48);
    el('line', { x1: 0, y1: -18, x2: 0, y2: -36, stroke: '#2a1a08', 'stroke-width': 1.3 }, g);
    const b = el('g', { transform: 'translate(0,-36)' }, g); el('path', { class: 'bayrak', d: 'M0 0h14l-3.5 4l3.5 4h-14z', fill: renk, stroke: '#1a1206', 'stroke-width': .8 }, b);
    const a = el('g', { transform: 'translate(-31,-16) scale(.17)' }, g);
    el('path', { d: 'M6 6h88v46c0 34-22 52-44 62C28 104 6 86 6 52z', fill: renk, stroke: '#e8c66a', 'stroke-width': 7 }, a);
    const e = el('g', { transform: 'translate(20,18) scale(.117)' }, a); el('path', { d: ARMA[tid % 12] || '', fill: '#fff' }, e);
  }
  savasCiz() {
    const L = this.kSavas; L.innerHTML = ''; this.savasEl = [];
    for (const v of this.D.savaslar) {
      const [mx, my] = this.sinir(v.kaynak ?? v.bolge, v.bolge); const r = this.REG[v.bolge];
      const g = el('g', {}, L);
      el('circle', { cx: r.x, cy: r.y, r: 16, fill: 'rgba(200,30,20,.18)', stroke: '#ff5a3a', 'stroke-width': 1.5, 'stroke-dasharray': '3 3', class: 'kusatma' }, g);
      const birlik = [];
      for (let k = 0; k < 3; k++) { const u = this.img(g, askerImg(v.saldiran), mx - 8 - k * 4, my - 1 + (k - 1) * 6, 15); birlik.push({ el: u, x: mx - 8 - k * 4, y: my - 1 + (k - 1) * 6, w: 15 }); }
      for (let k = 0; k < 3; k++) { const u = this.img(g, askerImg(v.savunan), mx + 8 + k * 4, my - 1 + (k - 1) * 6, 15); u.setAttribute('transform', `scale(-1,1) translate(${-2 * (mx + 8 + k * 4)},0)`); birlik.push({ el: u, x: mx + 8 + k * 4, y: my - 1 + (k - 1) * 6, w: 15 }); }
      if (v.top) topSVG(mx - 22, my + 9, 1.2, g); else this.img(g, IMG.mancinik, mx - 24, my + 8, 16);
      const kilic = el('text', { x: mx, y: my, class: 'savas-ikon' }, g); kilic.textContent = '⚔️';
      const bw = 34; const bar = el('g', { transform: `translate(${mx - bw / 2},${my - 24})` }, g);
      el('rect', { width: bw, height: 5, fill: this.renk(v.savunan), stroke: '#1a1206', 'stroke-width': .6 }, bar);
      const sol = el('rect', { width: bw * v.u, height: 5, fill: this.renk(v.saldiran) }, bar);
      const sure = el('text', { x: mx, y: my - 27, class: 'sayac-yazi' }, g);
      let sayi = ''; if (v.A != null) sayi += 'Sen ' + v.A; if (v.D != null) sayi += (sayi ? ' · ' : '') + 'Sen ' + v.D;
      const sy = sayi ? el('text', { x: mx, y: my + 22, class: 'sayac-yazi', style: 'font-size:7px' }, g) : null; if (sy) sy.textContent = sayi;
      if (v.hodri) { const h = el('text', { x: mx + 22, y: my - 18, class: 'ikon' }, g); h.textContent = '🔥'; }
      this.savasEl.push({ v, kilic, sure, birlik, sol, bw });
    }
  }
  animasyon() {
    if (!this.aktif) return;
    const now = performance.now(), z = Date.now() + this.fark, t = now / 1000;
    if (this.D && this.gorunur !== false && now - (this.sonAnimasyon || 0) >= 33) {
      this.sonAnimasyon = now;
      for (const s of this.savasEl || []) {
        s.kilic.setAttribute('font-size', 15 + Math.sin(t * 9) * 3);
        const kalan = Math.max(0, s.v.bit - z); s.sure.textContent = '⏳ ' + Math.floor(kalan / 60000) + ':' + String(Math.floor(kalan / 1000) % 60).padStart(2, '0');
        s.birlik.forEach((b, k) => { const dx = Math.sin(t * 7 + k) * 1.6, dy = Math.cos(t * 9 + k * 2) * 1.2; b.el.setAttribute('x', b.x - b.w / 2 + dx); b.el.setAttribute('y', b.y - b.w / 2 + dy); });
      }
      this.orduCiz(z);
    }
    if (this.kamHedef) this.kameraAdim();
    if (this.iner && this.kam) {
      const simdi = performance.now(), dt = Math.min(50, simdi - this.iner.son); this.iner.son = simdi;
      const r = this.svg.getBoundingClientRect(), sux = r.width / this.kam[2] || 1, suy = r.height / this.kam[3] || 1;
      const nx = this.kam[0] - this.iner.x * dt / sux, ny = this.kam[1] - this.iner.y * dt / suy;
      const v = this.sinirla([nx, ny, this.kam[2], this.kam[3]]);
      const carpti = Math.abs(v[0] - nx) > .01 || Math.abs(v[1] - ny) > .01;
      this.kam = v; this.svg.setAttribute('viewBox', this.kam.join(' '));
      const sonme = Math.pow(.5, dt / 170); this.iner.x *= sonme; this.iner.y *= sonme;
      if (carpti || Math.hypot(this.iner.x, this.iner.y) < .04) this.iner = null;
    }
    requestAnimationFrame(() => this.animasyon());
  }
  orduCiz(z) {
    const L = this.kOrdu, goruldu = new Set();
    this.orduEl = this.orduEl || new Map();
    for (const o of this.D.ordular) {
      const A = this.REG[o.a], B = this.REG[o.b ?? o.hedef]; if (!A || !B) continue;
      let p = o.p; if (o.hopBas && !o.bekliyor) p = Math.max(0, Math.min(1, (z - o.hopBas) / (o.hopBit - o.hopBas)));
      if (!isFinite(p)) p = o.p || 0;
      const x = A.x + (B.x - A.x) * p, y = A.y + (B.y - A.y) * p; if (!isFinite(x) || !isFinite(y)) continue;
      const renk = this.renk(o.takim), H = this.REG[o.hedef], yurume = Math.sin(z / 120) * 1.5;
      let r = this.orduEl.get(o.id);
      if (r && (!!r.top !== !!o.top || r.takim !== o.takim)) { r.g.remove(); r.cizgi?.remove(); this.orduEl.delete(o.id); r = null; }
      if (!r) {
        const cizgi = (o.takim === this.benim || this.mod === 'ekran' || this.mod === 'yonetim') ? el('line', { stroke: renk, 'stroke-width': 1.6, 'stroke-dasharray': '4 3', opacity: .75, 'marker-end': 'url(#okucu)' }, L) : null;
        const g = el('g', {}, L);
        const im1 = this.img(g, askerImg(o.takim), -5, -5, 15), im2 = this.img(g, askerImg(o.takim), 5, -5, 15);
        const top = o.top ? topSVG(0, 6, .9, g) : null;
        el('line', { x1: 0, y1: -10, x2: 0, y2: -28, stroke: '#2a1a08', 'stroke-width': 1.2 }, g);
        el('path', { d: 'M0 -28h12l-3 3.5l3 3.5h-12z', fill: renk, stroke: '#1a1206', 'stroke-width': .7, class: 'bayrak' }, g);
        const sayi = el('text', { x: 0, y: 14, class: 'sayac-yazi', style: 'font-size:7.5px' }, g);
        const sure = el('text', { x: 0, y: -31, class: 'sayac-yazi', style: 'font-size:7px' }, g);
        const bekle = el('text', { x: 10, y: -12, class: 'ikon' }, g); bekle.textContent = '⏸';
        r = { g, cizgi, im1, im2, top, sayi, sure, bekle, takim: o.takim };
        this.orduEl.set(o.id, r);
      }
      goruldu.add(o.id);
      if (r.cizgi && H) { r.cizgi.setAttribute('x1', x); r.cizgi.setAttribute('y1', y); r.cizgi.setAttribute('x2', H.x); r.cizgi.setAttribute('y2', H.y); }
      r.g.setAttribute('transform', `translate(${x},${y})`);
      r.im1.setAttribute('x', -5 - 7.5); r.im1.setAttribute('y', -5 + yurume - 7.5);
      r.im2.setAttribute('x', 5 - 7.5); r.im2.setAttribute('y', -5 - yurume - 7.5);
      if (o.asker != null) { r.sayi.textContent = o.asker; r.sayi.removeAttribute('display'); } else r.sayi.setAttribute('display', 'none');
      if (o.varis && o.takim === this.benim) { r.sure.textContent = Math.max(0, Math.ceil((o.varis - z) / 1000)) + ' sn'; r.sure.removeAttribute('display'); } else r.sure.setAttribute('display', 'none');
      if (o.bekliyor) r.bekle.removeAttribute('display'); else r.bekle.setAttribute('display', 'none');
    }
    for (const [id, r] of this.orduEl) if (!goruldu.has(id)) { r.g.remove(); r.cizgi?.remove(); this.orduEl.delete(id); }
  }
  efekt(tur, bolge, renk) {
    const r = this.REG[bolge]; if (!r) return; const L = this.kEfekt;
    const p = this.kBolge.querySelector(`[data-i="${bolge}"]`); if (p) { p.classList.remove('flas'); void p.getBBox(); p.classList.add('flas'); setTimeout(() => p.classList.remove('flas'), 1500); }
    if (tur === 'fetih' || tur === 'baskent') {
      const g = el('g', { transform: `translate(${r.x},${r.y - 6})`, class: 'pop' }, L);
      el('line', { x1: 0, y1: 0, x2: 0, y2: -26, stroke: '#2a1a08', 'stroke-width': 1.6 }, g);
      el('path', { class: 'bayrak', d: 'M0 -26h16l-4 5l4 5h-16z', fill: renk || '#fff', stroke: '#1a1206', 'stroke-width': .8 }, g);
      for (let k = 0; k < 14; k++) { const c = el('circle', { cx: r.x, cy: r.y, r: 2, fill: k % 2 ? '#ffd23f' : (renk || '#fff') }, L); const a = Math.random() * 6.28, d = 20 + Math.random() * 25; c.animate([{ transform: 'translate(0,0)', opacity: 1 }, { transform: `translate(${Math.cos(a) * d}px,${Math.sin(a) * d}px)`, opacity: 0 }], { duration: 1100, easing: 'ease-out' }).onfinish = () => c.remove(); }
      setTimeout(() => g.remove(), 3500);
    }
    if (tur === 'direnis') { const t = el('text', { x: r.x, y: r.y - 14, class: 'savas-ikon pop', 'font-size': 22 }, L); t.textContent = '🛡️'; setTimeout(() => t.remove(), 2500); }
    if (tur === 'savas') { const t = el('text', { x: r.x, y: r.y, class: 'savas-ikon pop', 'font-size': 30 }, L); t.textContent = '🔥'; setTimeout(() => t.remove(), 1500); }
  }
  kameraGit(x, y, w) { const oran = this.haritaOran(); this.iner = null; this.kamBas = (this.kam || this.tam).slice(); this.kamHedef = x == null ? (this.mod === 'oyuncu' || this.mod === 'yonetim' ? this.sigdirmaKare() : this.tam.slice()) : [x - w / 2, y - w * oran / 2, w, w * oran]; this.kamT0 = performance.now(); }
  kameraAdim() { const p = Math.min(1, (performance.now() - this.kamT0) / 800), q = p < .5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2; this.kam = this.kamBas.map((v, i) => v + (this.kamHedef[i] - v) * q); this.svg.setAttribute('viewBox', this.kam.join(' ')); if (p >= 1) this.kamHedef = null; }
  /* Oyuncu modunda viewBox oranı ekrana kilitlenir; böylece ölçek her yönde tek düzeyde kalır ve Google Maps benzeri kaydırma/pinch matematiği doğru çalışır */
  haritaOran() { if (this.mod !== 'oyuncu' && this.mod !== 'yonetim') return this.tam[3] / this.tam[2]; const r = this.svg.getBoundingClientRect(); return r.width && r.height ? r.height / r.width : this.tam[3] / this.tam[2]; }
  sinirlari() { const o = this.haritaOran(); return { minW: 120, maxW: Math.max(this.tam[2], this.tam[3] / o) * 1.02 }; }
  sigdirmaKare() { const o = this.haritaOran(), { maxW } = this.sinirlari(), h = maxW * o; return this.sinirla([this.tam[0] + this.tam[2] / 2 - maxW / 2, this.tam[1] + this.tam[3] / 2 - h / 2, maxW, h]); }
  sinirla(v) {
    const o = this.haritaOran(), { minW, maxW } = this.sinirlari();
    const w = Math.max(minW, Math.min(maxW, v[2])), h = w * o, bosluk = 26;
    const [tx, ty, tw, th] = this.tam;
    let x = v[0], y = v[1];
    x = w <= tw ? Math.max(tx - bosluk, Math.min(tx + tw - w + bosluk, x)) : tx + tw / 2 - w / 2;
    y = h <= th ? Math.max(ty - bosluk, Math.min(ty + th - h + bosluk, y)) : ty + th / 2 - h / 2;
    return [x, y, w, h];
  }
  kaydirmaKur() {
    const svg = this.svg, ptr = new Map();
    let bas = null, hizIz = [];
    const vb = () => (this.kam || this.tam).slice();
    const orta = p => p.length === 1 ? p[0] : { x: (p[0].x + p[1].x) / 2, y: (p[0].y + p[1].y) / 2 };
    const mesafe = p => p.length < 2 ? 0 : Math.hypot(p[0].x - p[1].x, p[0].y - p[1].y);
    const noktalar = r => [...ptr.values()].map(p => ({ x: p.x - r.left, y: p.y - r.top }));
    const snap = () => { const r = svg.getBoundingClientRect(); bas = { v: vb(), r, pts: noktalar(r) }; hizIz = []; };
    svg.addEventListener('gesturestart', e => e.preventDefault());
    svg.addEventListener('pointerdown', e => {
      this.kamHedef = null; this.iner = null;
      ptr.set(e.pointerId, { x: e.clientX, y: e.clientY });
      snap();
      if (ptr.size > 1) this._surukledi = true; else this._surukledi = false;
    });
    svg.addEventListener('pointermove', e => {
      if (!ptr.has(e.pointerId) || !bas) return;
      ptr.set(e.pointerId, { x: e.clientX, y: e.clientY });
      const pts = noktalar(bas.r);
      if (pts.length !== bas.pts.length) return;
      const v = bas.v, o = this.haritaOran(), sx = bas.r.width / v[2] || 1, sy = bas.r.height / v[3] || 1;
      if (pts.length === 1) {
        const dx = pts[0].x - bas.pts[0].x, dy = pts[0].y - bas.pts[0].y;
        if (!this._surukledi && Math.hypot(dx, dy) < 7) return;
        this._surukledi = true;
        this.kam = this.sinirla([v[0] - dx / sx, v[1] - dy / sy, v[2], v[3]]);
        const simdi = performance.now(); hizIz.push({ t: simdi, x: pts[0].x, y: pts[0].y }); hizIz = hizIz.filter(q => simdi - q.t < 120);
      } else {
        this._surukledi = true; hizIz = [];
        const d0 = Math.max(20, mesafe(bas.pts)), d1 = Math.max(20, mesafe(pts));
        const m0 = orta(bas.pts), m1 = orta(pts), { minW, maxW } = this.sinirlari();
        const w = Math.max(minW, Math.min(maxW, v[2] * d0 / d1)), h = w * o;
        const wx = v[0] + m0.x / sx, wy = v[1] + m0.y / sy;
        const sx2 = bas.r.width / w || 1, sy2 = bas.r.height / h || 1;
        this.kam = this.sinirla([wx - m1.x / sx2, wy - m1.y / sy2, w, h]);
      }
      svg.setAttribute('viewBox', this.kam.join(' '));
    });
    const bitir = e => {
      if (!ptr.has(e.pointerId)) return;
      ptr.delete(e.pointerId);
      if (ptr.size === 0) {
        setTimeout(() => this._surukledi = false, 50);
        if (hizIz.length > 1 && this.kam) {
          const simdi = performance.now(); hizIz = hizIz.filter(q => simdi - q.t < 120);
          if (hizIz.length > 1) {
            const ilk = hizIz[0], son = hizIz[hizIz.length - 1], dt = son.t - ilk.t;
            if (dt > 30) {
              let vx = (son.x - ilk.x) / dt, vy = (son.y - ilk.y) / dt;
              const h = Math.hypot(vx, vy), kap = 2.2;
              if (h > kap) { vx *= kap / h; vy *= kap / h; }
              if (h > .12) this.iner = { x: vx, y: vy, son: simdi };
            }
          }
        }
        hizIz = []; bas = null;
      } else snap();
    };
    svg.addEventListener('pointerup', bitir); svg.addEventListener('pointercancel', bitir);
    svg.addEventListener('wheel', e => {
      e.preventDefault();
      this.kamHedef = null; this.iner = null;
      const r = svg.getBoundingClientRect(), mx = e.clientX - r.left, my = e.clientY - r.top;
      const v = vb(), o = this.haritaOran(), { minW, maxW } = this.sinirlari();
      const w = Math.max(minW, Math.min(maxW, v[2] * (e.deltaY > 0 ? 1.18 : 1 / 1.18))), h = w * o;
      const sx = r.width / v[2] || 1, sy = r.height / v[3] || 1;
      const wx = v[0] + mx / sx, wy = v[1] + my / sy;
      this.kam = this.sinirla([wx - mx / (r.width / w || 1), wy - my / (r.height / h || 1), w, h]);
      svg.setAttribute('viewBox', this.kam.join(' '));
    }, { passive: false });
  }
  yakinlas(k) { const v = (this.kam || this.tam).slice(), o = this.haritaOran(); const cx = v[0] + v[2] / 2, cy = v[1] + v[3] / 2, w = v[2] * k, h = w * o; this.kamHedef = null; this.iner = null; this.kam = this.sinirla([cx - w / 2, cy - h / 2, w, h]); this.svg.setAttribute('viewBox', this.kam.join(' ')); }
  odakla(i, w = 300) { const r = this.REG[i]; this.kameraGit(r.x, r.y, w); }
  kameraAninda(x, y, w) { const r = this.svg.getBoundingClientRect(), oran = r.width && r.height ? r.height / r.width : this.tam[3] / this.tam[2]; this.kamHedef = null; this.kam = [x - w / 2, y - w * oran / 2, w, w * oran]; this.svg.setAttribute('viewBox', this.kam.join(' ')); }
  yokEt() { this.aktif = false; }
}
window.Harita = Harita; window.armaSVG = armaSVG; window.ARAZI_AD = ARAZI_AD; window.ARAZI_NOT = ARAZI_NOT;

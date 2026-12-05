import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

let simdi = 10000;
class SahteSaat extends Date { static now() { return simdi; } }
const ctx = vm.createContext({ window: {}, Date: SahteSaat });
vm.runInContext(fs.readFileSync(new URL('./public/harita.js', import.meta.url), 'utf8'), ctx);

const dugum = () => ({
  attrs: {},
  setAttribute(k, v) { this.attrs[k] = String(v); },
  removeAttribute(k) { delete this.attrs[k]; },
  remove() {},
});
const h = new ctx.window.Harita({}, { mod: 'oyuncu' });
h.REG = [{ x: 0, y: 0 }, { x: 100, y: 0 }];
const ordu = { id: 1, takim: 0, a: 0, b: 1, hedef: 1, p: 0, hopBas: 10000, hopBit: 20000, varis: 20000, asker: 10, top: false };
const D = { z: 10000, faz: 'savas', b: [], ittifak: [], takimlar: [{ renk: 'red', baskent: null }], savaslar: [], ordular: [ordu] };
const g = dugum();
h.orduEl = new Map([[1, { g, cizgi: null, im1: dugum(), im2: dugum(), top: null, sayi: dugum(), sure: dugum(), bekle: dugum(), takim: 0 }]]);
h.cizKey = JSON.stringify([D.faz, D.b, D.ittifak, D.takimlar.map(t => [t.renk, t.baskent]), D.savaslar, 0, h.kaynak, []]);
h.ciz(D, 0);
const konum = () => { h.orduCiz(simdi + h.fark); return Number(g.attrs.transform.match(/translate\(([^,]+)/)[1]); };

simdi += 2000;
const tikOncesi = konum();
h.ciz(D, 0);
assert.equal(konum(), tikOncesi, 'aynı durumla yeniden çizim orduyu eski konumuna döndürdü');
simdi += 500;
assert.ok(konum() > tikOncesi, 'ordu yeniden çizimden sonra ilerlemedi');
h.ciz({ ...D, z: 13000 }, 0);
assert.equal(h.fark, 500, 'yeni sunucu durumunda saat yeniden eşitlenmedi');
console.log('✔ harita saat testi geçti: il seçimi orduyu geri sıçratmıyor');

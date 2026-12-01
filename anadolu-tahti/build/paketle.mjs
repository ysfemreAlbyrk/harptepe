import fs from 'fs';
const d = f => new URL('./' + f, import.meta.url);
const b64 = (f, t) => `data:${t};base64,` + fs.readFileSync(d('assets/' + f)).toString('base64');
const png = f => b64(f + '.png', 'image/png');
const arma = ['dragon-head','eagle-emblem','stag-head','lion','barn-owl','hawk-emblem','dolphin','rose','bear-head','wolf-head','ram','horse-head']
  .map(n => { const svg = fs.readFileSync(d('assets/' + n + '.svg'), 'utf8'); const m = [...svg.matchAll(/<path[^>]*\sd="([^"]+)"/g)].map(x => x[1]).filter(x => x !== 'M0 0h512v512H0z'); return m.join(' '); });
const A = { relief: b64('relief.jpg', 'image/jpeg'), saray: png('medievalStructure_02'), kale: png('medievalStructure_06'), kule: png('medievalStructure_05'),
  pazar: png('medievalStructure_07'), ciftlik: png('medievalStructure_19'), kisla: png('medievalStructure_03'), sovalye: png('medievalUnit_10'), sovalye2: png('medievalUnit_16'),
  agac: png('medievalEnvironment_03'), kaya: png('medievalEnvironment_10'), tepe: png('medievalEnvironment_15'), arma };
const map = fs.readFileSync(d('map.json'), 'utf8');
const html = fs.readFileSync(d('oyun.html'), 'utf8').replace('/*__MAP__*/null', map).replace('/*__ASSETS__*/null', JSON.stringify(A));
fs.writeFileSync(d('../Anadolu-Tahti.html'), html);
console.log('yazıldı', (html.length / 1024).toFixed(0) + ' KB');

// Ferman kitapçığını PDF'e basar. Kullanım: PORT=8088 node pdf.mjs <çıktı.pdf> [ekran.png]
import puppeteer from '/Users/ridvan/code/canli-krallik/build/node_modules/puppeteer-core/lib/esm/puppeteer/puppeteer-core.js';
const [cikti, resim] = process.argv.slice(2);
const b = await puppeteer.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: 'new' });
const p = await b.newPage(); await p.setViewport({ width: 900, height: 1270 });
await p.goto(`http://localhost:${process.env.PORT || 8088}/ferman.html`, { waitUntil: 'networkidle0', timeout: 60000 }).catch(() => { });
await p.waitForFunction('window.hazir'); await new Promise(r => setTimeout(r, 1500));
await p.pdf({ path: cikti, format: 'A4', printBackground: true, preferCSSPageSize: true });
if (resim) { for (const [i, n] of [[1, 'a'], [2, 'b']]) { await p.evaluate(i => document.querySelectorAll('.sayfa')[i].scrollIntoView(), i); await p.screenshot({ path: resim.replace('.png', `-${n}.png`) }); } }
await b.close(); console.log('PDF yazıldı', cikti);

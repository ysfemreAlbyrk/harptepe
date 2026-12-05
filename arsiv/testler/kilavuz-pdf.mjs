import puppeteer from '/Users/ridvan/code/canli-krallik/build/node_modules/puppeteer-core/lib/esm/puppeteer/puppeteer-core.js';
const b = await puppeteer.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: 'new' });
const p = await b.newPage();
await p.goto('file:///Users/ridvan/Desktop/Harptepe-Kilavuz/kilavuz.html', { waitUntil: 'load' });
await p.pdf({ path: '/Users/ridvan/Desktop/Harptepe-Kilavuz.pdf', format: 'A4', printBackground: true });
await p.setViewport({ width: 900, height: 1200 }); await p.screenshot({ path: '/Users/ridvan/.claude/jobs/62d8db13/tmp/kilavuz1.png' });
await b.close(); console.log('ok');

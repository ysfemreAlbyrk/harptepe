import puppeteer from 'puppeteer-core';
const b = await puppeteer.launch({executablePath:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless:'new'});
const p = await b.newPage();
p.on('console',m=>console.log('C:',m.text())); p.on('pageerror',e=>console.log('E:',e.message));
await p.goto('data:text/html,<h1>x</h1>'); console.log('data ok');
p.goto('file:///Users/ridvan/code/canli-krallik/Anadolu-Tahti.html').catch(e=>console.log('goto',e.message));
await new Promise(r=>setTimeout(r,8000));
try{ console.log(await Promise.race([p.evaluate(()=>document.readyState+' '+typeof S), new Promise(r=>setTimeout(()=>r('eval timeout'),3000))])) }catch(e){console.log(e.message)}
await b.close();

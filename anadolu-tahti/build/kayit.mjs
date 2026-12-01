import puppeteer from 'puppeteer-core';
const T='/Users/ridvan/.claude/jobs/62d8db13/tmp';
const b = await puppeteer.launch({executablePath:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless:'new', args:['--autoplay-policy=no-user-gesture-required']});
const p = await b.newPage(); await p.setViewport({width:1600,height:900});
const hatalar=[]; p.on('pageerror',e=>hatalar.push(e.message)); p.on('console',m=>{if(m.type()==='error')hatalar.push(m.text())});
await p.goto('file:///Users/ridvan/code/canli-krallik/Anadolu-Tahti.html',{waitUntil:'domcontentloaded'});
await p.evaluate(()=>localStorage.clear()); await p.reload({waitUntil:'domcontentloaded'}); await new Promise(r=>setTimeout(r,1500));
const rec = await p.screencast({path: T+'/sim.webm'});
const t0=Date.now();
await p.evaluate(()=>{simulasyon()});
let shot=0;
while(await p.evaluate(()=>SIM)){ await new Promise(r=>setTimeout(r,1000)); const s=(Date.now()-t0)/1000|0; if([20,45,70].includes(s)||await p.evaluate(()=>!!document.querySelector('.savas-ikon'))&&shot<3){ await p.screenshot({path:`${T}/sim-${s}.png`}); if(await p.evaluate(()=>!!document.querySelector('.savas-ikon')))shot++; } if(Date.now()-t0>240000)break; }
await new Promise(r=>setTimeout(r,1500));
await rec.stop();
console.log('süre', ((Date.now()-t0)/1000).toFixed(0),'sn · HATALAR:', hatalar.length?hatalar:'yok');
console.log('durum geri geldi mi:', await p.evaluate(()=>S.faz+' '+S.takimlar.length));
await b.close();

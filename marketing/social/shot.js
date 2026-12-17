const {chromium}=require('playwright');(async()=>{const b=await chromium.launch();const p=await b.newPage({viewport:{width:1700,height:1400},deviceScaleFactor:+process.argv[4]||1});
await p.goto('file://'+process.argv[2]);await p.evaluate(()=>document.fonts.ready);await p.waitForTimeout(1500);
for(const el of await p.$$('.p,.c')){const id=await el.getAttribute('id');await el.screenshot({path:process.argv[3]+'/'+id+'.png'});}await b.close()})();

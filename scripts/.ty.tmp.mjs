import { chromium } from 'playwright';
import { mkdirSync, writeFileSync } from 'node:fs';
const tag=process.argv[2]; const D=`C:/dev/symplycity-planning/coordination/SC-TYPE-39-claude/${tag}`; mkdirSync(D,{recursive:true});
const b = await chromium.launch({ channel: 'msedge' });
const out=[];
for (const path of ['/','/about/','/advertise/','/become-a-publisher/']) for (const [w,h] of [[1440,900],[820,1000],[390,844],[320,640]]) {
  const p = await b.newPage({ viewport:{width:w,height:h}, reducedMotion:'reduce' });
  await p.goto('http://127.0.0.1:4322'+path+'?rail=static',{waitUntil:'load',timeout:120000}); await p.waitForTimeout(1800);
  await p.addStyleTag({content:'astro-dev-toolbar{display:none!important}'});
  const m=await p.evaluate(()=>{const fs=(s)=>{const e=document.querySelector(s);if(!e)return null;const c=getComputedStyle(e);return{px:Math.round(parseFloat(c.fontSize)*10)/10,fam:c.fontFamily.split(',')[0].replace(/"/g,''),w:c.fontWeight,lh:c.lineHeight}};return{h1:fs('main h1'),h2:fs('main h2:not(.visually-hidden)'),h3:fs('main h3'),p:fs('main p'),nav:fs('.primary-nav .pn-top'),btn:fs('main .cta, main button'),ov:document.documentElement.scrollWidth-innerWidth}});
  out.push({path,w,...m});
  await p.screenshot({path:`${D}/${path.replace(/\//g,'_')}${w}.png`}); await p.close();
}
await b.close(); writeFileSync(`${D}/metrics.json`,JSON.stringify(out,null,1));
for (const o of out) console.log(o.path,o.w,'h1',o.h1?.px,'h2',o.h2?.px,'h3',o.h3?.px,'p',o.p?.px,'nav',o.nav?.px,o.nav?.w,'btn',o.btn?.px,'ov',o.ov);

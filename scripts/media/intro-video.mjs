// SymplyCity introduction video (owner directive Dec 17): about 2 minutes, silent with on-screen text, built from
// owner photographs, the approved seal and the approved Annual 2027 promotional cover. No cover that shows people
// is used (no web releases yet). Rendered in the browser (canvas + MediaRecorder, VP9) at a bitrate that keeps the
// file under 10 MB. Output goes to the planning folder. Run: node scripts/media/intro-video.mjs
import { chromium } from 'playwright';
import sharp from 'sharp';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { resolve } from 'node:path';

const M = 'C:/dev/symplycity-planning/media-library/masters-selected';
const OUT = 'C:/dev/symplycity-planning/media-library/social-kit/video';
mkdirSync(OUT, { recursive: true });
const jpg = async (f, w, h) =>
  'data:image/jpeg;base64,' +
  (await sharp(f).resize(w, h, { fit: 'cover' }).jpeg({ quality: 82 }).toBuffer()).toString(
    'base64',
  );
const photos = {};
for (const n of [
  'pitt-meadows-fields-mountains',
  'maple-ridge-lake-reflection',
  'fraser-river-boats-bridge',
  'kanaka-creek-wetland',
  'pitt-meadows-fields-red-trees',
  'pitt-meadows-autumn-trees',
])
  photos[n] = await jpg(`${M}/${n}.jpg`, 1400, 788);
const cover =
  'data:image/jpeg;base64,' +
  (
    await sharp(resolve('src/assets/promo/maple-meadows-2027-annual-promo-cover.jpg'))
      .resize(null, 640)
      .jpeg({ quality: 85 })
      .toBuffer()
  ).toString('base64');
const seal =
  'data:image/png;base64,' +
  (
    await sharp(resolve('src/assets/brand/symplycity-seal.svg'), { density: 300 })
      .resize(400, 400)
      .png()
      .toBuffer()
  ).toString('base64');
const font = (f) => readFileSync(resolve('src/assets/fonts', f)).toString('base64');
const html = `<!doctype html><meta charset="utf-8"><body style="margin:0;background:#000"><canvas id="c" width="1280" height="720"></canvas><script>
const P=${JSON.stringify(photos)},COVER=${JSON.stringify(cover)},SEAL=${JSON.stringify(seal)};
const load=s=>new Promise(r=>{const i=new Image();i.onload=()=>r(i);i.src=s});
(async()=>{
const serif=new FontFace('SS','url(data:font/woff2;base64,${font('source-serif-4-latin-wght-normal.woff2')})',{weight:'200 900'});
const sans=new FontFace('DS','url(data:font/woff2;base64,${font('dm-sans-latin-wght-normal.woff2')})',{weight:'100 1000'});
await serif.load();await sans.load();document.fonts.add(serif);document.fonts.add(sans);
const I={};for(const k in P)I[k]=await load(P[k]);const cov=await load(COVER),seal=await load(SEAL);
const c=document.getElementById('c'),g=c.getContext('2d');const W=1280,H=720,RED='#bc0000';
const wrap=(t,w,font)=>{g.font=font;const out=[];let l='';for(const word of t.split(' ')){const n=l?l+' '+word:word;if(g.measureText(n).width>w&&l){out.push(l);l=word}else l=n}out.push(l);return out};
const brand=(x,y,size,col)=>{g.textAlign='left';g.font='700 '+size+'px SS';g.textBaseline='alphabetic';let cx=x;for(const ch of 'SymplyCity'){g.fillStyle=ch==='y'?RED:col;g.fillText(ch,cx,y);cx+=g.measureText(ch).width}return cx-x};
const tagline=(x,y,size,col)=>{g.font='500 '+size+'px DS';let cx=x;for(const part of ['Your City. ','Your Community. ','Your Story.']){g.fillStyle=RED;g.fillText('Y',cx,y);cx+=g.measureText('Y').width;g.fillStyle=col;g.fillText(part.slice(1),cx,y);cx+=g.measureText(part.slice(1)).width}};
const label=(t,x,y,col)=>{g.font='600 20px DS';g.fillStyle=col;g.letterSpacing='5px';g.fillText(t.toUpperCase(),x,y);g.letterSpacing='0px'};
const photo=(k,p)=>{const s=1+0.06*p;const w=W*s,h=H*s;g.drawImage(I[k],-(w-W)/2,-(h-H)/2,w,h);const gr=g.createLinearGradient(0,H*.35,0,H);gr.addColorStop(0,'rgba(0,0,0,0)');gr.addColorStop(1,'rgba(0,0,0,.78)');g.fillStyle=gr;g.fillRect(0,0,W,H)};
const caption=(lab,head,sub)=>{const hl=wrap(head,1000,'600 54px SS');const sl=sub?wrap(sub,1000,'400 26px DS'):[];const hh=hl.length*62+(sl.length?sl.length*34+12:0);let y=H-70-hh+50;label(lab,80,y-62,'#ffb3b3');g.fillStyle='#fff';g.font='600 54px SS';for(const l of hl){g.fillText(l,80,y);y+=62}if(sl.length){g.font='400 26px DS';g.fillStyle='#eee';y+=2;for(const l of sl){g.fillText(l,80,y);y+=34}}};
const plate=(cx,cy)=>{g.fillStyle='#fff';g.shadowColor='rgba(0,0,0,.4)';g.shadowBlur=30;const w=760,h=190;g.beginPath();g.roundRect(cx-w/2,cy-h/2,w,h,95);g.fill();g.shadowBlur=0;g.drawImage(seal,cx-w/2+22,cy-80,160,160);brand(cx-w/2+210,cy+8,76,'#000');tagline(cx-w/2+212,cy+54,26,'#000')};
const scenes=[
 [8,p=>{photo('pitt-meadows-fields-mountains',p);plate(W/2,H/2-30);g.font='600 22px DS';g.fillStyle='#fff';g.letterSpacing='6px';g.textAlign='center';g.shadowColor='rgba(0,0,0,.7)';g.shadowBlur=14;g.fillText('INTRODUCING',W/2,H/2-170);g.fillText('COMMUNITY MEDIA FOR EVERY CITY',W/2,H/2+120);g.shadowBlur=0;g.letterSpacing='0px';g.textAlign='left'}],
 [14,p=>{photo('maple-ridge-lake-reflection',p);caption('Our vision','To be the trusted local voice of every city we serve, across British Columbia and Canada.','Residents know the people, programs and businesses that make their city home.')}],
 [12,p=>{photo('fraser-river-boats-bridge',p);caption('Our mission','One magazine for each city, built community by community.')}],
 [12,p=>{photo('kanaka-creek-wetland',p);caption('Monthly editions','Twelve editions a year reach homes, each month in a different community.','Every community gets its own people, events and businesses.')}],
 [12,p=>{photo('pitt-meadows-fields-red-trees',p);caption('Your Story','The cover and centre story always belong to a local family, person, business or organization.','Told in their own words, with their message to the community.')}],
 [16,p=>{photo('fraser-river-boats-bridge',p);label('Current publications',80,H-300,'#ffb3b3');g.fillStyle='#fff';g.font='600 50px SS';g.fillText('Maple Meadows',80,H-235);g.font='400 26px DS';g.fillStyle='#eee';g.fillText('Maple Ridge and Pitt Meadows, BC',80,H-195);g.fillText('December 2026 edition: Albion and Kanaka Creek, Maple Ridge',80,H-150);g.font='600 40px SS';g.fillStyle='#fff';g.fillText('Albion Life',80,H-90);g.font='400 26px DS';g.fillStyle='#eee';g.fillText('Archive editions: October and November 2026',80,H-52)}],
 [16,p=>{g.fillStyle='#f6f3ee';g.fillRect(0,0,W,H);const ch=640,cw=cov.width*ch/cov.height;g.shadowColor='rgba(0,0,0,.35)';g.shadowBlur=30;g.drawImage(cov,110,40,cw,ch);g.shadowBlur=0;const x=110+cw+80;label('Upcoming edition',x,210,RED);g.fillStyle='#000';let y=275;for(const l of wrap('Annual City Edition: 2027',520,'600 58px SS')){g.font='600 58px SS';g.fillText(l,x,y);y+=66}g.font='400 26px DS';g.fillStyle='#333';for(const l of wrap('A year-long guide to the city, kept in public places all year.',520,'400 26px DS')){g.fillText(l,x,y+10);y+=36}g.fillStyle=RED;g.fillRect(x,y+30,260,56);g.fillStyle='#fff';g.font='700 22px DS';g.letterSpacing='5px';g.fillText('COMING SOON',x+24,y+66);g.letterSpacing='0px'}],
 [8,p=>{photo('maple-ridge-lake-reflection',1-p);caption('Video and social','Video series and social pages carry every story further.')}],
 [10,p=>{photo('pitt-meadows-autumn-trees',p);caption('For businesses and publishers',"Local businesses grow by earning their neighbours' trust.",'Advertise With Us. Become a Publisher. See symplycity.com')}],
 [12,p=>{g.fillStyle='#fff';g.fillRect(0,0,W,H);g.drawImage(seal,W/2-110,90,220,220);g.textAlign='center';const w=(()=>{g.font='700 110px SS';return g.measureText('SymplyCity').width})();brand(W/2-w/2,430,110,'#000');g.textAlign='left';g.font='500 34px DS';const tw=g.measureText('Your City. Your Community. Your Story.').width;tagline(W/2-tw/2,490,34,'#000');g.textAlign='center';g.fillStyle='#000';g.font='600 30px DS';g.fillText('symplycity.com',W/2,580);g.fillStyle='#555';g.font='400 24px DS';g.fillText('Published by EmerXing Media',W/2,625);g.textAlign='left'}],
];
const total=scenes.reduce((a,s)=>a+s[0],0);const FADE=0.8;
const t0=()=>performance.now()/1000;
const draw=t=>{let a=0;for(let i=0;i<scenes.length;i++){const d=scenes[i][0];if(t<a+d||i===scenes.length-1){const p=Math.min(1,(t-a)/d);g.globalAlpha=1;scenes[i][1](p);const into=t-a;if(into<FADE&&i>0){const prev=scenes[i-1];g.globalAlpha=1-into/FADE;g.save();g.restore()}return}a+=d}};
const off=document.createElement('canvas');off.width=W;off.height=H;
const stream=c.captureStream(24);
const rec=new MediaRecorder(stream,{mimeType:'video/webm;codecs=vp9',videoBitsPerSecond:${process.env.VBR ?? 520000}});
const chunks=[];rec.ondataavailable=e=>chunks.push(e.data);
rec.onstop=async()=>{const b=new Blob(chunks,{type:'video/webm'});const r=new FileReader();r.onload=()=>{window.__b64=r.result.split(',')[1];window.__done=true};r.readAsDataURL(b)};
let started=t0();rec.start(1000);
const go=()=>{const t=t0()-started;if(t>=total){rec.stop();return}
 // crossfade: draw outgoing scene underneath for FADE seconds
 let a=0,idx=0;for(;idx<scenes.length;idx++){if(t<a+scenes[idx][0])break;a+=scenes[idx][0]}idx=Math.min(idx,scenes.length-1);
 const into=t-a;
 if(idx>0&&into<FADE){scenes[idx-1][1](1);g.globalAlpha=into/FADE;scenes[idx][1](Math.max(0,into/scenes[idx][0]));g.globalAlpha=1}else{g.globalAlpha=1;scenes[idx][1](Math.min(1,into/scenes[idx][0]))}
 window.__t=t;requestAnimationFrame(go)};
window.__ready=true;window.__start=()=>{started=t0();go()};window.__total=total;
})();
</script>`;
writeFileSync(`${OUT}/_intro.html`, html);
const b = await chromium.launch({ channel: 'msedge' });
const p = await b.newPage({ viewport: { width: 1280, height: 720 } });
await p.goto(`file:///${OUT}/_intro.html`);
await p.waitForFunction('window.__ready', null, { timeout: 60000 });
await p.evaluate('window.__start()');
await p.waitForTimeout(5000);
await p.screenshot({ path: `${OUT}/thumbnail.png` });
await p.waitForFunction('window.__done', null, { timeout: 200000, polling: 2000 });
const b64 = await p.evaluate('window.__b64');
writeFileSync(`${OUT}/symplycity-introduction.webm`, Buffer.from(b64, 'base64'));
await b.close();
await sharp(`${OUT}/thumbnail.png`).jpeg({ quality: 90 }).toFile(`${OUT}/thumbnail.jpg`);
console.log('done');

/* global document, MediaRecorder, requestAnimationFrame, Image */
// Builds the homepage preview loop: freely licensed clips (Wikimedia Commons) and local photos, cross-faded
// on a canvas and recorded by Edge's MediaRecorder (no ffmpeg on this machine). Sources are read from an
// intake folder outside the repo; credits are in src/content/media-credits.json.
//   node scripts/media/hero-montage.mjs <video-intake-folder>
import { readFileSync, writeFileSync } from 'node:fs';
import { chromium } from 'playwright';

const intake = process.argv[2];
const photo = (n) => `src/assets/stock-preview/stock-${n}.jpg`;
const shots = [
  { file: `${intake}/clip3.webm`, video: true, at: 1, secs: 4.5 },
  { file: photo('golden-ears-fields'), secs: 3.5 },
  { file: `${intake}/clip12.webm`, video: true, at: 2, secs: 4.5 },
  { file: photo('golden-ears-bridge-dusk'), secs: 3.5 },
  { file: `${intake}/clip9.webm`, video: true, at: 1, secs: 4 },
  { file: `${intake}/clip14.webm`, video: true, at: 1, secs: 3 },
  { file: photo('typewriter-desk'), secs: 3 },
];
const browser = await chromium.launch({
  channel: 'msedge',
  args: ['--autoplay-policy=no-user-gesture-required'],
});
const page = await browser.newPage();
await page.route('http://montage.local/**', (route) => {
  const name = new URL(route.request().url()).pathname.slice(1);
  if (!name)
    return route.fulfill({
      contentType: 'text/html',
      body: '<canvas width="1280" height="720"></canvas>',
    });
  const shot = shots[Number(name)];
  return route.fulfill({
    contentType: shot.video ? 'video/webm' : 'image/jpeg',
    body: readFileSync(shot.file),
  });
});
await page.goto('http://montage.local/');
for (const [ext, type] of [
  ['webm', 'video/webm;codecs=vp9'],
  ['mp4', 'video/mp4;codecs=avc1.42E01F'],
]) {
  const out = await page.evaluate(
    async ({ list, type }) => {
      if (!MediaRecorder.isTypeSupported(type)) return null;
      const canvas = document.querySelector('canvas');
      const ctx = canvas.getContext('2d');
      const media = await Promise.all(
        list.map(async (s, i) => {
          const blob = await (await fetch(`/${i}`)).blob();
          const url = URL.createObjectURL(blob);
          if (!s.video) {
            const img = new Image();
            img.src = url;
            await img.decode();
            return img;
          }
          const v = document.createElement('video');
          v.muted = true;
          v.src = url;
          await new Promise((r) => (v.oncanplaythrough = r));
          v.currentTime = s.at;
          await new Promise((r) => (v.onseeked = r));
          return v;
        }),
      );
      const FADE = 0.7;
      const draw = (i, t, alpha) => {
        const m = media[i];
        const w = m.videoWidth || m.naturalWidth;
        const h = m.videoHeight || m.naturalHeight;
        // Cover the frame; stills drift in slowly.
        const zoom = list[i].video ? 1 : 1 + 0.06 * Math.min(1, t / list[i].secs);
        const k = Math.max(canvas.width / w, canvas.height / h) * zoom;
        ctx.globalAlpha = alpha;
        ctx.drawImage(m, (canvas.width - w * k) / 2, (canvas.height - h * k) / 2, w * k, h * k);
      };
      const starts = [];
      let total = 0;
      for (const s of list) {
        starts.push(total);
        total += s.secs - FADE;
      }
      const rec = new MediaRecorder(canvas.captureStream(30), {
        mimeType: type,
        videoBitsPerSecond: 2_200_000,
      });
      const chunks = [];
      rec.ondataavailable = (e) => chunks.push(e.data);
      draw(0, 0, 1);
      rec.start();
      const t0 = performance.now();
      const started = new Set();
      await new Promise((done) => {
        const frame = () => {
          const now = (performance.now() - t0) / 1000;
          if (now >= total) return done();
          list.forEach((s, i) => {
            const t = now - starts[i];
            if (t < 0 || t > s.secs) return;
            if (s.video && !started.has(i)) {
              started.add(i);
              media[i].play();
            }
            draw(i, t, Math.min(1, i === 0 ? 1 : t / FADE));
          });
          // The last shot fades into the first one, so the loop has no jump.
          if (now > total - FADE) draw(0, 0, (now - (total - FADE)) / FADE);
          requestAnimationFrame(frame);
        };
        frame();
      });
      rec.stop();
      await new Promise((r) => (rec.onstop = r));
      const bytes = new Uint8Array(await new Blob(chunks).arrayBuffer());
      let bin = '';
      for (let i = 0; i < bytes.length; i += 32768)
        bin += String.fromCharCode(...bytes.subarray(i, i + 32768));
      return { b64: btoa(bin), seconds: total };
    },
    { list: shots, type },
  );
  if (!out) {
    console.log(ext, 'not supported');
    continue;
  }
  const file = `public/media/video/stock-preview-hero.${ext}`;
  writeFileSync(file, Buffer.from(out.b64, 'base64'));
  console.log(
    file,
    Math.round(out.seconds),
    's',
    Math.round((out.b64.length * 3) / 4 / 1e5) / 10,
    'MB',
  );
}
await browser.close();

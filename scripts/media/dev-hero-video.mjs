/* global document, MediaRecorder */
// DEV-ONLY hero loop: records a 10 s generated animation (slow drifting light over layered hills, stamped
// DEV PLACEHOLDER) from a canvas with MediaRecorder in an installed Edge/Chrome, into
// public/media/video/dev-hero-loop.webm. Not footage, not approved: home.json marks it approved:false and
// a production build fails while it is in use. Usage: node scripts/media/dev-hero-video.mjs
import { chromium } from 'playwright';
import { writeFileSync } from 'node:fs';

const browser = await chromium.launch({ channel: process.env.PW_CHANNEL || 'msedge' });
const page = await browser.newPage();
const b64 = await page.evaluate(async () => {
  const W = 1280,
    H = 720,
    SECONDS = 10,
    FPS = 24;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const g = c.getContext('2d');
  const tones = ['#cfc7bd', '#a69d92', '#6f675e', '#3a3530'];
  function draw(t) {
    const k = (t % 1) * Math.PI * 2; // loops seamlessly over the clip
    const sky = g.createLinearGradient(0, 0, 0, H);
    sky.addColorStop(0, '#e9e4de');
    sky.addColorStop(1, '#cfc7bd');
    g.fillStyle = sky;
    g.fillRect(0, 0, W, H);
    g.fillStyle = 'rgba(255,255,255,0.55)';
    g.beginPath();
    g.arc(W * (0.3 + 0.1 * Math.sin(k)), H * 0.28, 70, 0, 7);
    g.fill();
    [
      [0.55, 0.07, 5, 1],
      [0.68, 0.06, 7, 2],
      [0.82, 0.04, 9, 3],
    ].forEach(([base, amp, f, ti]) => {
      g.fillStyle = tones[ti];
      g.beginPath();
      g.moveTo(0, H);
      for (let x = 0; x <= W; x += 16)
        g.lineTo(x, H * base + Math.sin((x / W) * f + ti + k * (ti % 2 ? 1 : -1)) * H * amp);
      g.lineTo(W, H);
      g.fill();
    });
    g.fillStyle = 'rgba(0,0,0,0.7)';
    g.fillRect(24, 24, 260, 44);
    g.fillStyle = '#fff';
    g.font = '700 22px Arial';
    g.fillText('DEV PLACEHOLDER', 40, 54);
  }
  const stream = c.captureStream(FPS);
  const rec = new MediaRecorder(stream, {
    mimeType: 'video/webm;codecs=vp9',
    videoBitsPerSecond: 900000,
  });
  const chunks = [];
  rec.ondataavailable = (e) => e.data.size && chunks.push(e.data);
  const done = new Promise((r) => (rec.onstop = r));
  rec.start();
  const start = performance.now();
  await new Promise((res) => {
    (function loop() {
      const t = (performance.now() - start) / (SECONDS * 1000);
      draw(t);

      if (t < 1) setTimeout(loop, 1000 / FPS);
      else res();
    })();
  });
  rec.stop();
  await done;
  const buf = new Uint8Array(await new Blob(chunks).arrayBuffer());
  let s = '';
  for (let i = 0; i < buf.length; i += 0x8000)
    s += String.fromCharCode(...buf.subarray(i, i + 0x8000));
  return btoa(s);
});
writeFileSync('public/media/video/dev-hero-loop.webm', Buffer.from(b64, 'base64'));
await browser.close();
console.log('wrote public/media/video/dev-hero-loop.webm');

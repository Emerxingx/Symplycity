// SC-UX-11-HOME-WORD: the homepage h1 never splits a word across lines, at every phone width and the widths either side.
import { expect, test } from '@playwright/test';

for (const w of [320, 340, 360, 375, 390, 412, 430, 480, 600, 768]) {
  test(`${w}px: no word of the home h1 is broken across lines`, async ({ page }) => {
    await page.setViewportSize({ width: w, height: 900 });
    await page.goto('/');
    const broken = await page.evaluate(() => {
      const h = document.querySelector('h1')!;
      const nodes: Text[] = [];
      const walker = document.createTreeWalker(h, NodeFilter.SHOW_TEXT);
      for (let n = walker.nextNode(); n; n = walker.nextNode()) nodes.push(n as Text);
      const full = nodes.map((n) => n.data).join('');
      const bad: string[] = [];
      let from = 0;
      for (const word of full.split(/\s+/).filter(Boolean)) {
        const start = full.indexOf(word, from);
        from = start + word.length;
        const tops = new Set<number>();
        let off = 0;
        for (const n of nodes) {
          const s = Math.max(start, off);
          const e = Math.min(start + word.length, off + n.data.length);
          if (s < e) {
            const r = document.createRange();
            r.setStart(n, s - off);
            r.setEnd(n, e - off);
            for (const q of r.getClientRects()) tops.add(Math.round(q.top));
          }
          off += n.data.length;
        }
        if (tops.size > 1) bad.push(word);
      }
      return bad;
    });
    expect(broken).toEqual([]);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
      true,
    );
  });
}

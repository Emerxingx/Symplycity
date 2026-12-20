// HOME-FIRST-01/02: the Home rail's accessible item detail and the same-cover preview cache (never stale after a same-path replacement).
import { mkdtemp, mkdir, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import sharp from 'sharp';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { cardAccessibleDetail } from '../../src/lib/editions';
import { home } from '../../src/lib/home';

describe('cardAccessibleDetail', () => {
  const byTitle = (t: string, n = 0) => home.rail.editions.filter((e) => e.title === t)[n]!;
  it('keeps community, edition and availability for the Coquitlam preview', () => {
    const d = cardAccessibleDetail(byTitle('Coquitlam'));
    expect(d).toContain('Coquitlam, BC');
    expect(d).toContain('Annual City Edition 2027');
    expect(d).toContain('Coming Q1 2027');
    expect(d).toContain('Preview artwork');
  });
  it('says coming soon for an upcoming monthly edition and nothing about previews for a real archive edition', () => {
    expect(cardAccessibleDetail(byTitle('Maple Meadows', 1))).toContain('Coming soon');
    const archive = cardAccessibleDetail(byTitle('Albion Life', 0));
    expect(archive).toContain('November 2026');
    expect(archive).not.toContain('Preview artwork');
  });
});

describe('coverPreview cache', () => {
  let dir: string;
  const cwd = process.cwd();
  beforeAll(async () => {
    dir = await mkdtemp(path.join(tmpdir(), 'cover-preview-'));
    await mkdir(path.join(dir, 'src', 'assets', 'promo'), { recursive: true });
    vi.spyOn(process, 'cwd').mockReturnValue(dir);
  });
  afterAll(async () => {
    vi.restoreAllMocks();
    process.chdir(cwd);
    await rm(dir, { recursive: true, force: true });
  });
  const solid = (r: number, g: number, b: number) =>
    sharp({ create: { width: 200, height: 260, channels: 3, background: { r, g, b } } })
      .jpeg()
      .toBuffer();

  it('is a small data URI and is rebuilt when the file at the same path is replaced', async () => {
    const { coverPreview } = await import('../../src/lib/media');
    const file = path.join(dir, 'src', 'assets', 'promo', 'x.jpg');
    await writeFile(file, await solid(200, 20, 20));
    const a = await coverPreview('promo/x.jpg');
    expect(a.startsWith('data:image/jpeg;base64,')).toBe(true);
    expect(a.length).toBeLessThan(3500);
    expect(await coverPreview('promo/x.jpg')).toBe(a); // cached while unchanged
    await new Promise((r) => setTimeout(r, 30));
    await writeFile(file, await solid(20, 20, 200)); // same path, new artwork (different size and time)
    const b = await coverPreview('promo/x.jpg');
    expect(b).not.toBe(a);
  }, 60_000);
});

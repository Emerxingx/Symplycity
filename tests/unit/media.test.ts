import { existsSync, mkdtempSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, relative, sep } from 'node:path';
import sharp from 'sharp';
import { isPlaceholder } from '../../src/lib/placeholder';
import { describe, expect, it } from 'vitest';
import { metadataProblems, nameProblems, prepareImage } from '../../scripts/media/prepare.mjs';
import { imageHasGps } from '../../scripts/security/static-checks.mjs';

// The media register (docs/media/README.md): one row per image in the repo, with its source,
// licence and release references, and never a private person's contact details.
const HEADER =
  'file,kind,source,creator,licence,licence_ref,people,release_refs,release_scope,minors,ai_generated,status,added,notes';
const IMAGE = /\.(jpe?g|png|webp|avif|gif|svg|ico|heic|tiff?)$/i;
const MEDIA_DIRS = ['src/assets', 'public'];

/** Minimal CSV: commas separate fields; a field in double quotes may hold commas and "" escapes. */
function parseCsv(text: string): string[][] {
  return text
    .split(/\r?\n/)
    .filter((l) => l.trim())
    .map((line) => {
      const out: string[] = [];
      let cur = '';
      let quoted = false;
      for (let i = 0; i < line.length; i++) {
        const c = line[i];
        if (quoted && c === '"' && line[i + 1] === '"') {
          cur += '"';
          i++;
        } else if (c === '"') {
          quoted = !quoted;
        } else if (c === ',' && !quoted) {
          out.push(cur);
          cur = '';
        } else {
          cur += c;
        }
      }
      out.push(cur);
      return out;
    });
}

// public/editions holds the edition PDFs (A13), not web images; public/dev-only holds private review assets (SC-HERO-42, listed in docs/media/PREVIEW-MEDIA.md,
// refused by the production dist audit). Those are the two folders skipped.
const SKIP = new Set(['public/editions', 'public/dev-only']);

function walk(dir: string): string[] {
  if (!existsSync(dir) || SKIP.has(dir.split(sep).join('/'))) return [];
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    return statSync(path).isDirectory() ? walk(path) : [path];
  });
}

const [header, ...rows] = parseCsv(readFileSync('docs/media/register.csv', 'utf8'));
const cols = (header ?? []).join(',') === HEADER ? HEADER.split(',') : [];
const records = rows.map((r) => Object.fromEntries(cols.map((c, i) => [c, (r[i] ?? '').trim()])));
const files = [...new Set(MEDIA_DIRS.flatMap((d) => walk(d)))]
  .filter((f) => IMAGE.test(f))
  .map((f) => relative('.', f).split(sep).join('/'));

describe('media register', () => {
  it('has the agreed header', () => expect((header ?? []).join(',')).toBe(HEADER));

  it('lists every image in src/assets and public/ (except public/editions)', () => {
    const listed = new Set(records.map((r) => r.file));
    expect(files.filter((f) => !listed.has(f))).toEqual([]);
  });

  it('names files by the convention', () => {
    expect(files.flatMap((f) => nameProblems(f))).toEqual([]);
  });

  for (const r of records) {
    describe(r.file ?? '(blank)', () => {
      it('is a complete, valid row', () => {
        expect(r.kind).toMatch(/^(photo|illustration|graphic|og|icon)$/);
        // D9 barred stock. The owner's Dec 16 directive allows free, licensed stock for previews only:
        // it lives in stock-preview/, records its source page, and blocks a production build.
        expect(r.source).toMatch(/^(owned|commissioned|archive|business|ai|made|stock)$/);
        // SC-LIVE-92 (Dec 22 2026): stock the owner has approved for production lives in licensed-photos/ and names
        // that authorization in release_refs; any other stock stays in stock-preview/.
        if (r.source === 'stock') {
          if (r.file!.includes('/licensed-photos/')) {
            expect(r.status).toBe('active');
            // Named approval, or a dated owner instruction for a page. The latter covers photos without identifiable people only.
            expect(r.release_refs).toMatch(
              r.people === 'y' ? /SC-LIVE-\d+/ : /SC-LIVE-\d+|Owner instruction \d{4}-\d{2}-\d{2}/,
            );
          } else expect(r.file).toMatch(/stock-preview/);
          expect(r.licence_ref).toMatch(/^https:\/\//);
          expect(r.creator).not.toBe('');
        }
        expect(r.status).toMatch(/^(active|preview|withdrawn)$/);
        // `preview` is local-preview-only media without clearance: it must sit where the production guard stops it.
        if (r.status === 'preview')
          expect(isPlaceholder(r.file!), 'a preview file must be blocked from production').toBe(
            true,
          );
        for (const yn of ['people', 'minors', 'ai_generated']) expect(r[yn]).toMatch(/^[yn]$/);
        expect(r.added).toMatch(/^\d{4}-\d{2}-\d{2}$/);
        expect(r.licence, 'licence').not.toBe('');
      });

      it('exists while active, and is gone once withdrawn', () => {
        expect(existsSync(r.file!)).toBe(r.status !== 'withdrawn');
      });

      it('has release references and a web scope for any person (G1)', () => {
        // Only media that can ship needs releases now; `preview` media cannot ship (guard test above).
        if (r.status === 'active' && (r.people === 'y' || r.minors === 'y')) {
          expect(r.release_refs, 'release_refs').not.toBe('');
          expect(r.release_scope).toMatch(/\bweb\b/);
        }
        if (r.minors === 'y') expect(r.people).toBe('y');
        if (r.status === 'preview' && r.people === 'y')
          expect(r.notes, 'says clearance is pending').toMatch(/clearance pending/i);
      });

      it('marks AI images in the name and never shows people in them', () => {
        expect(r.ai_generated === 'y').toBe(r.source === 'ai');
        if (r.ai_generated === 'y') {
          expect(r.file!.split('/').pop()).toMatch(/^ai-/);
          expect(r.people).toBe('n');
        }
      });

      it('holds no contact details', () => {
        const text = Object.values(r).join(' ');
        expect(text).not.toMatch(/@|\b\d{3}[-. ]\d{3}[-. ]\d{4}\b|\b[A-Z]\d[A-Z] ?\d[A-Z]\d\b/i);
      });
    });
  }
});

describe('prepare (scripts/media/prepare.mjs)', () => {
  const tmp = mkdtempSync(join(tmpdir(), 'media-'));

  it('strips GPS, EXIF and XMP, and fits the long edge in 2400 px', async () => {
    const input = join(tmp, 'in.jpg');
    await sharp({ create: { width: 2600, height: 1000, channels: 3, background: '#1e6b4a' } })
      .withExif({ IFD0: { Artist: 'someone' }, IFD3: { GPSLatitudeRef: 'N' } })
      .jpeg()
      .toFile(input);
    expect(imageHasGps(readFileSync(input))).toBe(true);

    const out = join(tmp, 'mm-scenery-test-01.jpg');
    const r = await prepareImage(input, out);
    expect([r.width, r.height]).toEqual([2400, 923]);
    expect(await metadataProblems(readFileSync(out))).toEqual([]);
  }, 30_000);

  it('never enlarges a small image', async () => {
    const input = join(tmp, 'small.png');
    await sharp({ create: { width: 800, height: 800, channels: 3, background: '#0e1b2e' } })
      .png()
      .toFile(input);
    const r = await prepareImage(input, join(tmp, 'team-test.png'));
    expect([r.width, r.height]).toEqual([800, 800]);
  }, 30_000);

  it('refuses camera-style and non-kebab names', async () => {
    await expect(prepareImage(join(tmp, 'small.png'), join(tmp, 'IMG_4031.jpg'))).rejects.toThrow(
      /kebab-case|camera-style/,
    );
    expect(nameProblems('dsc-0042.jpg')).not.toEqual([]);
    expect(nameProblems('mm-hero-city-16x9.jpg')).toEqual([]);
  }, 30_000);
});

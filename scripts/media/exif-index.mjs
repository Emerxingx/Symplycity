// Indexes a photo library WITHOUT decoding pixels: reads the EXIF block (capture time, camera, GPS, size) from
// each original with sharp's metadata and a minimal TIFF reader. Originals are never written. GPS is kept in the
// index (outside the repo) only to classify a place; it is stripped from every derivative by prepare/enhance.
//   node scripts/media/exif-index.mjs <library-dir> <out.json>
import { readdirSync, writeFileSync } from 'node:fs';
import { parseArgs } from 'node:util';
import sharp from 'sharp';

const TYPES = { 1: 1, 2: 1, 3: 2, 4: 4, 5: 8, 7: 1, 9: 4, 10: 8 };

/** Reads one IFD into {tag: value}. Rationals come back as numbers; ASCII as strings. */
function readIfd(b, off, le, tiffStart) {
  const u16 = (o) => (le ? b.readUInt16LE(o) : b.readUInt16BE(o));
  const u32 = (o) => (le ? b.readUInt32LE(o) : b.readUInt32BE(o));
  const out = {};
  const n = u16(off);
  for (let i = 0; i < n; i++) {
    const e = off + 2 + i * 12;
    const tag = u16(e);
    const type = u16(e + 2);
    const count = u32(e + 4);
    const size = (TYPES[type] ?? 1) * count;
    const at = size > 4 ? tiffStart + u32(e + 8) : e + 8;
    if (at + size > b.length) continue;
    if (type === 2) out[tag] = b.toString('latin1', at, at + count).replace(/\0.*$/, '');
    else if (type === 3) out[tag] = u16(at);
    else if (type === 4) out[tag] = u32(at);
    else if (type === 5 || type === 10) {
      const r = [];
      for (let k = 0; k < count; k++) r.push(u32(at + k * 8) / (u32(at + k * 8 + 4) || 1));
      out[tag] = count === 1 ? r[0] : r;
    }
  }
  return out;
}

export function parseExif(buf) {
  let i = buf.indexOf('Exif\0\0');
  const t = i >= 0 ? i + 6 : 0; // sharp's exif buffer may or may not carry the Exif header
  const le = buf.toString('latin1', t, t + 2) === 'II';
  const u32 = (o) => (le ? buf.readUInt32LE(o) : buf.readUInt32BE(o));
  const ifd0 = readIfd(buf, t + u32(t + 4), le, t);
  const exif = ifd0[0x8769] ? readIfd(buf, t + ifd0[0x8769], le, t) : {};
  const gps = ifd0[0x8825] ? readIfd(buf, t + ifd0[0x8825], le, t) : {};
  const dms = (v, ref) =>
    Array.isArray(v) ? (v[0] + v[1] / 60 + v[2] / 3600) * (/[SW]/.test(ref) ? -1 : 1) : null;
  return {
    make: ifd0[0x010f] ?? null,
    model: ifd0[0x0110] ?? null,
    taken:
      (exif[0x9003] ?? ifd0[0x0132] ?? null)?.replace(/^(\d{4}):(\d\d):(\d\d) /, '$1-$2-$3T') ??
      null,
    orientation: ifd0[0x0112] ?? null,
    lat: dms(gps[2], gps[1]),
    lon: dms(gps[4], gps[3]),
  };
}

if (process.argv[1]?.endsWith('exif-index.mjs')) {
  const { positionals } = parseArgs({ allowPositionals: true });
  const [dir, out] = positionals;
  const rows = [];
  for (const f of readdirSync(dir).sort()) {
    try {
      const m = await sharp(`${dir}/${f}`).metadata();
      const e = m.exif ? parseExif(m.exif) : {};
      rows.push({ file: f, width: m.width, height: m.height, ...e });
    } catch (err) {
      rows.push({ file: f, error: err.message.split('\n')[0] });
    }
  }
  writeFileSync(out, `${JSON.stringify(rows, null, 1)}\n`);
  console.log(
    rows.length,
    'indexed;',
    rows.filter((r) => r.error).length,
    'errors;',
    rows.filter((r) => r.lat != null).length,
    'with GPS;',
    rows.filter((r) => r.taken).length,
    'with date',
  );
}

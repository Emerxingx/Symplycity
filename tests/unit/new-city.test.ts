// ADR-0004 §9 and D20: a new city scaffolds as a planned city with draft pages that pass every schema and gate.
import { cpSync, existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { parseArgs, scaffold, write } from '../../scripts/new-city.mjs';
import { citySchema, pageSchema } from '../../src/lib/schemas';
import { gateContent, loadSnapshot } from '../../src/policy/run';

const args = {
  id: 'testville',
  name: 'Testville',
  place: 'Testville and District',
  country: 'CA',
  region: 'BC',
  timezone: 'America/Vancouver',
  prefixes: 'v1m, V2Y',
};
let root = '';
const repo = () => {
  root = mkdtempSync(join(tmpdir(), 'new-city-'));
  cpSync('src/content', join(root, 'src/content'), { recursive: true });
  return root;
};
afterEach(() => root && rmSync(root, { recursive: true, force: true }));

describe('new-city scaffold', () => {
  it('writes a planned city and draft pages that pass the schemas and every gate', () => {
    const dir = repo();
    const files = scaffold(args, dir);
    write(files, dir);
    expect(Object.keys(files)).toEqual([
      'src/content/cities/testville.json',
      'src/content/pages/testville/index.json',
      'src/content/pages/testville/advertise.json',
    ]);
    const city = citySchema.parse(files['src/content/cities/testville.json']);
    expect(city).toMatchObject({ status: 'planned', locale: 'en-CA', currency: 'CAD' });
    expect(city.service_area?.postal_prefixes).toEqual(['V1M', 'V2Y']);
    expect(city.publisher).toBeUndefined(); // leads go to HQ until a publisher is named
    for (const p of ['index', 'advertise'])
      expect(pageSchema.parse(files[`src/content/pages/testville/${p}.json`]).status).toBe('draft');
    const out = gateContent(loadSnapshot(join(dir, 'src/content')), {
      context: 'local',
      today: '2026-12-14',
    });
    expect(out.filter((v) => v.severity === 'error')).toEqual([]);
  });
  it('takes a US city and a publisher', () => {
    const files = scaffold({
      ...args,
      country: 'US',
      region: 'WA',
      timezone: 'America/Los_Angeles',
      prefixes: '98101,98102',
      'publisher-name': 'Test Publisher Media',
      'lead-email': 'ads@test-publisher.example',
      'booking-url': 'https://calendly.com/test-publisher/intro',
    });
    const city = citySchema.parse(files['src/content/cities/testville.json']);
    expect(city).toMatchObject({ locale: 'en-US', currency: 'USD' });
    expect(city.publisher?.lead_email).toBe('ads@test-publisher.example');
  });
  it('refuses bad input before writing anything', () => {
    expect(() => scaffold({ ...args, id: 'Test Ville' })).toThrow(/slug/);
    expect(() => scaffold({ ...args, id: 'site' })).toThrow(/reserved/);
    expect(() => scaffold({ ...args, country: 'MX' })).toThrow(/CA or US/);
    expect(() => scaffold({ ...args, timezone: 'Mars/Base' })).toThrow(/time zone/);
    expect(() => scaffold({ ...args, prefixes: '' })).toThrow(/missing/);
    expect(() => scaffold({ ...args, 'lead-email': 'ads@x.example' })).toThrow(/all of/);
    expect(() => scaffold({ ...args, id: 'maple-meadows' })).toThrow(/already exists/);
  });
  it('a postal prefix the schema rejects fails the city, not silently', () => {
    const files = scaffold({ ...args, prefixes: 'M5V' }); // Ontario in BC
    expect(citySchema.safeParse(files['src/content/cities/testville.json']).success).toBe(false);
  });
  it('never overwrites: a clash writes nothing', () => {
    const dir = repo();
    const files = scaffold(args, dir);
    write({ 'src/content/pages/testville/index.json': {} }, dir);
    expect(() => write(files, dir)).toThrow(/nothing was written/);
    expect(existsSync(join(dir, 'src/content/cities/testville.json'))).toBe(false);
  });
  it('parses --flag value pairs', () => {
    expect(parseArgs(['--id', 'x', '--name', 'X'])).toEqual({ id: 'x', name: 'X' });
    expect(() => parseArgs(['--id'])).toThrow(/needs a value/);
    expect(() => parseArgs(['id'])).toThrow(/unexpected/);
  });
  it('is wired as npm run new-city', () => {
    expect(JSON.parse(readFileSync('package.json', 'utf8')).scripts['new-city']).toBe(
      'node scripts/new-city.mjs',
    );
  });
});

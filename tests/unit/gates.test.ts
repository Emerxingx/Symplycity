// L1: every gate fails on its broken fixture and passes its near-miss; the seed passes all gates.
import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { afterEach, describe, expect, it } from 'vitest';
import { policyGates } from '../../src/policy/integration';
import { runDistGates, type Collection, type GateEnv, type Snapshot } from '../../src/policy/gates';
import {
  enforce,
  gateContent,
  envFromProcess,
  gateContext,
  GateError,
  loadSnapshot,
} from '../../src/policy/run';

const ENV: GateEnv = { context: 'local', today: '2026-12-13' };
const GATES = ['g1', 'g2', 'g3', 'g4', 'g5', 'g6', 'g7', 'g8', 'g9'];
// Extra fixtures for one gate: the folder name starts with the gate (hard rule 6 claims under G5).
const EXTRA = [
  'g5-struck-price',
  'g5-value-claim',
  'g5-reach-claim',
  'g5-rate-price',
  'g9-noindex-missing',
  'g5-banner-claim',
  'g7-page-link',
  'g7-text-link',
  'g7-city-booking',
];
const gateOf = (dir: string) => dir.split('-')[0]!.toUpperCase();

interface Fixture {
  why: string;
  env?: Partial<GateEnv>;
  add?: Partial<Record<Collection, { id: string; data: object }[]>>; // new entries
  patch?: Partial<Record<Collection, { id: string; data: object }[]>>; // merged over a seed entry
  dist?: { file: string; text: string }[];
}

/** The files a fixture writes: added entries as they are, patches merged over the seed entry. */
function entries(f: Fixture, seed: Snapshot) {
  const out: { c: Collection; id: string; file: string; data: object }[] = [];
  for (const [kind, map] of [
    ['add', f.add],
    ['patch', f.patch],
  ] as const)
    for (const [c, list] of Object.entries(map ?? {}) as [
      Collection,
      { id: string; data: object }[],
    ][])
      for (const { id, data } of list) {
        const base = kind === 'patch' ? seed[c].find((e) => e.id === id) : undefined;
        if (kind === 'patch' && !base)
          throw new Error(`patch target ${c}/${id} is not in the seed`);
        out.push({
          c,
          id,
          file: base?.file ?? `${c}/${id}.json`,
          data: { ...base?.data, ...data },
        });
      }
  return out;
}

/** The seed content with the fixture applied. */
function apply(f: Fixture): { snap: Snapshot; env: GateEnv } {
  const snap = loadSnapshot('src/content');
  for (const { c, id, file, data } of entries(f, snap)) {
    snap[c] = [...snap[c].filter((e) => e.id !== id), { id, file, data }];
    snap.files = [
      ...snap.files.filter((x) => x.file !== file),
      { file, text: JSON.stringify(data) },
    ];
  }
  return { snap, env: { ...ENV, ...f.env } };
}

function check(f: Fixture) {
  const { snap, env } = apply(f);
  return [...gateContent(snap, env), ...(f.dist ? runDistGates(f.dist, snap, env) : [])];
}

const fixture = (gate: string, kind: string): Fixture =>
  JSON.parse(readFileSync(`tests/fixtures/gates/${gate}/${kind}.json`, 'utf8'));

describe('seed content', () => {
  it('passes every schema and gate', () => {
    expect(check({ why: 'seed' })).toEqual([]);
  });
});

describe.each([...GATES, ...EXTRA])('%s', (gate) => {
  const name = gateOf(gate);
  it(`broken fixture fails the build with ${name}`, () => {
    const f = fixture(gate, 'broken');
    const errors = check(f).filter((v) => v.severity === 'error');
    expect(
      errors.map((v) => v.gate),
      f.why,
    ).toContain(name);
    expect(() => enforce(errors)).toThrow(GateError);
    expect(() => enforce(errors)).toThrow(new RegExp(`\\b${name}\\b`));
  });
  it('near-miss fixture passes', () => {
    const f = fixture(gate, 'near-miss');
    expect(check(f), f.why).toEqual([]);
  });
});

describe('G5 placeholders', () => {
  it.each(['team', 'cities', 'links'] as Collection[])(
    '"[TO CONFIRM]" anywhere in %s fails G5',
    (c) => {
      const errors = check({
        why: c,
        add: { [c]: [{ id: 'x', data: { note: 'Price [TO CONFIRM]' } }] },
      });
      expect(errors.some((v) => v.gate === 'G5' && v.message.includes('[TO CONFIRM]'))).toBe(true);
    },
  );
  it('fails a placeholder in the built output', () => {
    const { snap } = apply({ why: 'dist' });
    const out = runDistGates(
      [{ file: 'index.html', text: '<p>from $19 [to confirm]</p>' }],
      snap,
      ENV,
    );
    expect(out.map((v) => v.gate)).toEqual(['G5']);
  });
});

describe('preview severity', () => {
  it('turns G1/G2/G4/G5/G6 into banners on deploy previews but keeps G3/G7/G8/G9 as errors', () => {
    const preview = { context: 'deploy-preview' };
    const g5 = check({ ...fixture('g5', 'broken'), env: preview }).filter((v) => v.gate === 'G5');
    const g8 = check({ ...fixture('g8', 'broken'), env: preview }).filter((v) => v.gate === 'G8');
    expect(g5.length).toBeGreaterThan(0);
    expect(g8.length).toBeGreaterThan(0);
    expect(g5.every((v) => v.severity === 'warn')).toBe(true);
    expect(g8.every((v) => v.severity === 'error')).toBe(true);
  });
});

describe('astro build hooks', () => {
  const KEYS = ['CONTEXT', 'NETLIFY', 'DEPLOY_TARGET', 'SYMPLY_NOW'];
  const saved = Object.fromEntries(KEYS.map((k) => [k, process.env[k]]));
  afterEach(() => {
    for (const [k, v] of Object.entries(saved))
      if (v === undefined) delete process.env[k];
      else process.env[k] = v;
  });

  // Writes the seed plus the fixture to disk and runs the same hooks `astro build` runs.
  it.each([...GATES, ...EXTRA])('the build fails on the %s broken fixture', (gate) => {
    const f = fixture(gate, 'broken');
    const root = mkdtempSync(join(tmpdir(), `gates-${gate}-`));
    try {
      cpSync('src/content', join(root, 'content'), { recursive: true });
      for (const { file, data } of entries(f, loadSnapshot('src/content'))) {
        mkdirSync(dirname(join(root, 'content', file)), { recursive: true });
        writeFileSync(join(root, 'content', file), JSON.stringify(data));
      }
      for (const { file, text } of f.dist ?? []) {
        mkdirSync(dirname(join(root, 'dist', file)), { recursive: true });
        writeFileSync(join(root, 'dist', file), text);
      }
      // Off Netlify, DEPLOY_TARGET decides the deploy target (src/lib/deploy-target.ts).
      delete process.env.CONTEXT;
      delete process.env.NETLIFY;
      if (f.env?.context === 'production') process.env.DEPLOY_TARGET = 'production';
      else delete process.env.DEPLOY_TARGET;
      process.env.SYMPLY_NOW = f.env?.symplyNow ?? f.env?.today ?? '2026-12-13';
      const { hooks } = policyGates(join(root, 'content'));
      const logger = { info: () => {}, warn: () => {} };
      const build = () => {
        hooks['astro:build:start']?.({ logger } as never);
        hooks['astro:build:done']?.({
          dir: pathToFileURL(join(root, 'dist') + '/'),
          logger,
        } as never);
      };
      expect(build).toThrow(new RegExp(`Policy gates failed[\\s\\S]*\\b${gateOf(gate)}\\b`));
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });
});

describe('extra cases from review', () => {
  const profile = (quote: string) => ({
    ...fixture('g3', 'broken'),
    add: {
      profiles: [
        {
          id: 'test-person-a',
          data: { ...(fixture('g3', 'broken').add!.profiles![0]!.data as object), quote },
        },
      ],
    },
  });
  it('G3 catches numbered streets and postal codes', () => {
    for (const q of ['Our place is 22345 119 Avenue.', 'Mail us at V2X 1A1.'])
      expect(check(profile(q)).map((v) => v.gate)).toContain('G3');
  });
  it.each(['Lorem dolor sit', 'Call [CITY NAME] today'])('G5 catches "%s"', (note) => {
    const errors = check({ why: note, add: { team: [{ id: 'x', data: { note } }] } });
    expect(errors.map((v) => v.gate)).toContain('G5');
  });
  it('G6 matches an offer anchor exactly', () => {
    const f = fixture('g6', 'broken');
    const html = '<section id="offer-MM2611-TESTCO-2">another offer</section>';
    const { snap, env } = apply(f);
    expect(runDistGates([{ file: 'a.html', text: html }], snap, env)).toEqual([]);
  });
  it('G9 sees noindex with attributes in either order', () => {
    const { snap } = apply({ why: 'dist' });
    const html = '<meta content="noindex" name="robots">';
    const out = runDistGates([{ file: 'index.html', text: html }], snap, {
      ...ENV,
      context: 'production',
    });
    expect(out.map((v) => v.gate)).toEqual(['G9']);
  });
  it('G9 lets the production 404 page send noindex', () => {
    const { snap } = apply({ why: 'dist' });
    const html = '<html lang="en-CA"><meta name="robots" content="noindex, nofollow"></html>';
    const out = runDistGates([{ file: '404.html', text: html }], snap, {
      ...ENV,
      context: 'production',
    });
    expect(out).toEqual([]);
  });
  it('G9 lets the lead-form thanks pages stay noindex in production, and nothing deeper', () => {
    const { snap } = apply({ why: 'dist' });
    const html = '<html lang="en-CA"><meta name="robots" content="noindex, nofollow"></html>';
    const prod = { ...ENV, context: 'production' as const };
    const run = (file: string) => runDistGates([{ file, text: html }], snap, prod);
    for (const file of [
      'links/index.html',
      'search/index.html',
      'advertise/thanks/index.html',
      'maple-meadows/advertise/thanks/index.html',
      'contact/thanks/index.html',
    ])
      expect(run(file), file).toEqual([]);
    for (const file of [
      'advertise/index.html',
      'maple-meadows/advertise/index.html',
      'a/b/advertise/thanks/index.html',
      'contact/index.html',
      'maple-meadows/contact/thanks/index.html',
    ])
      expect(
        run(file).map((v) => v.gate),
        file,
      ).toEqual(['G9']);
  });
  it('fails loudly on an empty content directory', () => {
    expect(() => loadSnapshot('does-not-exist')).toThrow(/nothing to check/);
  });
});

describe('one definition of production (G9 and S-02)', () => {
  it('maps the deploy environment the same way as deployTarget()', () => {
    expect(gateContext({ DEPLOY_TARGET: 'production' })).toBe('production');
    expect(gateContext({ NETLIFY: 'true', CONTEXT: 'production' })).toBe('production');
    expect(
      gateContext({ NETLIFY: 'true', CONTEXT: 'deploy-preview', DEPLOY_TARGET: 'production' }),
    ).toBe('deploy-preview');
    expect(
      gateContext({ NETLIFY: 'true', CONTEXT: 'branch-deploy', DEPLOY_TARGET: 'utwebqdev' }),
    ).toBe('utwebqdev');
    expect(gateContext({ CONTEXT: 'production' })).toBe('preview'); // off Netlify, CONTEXT alone is not production
    expect(gateContext({})).toBe('preview');
  });
  it('fails G9 for DEPLOY_TARGET=production with SYMPLY_NOW set', () => {
    const saved = { DEPLOY_TARGET: process.env.DEPLOY_TARGET, SYMPLY_NOW: process.env.SYMPLY_NOW };
    try {
      process.env.DEPLOY_TARGET = 'production';
      process.env.SYMPLY_NOW = '2027-01-04';
      expect(() => enforce(gateContent(loadSnapshot('src/content'), envFromProcess()))).toThrow(
        /G9 env: SYMPLY_NOW is set in a production build/,
      );
    } finally {
      for (const [k, v] of Object.entries(saved))
        if (v === undefined) delete process.env[k];
        else process.env[k] = v;
    }
  });
});

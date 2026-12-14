// L1: every gate fails on its broken fixture and passes its near-miss; the seed passes all gates.
import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { afterEach, describe, expect, it } from 'vitest';
import { policyGates } from '../../src/policy/integration';
import { runDistGates, type Collection, type GateEnv, type Snapshot } from '../../src/policy/gates';
import { enforce, gateContent, GateError, loadSnapshot } from '../../src/policy/run';

const ENV: GateEnv = { context: 'local', today: '2026-12-13' };
const GATES = ['g1', 'g2', 'g3', 'g4', 'g5', 'g6', 'g7', 'g8', 'g9'];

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

describe.each(GATES)('%s', (gate) => {
  const name = gate.toUpperCase();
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
      [{ file: 'index.html', text: '<p>from $220 [to confirm]</p>' }],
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
    expect(g5.every((v) => v.severity === 'warn')).toBe(true);
    expect(g8.every((v) => v.severity === 'error')).toBe(true);
  });
});

describe('astro build hooks', () => {
  const saved = { CONTEXT: process.env.CONTEXT, SYMPLY_NOW: process.env.SYMPLY_NOW };
  afterEach(() => Object.assign(process.env, saved));

  // Writes the seed plus the fixture to disk and runs the same hooks `astro build` runs.
  it.each(GATES)('the build fails with %s on its broken fixture', (gate) => {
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
      process.env.CONTEXT = f.env?.context ?? 'local';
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
      expect(build).toThrow(new RegExp(`Policy gates failed[\\s\\S]*\\b${gate.toUpperCase()}\\b`));
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });
});

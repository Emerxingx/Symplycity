import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { checkCodes } from '../../scripts/check-link-codes.mjs';

const L = (code: string, o: Record<string, unknown> = {}) => ({
  code,
  kind: 'qr',
  placement: `Postcard ${code}`,
  destination: { type: 'internal', path: `/${code}/` },
  status: 'active',
  ...o,
});
const reg = (city: string, ...links: unknown[]) => ({ city, links });
type Registers = Record<string, { city: string; links: unknown[] } | null>;
const check = (b: Registers, h: Registers): string[] => checkCodes(b, h);

describe('printed link codes are protected (synthetic registers)', () => {
  const base = { 'a.json': reg('a', L('a-1'), L('a-2')), 'b.json': reg('b', L('b-1')) };

  it('passes when nothing changed, a code is added, or a code is retired and kept', () => {
    expect(check(base, base)).toEqual([]);
    expect(check(base, { ...base, 'a.json': reg('a', L('a-1'), L('a-2'), L('a-3')) })).toEqual([]);
    expect(
      check(base, {
        ...base,
        'a.json': reg('a', L('a-1', { status: 'retired', retired_to: '/x/' }), L('a-2')),
      }),
    ).toEqual([]);
  });
  it('passes a new city register', () => {
    expect(check(base, { ...base, 'c.json': reg('c', L('c-1')) })).toEqual([]);
  });
  it('fails when a code is deleted', () => {
    const p = check(base, { ...base, 'a.json': reg('a', L('a-1')) });
    expect(p).toHaveLength(1);
    expect(p[0]).toMatch(/a-2.*deleted/);
  });
  it('fails when a code is renamed, and says to retire it instead', () => {
    const p = check(base, { ...base, 'a.json': reg('a', L('a-1'), { ...L('a-2'), code: 'a-9' }) });
    expect(p[0]).toMatch(/a-2.*renamed to "a-9"/);
  });
  it('fails when a code moves to another city register', () => {
    const p = check(base, { 'a.json': reg('a', L('a-1')), 'b.json': reg('b', L('b-1'), L('a-2')) });
    expect(p[0]).toMatch(/a-2.*moved to b\.json/);
  });
  it('fails when a register is removed or its city is changed', () => {
    expect(check(base, { 'a.json': base['a.json'] })[0]).toMatch(/b\.json.*removed/);
    expect(check(base, { ...base, 'b.json': reg('a', L('b-1')) })[0]).toMatch(/city changed/);
  });
  it('ignores an empty base register, and a base file that could not be read', () => {
    expect(check({ 'z.json': reg('z') }, {})).toEqual([]);
    expect(check({ 'z.json': null }, {})).toEqual([]);
  });
});

// The script run for real against throwaway git repositories (SC-LINK-BASE-01): a comparison that cannot be made must fail.
describe('the command fails closed', { timeout: 60_000 }, () => {
  const script = resolve('scripts/check-link-codes.mjs');
  const tmp = mkdtempSync(join(tmpdir(), 'link-codes-'));
  afterAll(() => rmSync(tmp, { recursive: true, force: true }));
  const sh = (cwd: string, ...args: string[]) =>
    spawnSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@example.com', ...args], {
      cwd,
      encoding: 'utf8',
    });
  const repo = (name: string, files: Record<string, string>) => {
    const dir = join(tmp, name);
    mkdirSync(dir, { recursive: true });
    sh(dir, 'init', '-q');
    writeFileSync(join(dir, 'README.md'), 'x');
    for (const [rel, text] of Object.entries(files)) {
      mkdirSync(join(dir, rel, '..'), { recursive: true });
      writeFileSync(join(dir, rel), text);
    }
    sh(dir, 'add', '-A');
    sh(dir, 'commit', '-q', '-m', 'base');
    return dir;
  };
  const run = (cwd: string, base: string) =>
    spawnSync(process.execPath, [script, '--base', base], { cwd, encoding: 'utf8' });
  const regJson = JSON.stringify({
    city: 'a',
    links: [{ code: 'a-1', placement: 'p', destination: { type: 'internal', path: '/a/' } }],
  });

  it('passes a valid base that has no register yet (the first introduction)', () => {
    const dir = repo('empty', {});
    const r = run(dir, 'HEAD');
    expect(r.status).toBe(0);
    expect(r.stdout).toContain('0 registers');
  });
  it('passes a valid unchanged register', () => {
    const dir = repo('same', { 'src/content/links/a.json': regJson });
    const r = run(dir, 'HEAD');
    expect(r.status).toBe(0);
    expect(r.stdout).toContain('1 registers');
  });
  it('fails (not 0) when the base cannot be found', () => {
    const dir = repo('nobase', { 'src/content/links/a.json': regJson });
    const r = run(dir, 'no-such-ref');
    expect(r.status).toBe(2);
    expect(r.stderr).toMatch(/Cannot compare/);
  });
  it('fails when the proposed register is not valid JSON, or the base one is', () => {
    const dir = repo('badhead', { 'src/content/links/a.json': regJson });
    writeFileSync(join(dir, 'src/content/links/a.json'), '{ not json');
    expect(run(dir, 'HEAD').status).toBe(2);
    const bad = repo('badbase', { 'src/content/links/a.json': '{ not json' });
    const r = run(bad, 'HEAD');
    expect(r.status).toBe(2);
    expect(r.stderr).toMatch(/not valid JSON/);
  });
  it('fails a deleted code with exit 1', () => {
    const dir = repo('deleted', { 'src/content/links/a.json': regJson });
    writeFileSync(join(dir, 'src/content/links/a.json'), JSON.stringify({ city: 'a', links: [] }));
    const r = run(dir, 'HEAD');
    expect(r.status).toBe(1);
    expect(r.stderr).toMatch(/a-1.*deleted/);
  });
});

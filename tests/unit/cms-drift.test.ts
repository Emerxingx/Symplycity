// SC-CMS-17: repeatable drift test for the generated CMS admin config.
import { describe, expect, it } from 'vitest';
import { writeFileSync, mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
// @ts-expect-error plain .mjs without types
import { drift, RETIRED_FIELDS } from '../../scripts/cms-drift.mjs';
// @ts-expect-error plain .mjs without types
import { configYaml } from '../../scripts/build-cms.mjs';

describe('CMS generated config drift', () => {
  it('the source config offers none of the retired fields', () => {
    const yml = configYaml() as string;
    for (const f of RETIRED_FIELDS as string[]) expect(yml).not.toContain(`"${f}"`);
  });
  it('the local build, when present, is exactly what the source produces now', () => {
    const r = drift() as { built: boolean; problems: string[] };
    expect(r.problems).toEqual([]);
  });
  it('detects a stale file and a retired field (self-test of the check)', () => {
    const dir = mkdtempSync(join(tmpdir(), 'cmsdrift-'));
    const stale = join(dir, 'config.yml');
    writeFileSync(stale, `${configYaml() as string}\n"form_intro"\n`);
    const r = drift(stale) as { built: boolean; problems: string[] };
    expect(r.built).toBe(true);
    expect(r.problems.join(' ')).toMatch(/stale build/);
    expect(r.problems.join(' ')).toMatch(/retired field form_intro/);
    const ok = join(dir, 'ok.yml');
    writeFileSync(ok, configYaml() as string);
    expect((drift(ok) as { problems: string[] }).problems).toEqual([]);
    expect(readFileSync(ok, 'utf8').length).toBeGreaterThan(1000);
  });
});

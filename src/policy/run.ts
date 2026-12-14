// Loads content from disk, checks schemas, runs the gates and fails with each gate's name.
import { readFileSync, readdirSync, statSync, existsSync } from 'node:fs';
import { join, relative, basename, dirname, extname } from 'node:path';
import type { z } from 'astro/zod';
import * as schemas from '../lib/schemas';
import { today } from '../lib/now';
import {
  COLLECTIONS,
  runContentGates,
  type Collection,
  type GateEnv,
  type Snapshot,
  type Violation,
} from './gates';

const SCHEMA: Partial<Record<Collection, z.ZodType>> = {
  settings: schemas.settingsSchema,
  cities: schemas.citySchema,
  'ad-positions': schemas.adPositionsSchema,
  'rate-cards': schemas.rateCardSchema,
  categories: schemas.categoriesSchema,
  team: schemas.teamSchema,
  links: schemas.linkRegisterSchema,
  advertisers: schemas.advertiserSchema,
  profiles: schemas.profileSchema,
  stories: schemas.storySchema,
  offers: schemas.offerSchema,
};

export function listFiles(dir: string): string[] {
  if (!existsSync(dir)) return [];
  return readdirSync(dir).flatMap((name) => {
    const full = join(dir, name);
    return statSync(full).isDirectory() ? listFiles(full) : [full];
  });
}

export function loadSnapshot(contentDir: string): Snapshot {
  const snap = { files: [] } as unknown as Snapshot;
  for (const c of COLLECTIONS) snap[c] = [];
  for (const full of listFiles(contentDir)) {
    const file = relative(contentDir, full).replaceAll('\\', '/');
    const collection = file.split('/')[0] as Collection;
    const text = readFileSync(full, 'utf8');
    snap.files.push({ file, text });
    if (!COLLECTIONS.includes(collection)) continue;
    if (extname(full) !== '.json')
      throw new Error(`${file}: only .json content is gated so far (Markdown arrives with F-13)`);
    const id = basename(full) === 'index.json' ? basename(dirname(full)) : basename(full, '.json');
    snap[collection].push({ id, file, data: JSON.parse(text) });
  }
  // An empty snapshot would pass every gate: a wrong content path must fail loudly.
  if (!snap.settings.length || !snap.cities.length)
    throw new Error(`${contentDir}: no settings or cities found; the gates have nothing to check`);
  return snap;
}

export function checkSchemas(s: Snapshot): Violation[] {
  const out: Violation[] = [];
  for (const c of COLLECTIONS)
    for (const { file, data } of s[c]) {
      const result = SCHEMA[c]?.safeParse(data);
      for (const issue of result?.success === false ? result.error.issues : [])
        out.push({
          gate: 'SCHEMA',
          where: `${file} ${issue.path.join('.')}`,
          message: issue.message,
          severity: 'error',
        });
    }
  return out;
}

export function envFromProcess(): GateEnv {
  return {
    context: process.env.CONTEXT ?? 'local',
    symplyNow: process.env.SYMPLY_NOW,
    today: today(),
  };
}

export function gateContent(s: Snapshot, env: GateEnv): Violation[] {
  return [...checkSchemas(s), ...runContentGates(s, env)];
}

export class GateError extends Error {}

/** Throws a GateError naming every failing gate; returns the warnings. */
export function enforce(violations: Violation[]): Violation[] {
  const errors = violations.filter((v) => v.severity === 'error');
  if (errors.length) {
    const lines = errors.map((v) => `  ${v.gate} ${v.where}: ${v.message}`);
    throw new GateError(`Policy gates failed (${errors.length}):\n${lines.join('\n')}`);
  }
  return violations.filter((v) => v.severity === 'warn');
}

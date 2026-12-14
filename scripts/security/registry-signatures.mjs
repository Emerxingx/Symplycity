// S1 fallback for `npm audit signatures`. npm aborts the whole check when the registry returns a
// body it can't parse for one package's attestations (seen: a CDN-cached text/plain "OK"), so
// nothing at all gets verified. Here the gate (1) names that package and needs a dated waiver for
// it, otherwise ERROR, and (2) still verifies the registry signature of every package in the
// lockfile itself: ECDSA over "<name>@<version>:<integrity>" with npm's published keys.
import { verify } from 'node:crypto';

const REGISTRY = 'https://registry.npmjs.org';

/** The package npm choked on, e.g. "tinybench@6.2.5", or null if the failure is something else. */
export function unparseableAttestation(npmOutput) {
  const m = npmOutput.match(/invalid json response body at \S+\/attestations\/(\S+?) reason:/);
  return m ? decodeURIComponent(m[1]) : null;
}

/**
 * Waiver lines: "<name>@<version> | <expires YYYY-MM-DD> | <reason>". Returns the live waiver for
 * `spec`, or a string saying why there is none. An expiry more than 30 days out is not accepted.
 */
export function findWaiver(lines, spec, today) {
  for (const line of lines) {
    const [who, expires, reason] = line.split('|').map((p) => p.trim());
    if (who !== spec) continue;
    const end = new Date(`${expires}T23:59:59Z`);
    const days = (end.getTime() - today.getTime()) / 86400000;
    if (Number.isNaN(days) || !reason) return `waiver for ${spec} is malformed`;
    if (days < 0) return `waiver for ${spec} expired on ${expires}`;
    if (days > 31) return `waiver for ${spec} runs past 30 days (${expires})`;
    return { spec, expires, reason };
  }
  return `no waiver for ${spec} in security/signature-waivers.txt`;
}

/** Registry packages in a package-lock v3: [{name, version, integrity}]. */
export function lockedPackages(lock) {
  const out = new Map();
  for (const [path, p] of Object.entries(lock.packages ?? {})) {
    if (!path || p.link || !p.resolved?.startsWith(`${REGISTRY}/`)) continue;
    const name = p.name ?? path.replace(/^.*node_modules\//, '');
    out.set(`${name}@${p.version}`, { name, version: p.version, integrity: p.integrity });
  }
  return [...out.values()];
}

async function getJson(url) {
  const res = await fetch(url, { signal: AbortSignal.timeout(20000) });
  if (!res.ok) throw new Error(`${url} -> ${res.status}`);
  return res.json();
}

/** Findings (strings) for every package whose registry signature does not verify. */
export async function verifyRegistrySignatures(lock, { concurrency = 16 } = {}) {
  const { keys } = await getJson(`${REGISTRY}/-/npm/v1/keys`);
  const byId = new Map(keys.map((k) => [k.keyid, k]));
  const pkgs = lockedPackages(lock);
  const findings = [];
  let next = 0;
  async function worker() {
    while (next < pkgs.length) {
      const { name, version, integrity } = pkgs[next++];
      try {
        const doc = await getJson(`${REGISTRY}/${name.replace('/', '%2f')}/${version}`);
        if (doc.dist?.integrity !== integrity) {
          findings.push(`${name}@${version}: lockfile integrity differs from the registry`);
          continue;
        }
        const ok = (doc.dist.signatures ?? []).some(({ keyid, sig }) => {
          const key = byId.get(keyid);
          if (!key) return false;
          return verify(
            'sha256',
            Buffer.from(`${name}@${version}:${integrity}`),
            { key: Buffer.from(key.key, 'base64'), format: 'der', type: 'spki' },
            Buffer.from(sig, 'base64'),
          );
        });
        if (!ok) findings.push(`${name}@${version}: no valid registry signature`);
      } catch (err) {
        findings.push(`${name}@${version}: ${err.message}`);
      }
    }
  }
  await Promise.all(Array.from({ length: concurrency }, worker));
  return { checked: pkgs.length, findings };
}

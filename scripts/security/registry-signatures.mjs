// S1 fallback for `npm audit signatures`. npm aborts the whole check when the registry returns a
// body it can't parse for one package's attestations (seen: a CDN-cached text/plain "OK"), so
// nothing at all gets verified. Here the gate (1) names that package and needs a dated waiver for
// it, otherwise ERROR, and (2) verifies every package in the lockfile itself, as npm's pacote does:
//   - each registry signature: ECDSA over "<name>@<version>:<integrity>" with npm's published keys;
//   - each attestation (npm publish + SLSA provenance): subject = this package and its integrity,
//     then sigstore verification, with the sigstore library bundled inside npm itself.
// Only the waived package's attestations are skipped; its registry signature is still checked.
import { verify } from 'node:crypto';
import { existsSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';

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

/**
 * npm's whole verdict from `npm audit signatures` output, on one line: the "invalid registry
 * signature" / "invalid attestation" / "missing" headings, the packages under them and the
 * "tampered" warning. Without the heading the reader can't tell a bad signature from a bad
 * attestation. Falls back to the last 3 lines when npm printed no verdict (an npm error).
 */
const ANSI = new RegExp(`${String.fromCharCode(27)}\\[[0-9;]*m`, 'g'); // npm's colours
const VERDICT = /\b(invalid|missing)\b.*\b(registry signatures?|attestations?)\b/i;
const npmLines = (out) =>
  out
    .replace(ANSI, '')
    .split(/\r?\n/)
    .map((l) => l.trim());
/** Whether npm printed an invalid/missing verdict heading. */
export const hasVerdict = (out) => npmLines(out).some((l) => VERDICT.test(l));
export function npmSignatureSummary(out) {
  const lines = npmLines(out);
  const start = lines.findIndex((l) => VERDICT.test(l));
  const picked =
    start === -1 ? lines.filter(Boolean).slice(-3) : lines.slice(start).filter(Boolean);
  return picked.join(' | ');
}

/** S1's FAIL detail when npm's check fails for a reason other than the waived "OK" response. */
export function s1FailureDetail(out, code, error) {
  // Seen locally: npm sometimes exits non-zero with no output at all. Say so rather than print nothing.
  return (
    npmSignatureSummary(out) ||
    `npm audit signatures exited ${code} with no output${error ? ` (${error})` : ''}; re-run it`
  );
}

/** The packages npm names under its invalid/missing headings, as "name@version". */
export function flaggedPackages(out) {
  return [
    ...new Set(
      out
        .replace(ANSI, '')
        .split(/\r?\n/)
        .map((l) => l.trim().match(/^(\S+@[^@\s]+) \(https?:\/\/[^)]*\)$/)?.[1])
        .filter(Boolean),
    ),
  ];
}

/**
 * S1 when `npm audit signatures` fails with a verdict (or with no output). On CI npm has twice
 * flagged one genuine package's attestation and then passed on a re-run (source-serif-4 on #46,
 * @astrojs/check on #65; both verified by hand). Tampering doesn't come and go, so npm is run up
 * to `tries` times in all. A later clean run passes S1 only if the gate's own verifier (fresh fetches,
 * outside npm's cache) also passes every package npm flagged; if npm keeps
 * failing, S1 fails. Returns { status, detail } for the gate to record.
 */
export async function recheckSignatures(first, { runNpm, verify, tries = 3, delayMs = 15000 }) {
  const firstDetail = s1FailureDetail(first.out, first.code, first.error);
  const flagged = flaggedPackages(first.out);
  let last = first;
  let run = 1;
  while (run < tries) {
    await new Promise((resolve) => setTimeout(resolve, delayMs));
    run++;
    last = await runNpm();
    if (last.code === 0) break;
  }
  if (last.code !== 0) {
    const lastDetail = s1FailureDetail(last.out, last.code, last.error);
    return {
      status: 'FAIL',
      detail: `failed all ${tries} runs: ${lastDetail}${lastDetail === firstDetail ? '' : ` (run 1: ${firstDetail})`}`,
    };
  }
  const note = `npm failed run 1 (${firstDetail}) and passed run ${run}`;
  // npm printed nothing (or an error, no verdict): its clean run verified every package itself.
  if (!flagged.length && !hasVerdict(first.out))
    return { status: 'PASS', detail: `${note}; npm named no package` };
  // A verdict whose package lines the gate can't read (npm's format changed): check every package.
  const all = !flagged.length;
  const scope = all
    ? "every locked package (npm's verdict named none the gate could read)"
    : flagged.join(', ');
  let result;
  try {
    result = await verify(all ? null : new Set(flagged));
  } catch (err) {
    return {
      status: 'ERROR',
      detail: `${note}; the gate's own check could not run: ${err.message}`,
    };
  }
  const counted = all ? result.checked > 0 : result.checked === flagged.length;
  if (result.findings.length || !counted)
    return {
      status: 'FAIL',
      detail: `${note}, but the gate's own check of ${scope} failed: ${
        result.findings.join('; ') ||
        `found ${result.checked} of ${all ? 'the locked packages' : flagged.length} in the lockfile`
      }`,
    };
  return {
    status: 'PASS',
    detail: `${note}; the gate's own check verified ${scope} (registry signatures and attestations)`,
  };
}

/** The sigstore library inside the npm that ships with this node, or null. */
export function npmSigstore(execPath = process.execPath) {
  const npmDirs = [
    join(dirname(execPath), 'node_modules', 'npm'), // Windows: node.exe beside node_modules
    join(dirname(execPath), '..', 'lib', 'node_modules', 'npm'), // Linux and macOS
  ];
  for (const dir of npmDirs) {
    const pkg = join(dir, 'node_modules', 'sigstore', 'package.json');
    if (existsSync(pkg)) return createRequire(pkg)('sigstore');
  }
  return null;
}

async function getJson(url) {
  const res = await fetch(url, { signal: AbortSignal.timeout(20000) });
  if (!res.ok) throw new Error(`${url} -> ${res.status}`);
  return res.json();
}

/** The text of an attestations URL, parsed; throws "unparseable" when the body is not JSON. */
async function getAttestations(url) {
  const res = await fetch(url, { signal: AbortSignal.timeout(20000) });
  if (!res.ok) throw new Error(`${url} -> ${res.status}`);
  const body = await res.text();
  try {
    return JSON.parse(body).attestations ?? [];
  } catch {
    throw new Error(`unparseable attestations (${JSON.stringify(body.slice(0, 20))})`);
  }
}

const purl = (name, version) => `pkg:npm/${name.replace(/^@/, '%40')}@${version}`;
const hexDigest = (integrity) =>
  Buffer.from(String(integrity).replace(/^sha512-/, ''), 'base64').toString('hex');

/**
 * Findings for one package's attestations, the checks pacote makes: a registry key for each
 * publish-attestation keyid (not expired at signing), subject name and sha512 equal to this
 * package and its lockfile integrity, then sigstore.verify on the bundle.
 */
export async function checkAttestations({ name, version, integrity }, attestations, ctx) {
  const findings = [];
  for (const { predicateType, bundle } of attestations) {
    const kind = String(predicateType).split('/').slice(-2).join('/');
    const where = `${name}@${version} ${kind} attestation`;
    try {
      const statement = JSON.parse(Buffer.from(bundle.dsseEnvelope.payload, 'base64').toString());
      const keyid = bundle.dsseEnvelope.signatures?.[0]?.keyid;
      const key = keyid ? ctx.keys.get(keyid) : undefined;
      if (keyid && !key) {
        findings.push(`${where}: no registry key ${keyid}`);
        continue;
      }
      if (keyid && key.expires) {
        const at = Number(bundle.verificationMaterial?.tlogEntries?.[0]?.integratedTime) * 1000;
        if (!(at < Date.parse(key.expires))) {
          findings.push(`${where}: key ${keyid} expired ${key.expires}`);
          continue;
        }
      }
      const subject = statement.subject?.[0] ?? {};
      if (subject.name !== purl(name, version)) {
        findings.push(`${where}: signed for ${subject.name}`);
        continue;
      }
      if (subject.digest?.sha512 !== hexDigest(integrity)) {
        findings.push(`${where}: signed digest differs from the lockfile integrity`);
        continue;
      }
      await ctx.sigstore.verify(bundle, {
        tufCachePath: ctx.tufCachePath,
        tufForceCache: true,
        keySelector: key ? () => key.pemkey : undefined,
      });
    } catch (err) {
      findings.push(`${where}: does not verify (${err.message})`);
    }
  }
  return findings;
}

/**
 * Verifies every registry package in the lockfile: integrity equals the registry's, every
 * registry signature verifies (at least one, as npm requires), and every attestation verifies.
 * `waived` is the one package whose attestations URL the registry is known to serve broken.
 */
export async function verifyRegistrySignatures(
  lock,
  {
    concurrency = 16,
    waived = null,
    only = null,
    sigstore = npmSigstore(),
    tufCachePath = join(tmpdir(), 'symply-s1-tuf'),
  } = {},
) {
  if (!sigstore) throw new Error('sigstore not found inside npm: attestations cannot be verified');
  const { keys: list } = await getJson(`${REGISTRY}/-/npm/v1/keys`);
  const keys = new Map(
    list.map((k) => [
      k.keyid,
      { ...k, pemkey: `-----BEGIN PUBLIC KEY-----\n${k.key}\n-----END PUBLIC KEY-----` },
    ]),
  );
  const pkgs = lockedPackages(lock).filter(
    ({ name, version }) => !only || only.has(`${name}@${version}`),
  );
  const findings = [];
  let attested = 0;
  let next = 0;
  async function worker() {
    while (next < pkgs.length) {
      const pkg = pkgs[next++];
      const { name, version, integrity } = pkg;
      try {
        const doc = await getJson(`${REGISTRY}/${name.replace('/', '%2f')}/${version}`);
        if (doc.dist?.integrity !== integrity) {
          findings.push(`${name}@${version}: lockfile integrity differs from the registry`);
          continue;
        }
        const sigs = doc.dist.signatures ?? [];
        const bad = sigs.filter(({ keyid, sig }) => {
          const key = keys.get(keyid);
          if (!key) return true;
          return !verify(
            'sha256',
            Buffer.from(`${name}@${version}:${integrity}`),
            { key: Buffer.from(key.key, 'base64'), format: 'der', type: 'spki' },
            Buffer.from(sig, 'base64'),
          );
        });
        if (!sigs.length) findings.push(`${name}@${version}: no registry signature`);
        for (const { keyid } of bad)
          findings.push(`${name}@${version}: invalid registry signature (keyid ${keyid})`);
        if (!doc.dist.attestations || `${name}@${version}` === waived) continue;
        // Like pacote: always fetch attestations from the registry host, whatever the URL says.
        const url = REGISTRY + new URL(doc.dist.attestations.url).pathname;
        const list = await getAttestations(url);
        if (!list.length) {
          findings.push(`${name}@${version}: the registry lists attestations but served none`);
          continue;
        }
        findings.push(...(await checkAttestations(pkg, list, { keys, sigstore, tufCachePath })));
        attested++;
      } catch (err) {
        findings.push(`${name}@${version}: ${err.message}`);
      }
    }
  }
  await Promise.all(Array.from({ length: concurrency }, worker));
  return { checked: pkgs.length, attested, findings };
}

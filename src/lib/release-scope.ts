// SC-LIVE-92: security/release-scope.json lists the PAGES routes a limited release has not built.
// They are never advertised: the sitemap leaves them out, and the live smoke check
// (scripts/smoke-live.mjs) fails if one appears there and expects each to answer a branded 404.
// A full release defers nothing, so every path stays in.
import releaseScope from '../../security/release-scope.json' with { type: 'json' };

export const deferredPaths: ReadonlySet<string> = new Set(releaseScope.deferred ?? []);

/** Paths the sitemap may list: everything given except the deferred pages. */
export const advertisedPaths = (paths: readonly string[]): string[] =>
  paths.filter((p) => !deferredPaths.has(p));

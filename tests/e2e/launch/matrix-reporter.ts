// Writes matrix-results/<project>.json for docs/qa/symplycity/gen_matrix.py: { "<row id>": { status,
// actual, evidence } }. Only tests that carry a matrix-row annotation are written. The row id is that
// annotation plus the engine (-ch, -fi, -we, from the project name), or a matrix-row-exact id as is. Only passed or failed rows are
// written: a skipped test, or one interrupted or timed out before it finished, stays untested. A
// row that passed with a 'blocked' annotation (an assertion the browser under automation cannot
// make) is written as blocked, never passed; a failed row stays failed.
import { mkdirSync, writeFileSync } from 'node:fs';
const ANSI = new RegExp(`${String.fromCharCode(27)}\\[[0-9;]*m`, 'g');
import type { Reporter, TestCase, TestResult } from '@playwright/test/reporter';

type Row = { status: 'passed' | 'failed' | 'blocked'; actual: string; evidence: string };

export default class MatrixReporter implements Reporter {
  private rows = new Map<string, Record<string, Row>>();
  private evidence =
    process.env.MATRIX_EVIDENCE ?? `local run ${new Date().toISOString()} (not CI evidence)`;

  onTestEnd(test: TestCase, result: TestResult) {
    const notes = [...test.annotations, ...(result.annotations ?? [])];
    const base = notes.find((a) => a.type === 'matrix-row')?.description;
    const exactId = notes.find((a) => a.type === 'matrix-row-exact')?.description;
    if (!base && !exactId) return;
    if (result.status !== 'passed' && result.status !== 'failed') return;
    const project = test.parent.project()?.name ?? 'unknown';
    const id = exactId ?? `${base}-${project.slice(0, 2)}`;
    const actual = notes
      .filter((a) => a.type === 'actual')
      .map((a) => a.description)
      .join('; ');
    const errors = result.errors
      .map((e) => (e.message ?? '').replace(ANSI, '').split('\n')[0])
      .filter(Boolean)
      .slice(0, 4);
    const blocked = notes.filter((a) => a.type === 'blocked').map((a) => a.description);
    const status = result.status === 'passed' && blocked.length ? 'blocked' : result.status;
    const rows = this.rows.get(project) ?? {};
    rows[id] = {
      status,
      actual:
        (status === 'failed' ? `FAIL: ${errors.join(' | ')}; ` : '') +
        (blocked.length ? `BLOCKED: ${blocked.join(' | ')}; ` : '') +
        actual,
      evidence: this.evidence,
    };
    this.rows.set(project, rows);
  }

  onEnd() {
    if (!this.rows.size) return;
    mkdirSync('matrix-results', { recursive: true });
    for (const [project, rows] of this.rows) {
      writeFileSync(`matrix-results/${project}.json`, `${JSON.stringify(rows, null, 1)}\n`);
      const n = Object.values(rows);
      console.log(
        `matrix-results/${project}.json: ${n.length} rows, ` +
          `${n.filter((r) => r.status === 'passed').length} passed, ` +
          `${n.filter((r) => r.status === 'failed').length} failed, ` +
          `${n.filter((r) => r.status === 'blocked').length} blocked`,
      );
    }
  }
}

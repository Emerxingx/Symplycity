import { defineConfig } from 'vitest/config';

// L1 unit and gate-fixture tests (HANDOFF §8.8).
export default defineConfig({
  test: { include: ['tests/unit/**/*.test.ts'], environment: 'node' },
});

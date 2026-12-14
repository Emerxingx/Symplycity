// Conventional Commits; the types match the branch-name rule (scripts/check-branch-name.mjs).
export default {
  extends: ['@commitlint/config-conventional'],
  rules: {
    'type-enum': [
      2,
      'always',
      [
        'feat',
        'fix',
        'content',
        'chore',
        'docs',
        'refactor',
        'perf',
        'test',
        'ci',
        'build',
        'security',
        'revert',
      ],
    ],
    'header-max-length': [2, 'always', 100],
  },
};

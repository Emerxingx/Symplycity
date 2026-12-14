// Stylelint (P-03). Colours must come from design tokens (custom properties);
// spacing may not use px. tokens.css, when it lands, is the one place raw values live.
export default {
  extends: ['stylelint-config-standard'],
  plugins: ['stylelint-declaration-strict-value'],
  overrides: [{ files: ['**/*.astro'], customSyntax: 'postcss-html' }],
  ignoreFiles: ['dist/**', 'node_modules/**', '.astro/**'],
  rules: {
    'scale-unlimited/declaration-strict-value': [
      ['/color$/', 'fill', 'stroke'],
      {
        ignoreValues: ['currentcolor', 'inherit', 'transparent', 'initial', 'unset', 'none'],
        ignoreFunctions: false,
      },
    ],
    'declaration-property-unit-disallowed-list': {
      '/^(margin|padding|gap|row-gap|column-gap|inset)/': ['px'],
    },
  },
};

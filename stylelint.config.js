// Stylelint (P-03). Colours must come from design tokens (custom properties);
// spacing may not use px. tokens.css, when it lands, is the one place raw values live.
export default {
  extends: ['stylelint-config-standard'],
  plugins: ['stylelint-declaration-strict-value'],
  overrides: [
    { files: ['**/*.astro'], customSyntax: 'postcss-html' },
    {
      // The one file allowed raw colour values, once design tokens land.
      files: ['src/styles/tokens.css'],
      rules: {
        'color-no-hex': null,
        'color-named': null,
        'function-disallowed-list': null,
        'scale-unlimited/declaration-strict-value': null,
      },
    },
  ],
  ignoreFiles: ['dist/**', 'node_modules/**', '.astro/**'],
  rules: {
    // Astro's scoped-style escape hatch.
    'selector-pseudo-class-no-unknown': [true, { ignorePseudoClasses: ['global'] }],
    'scale-unlimited/declaration-strict-value': [
      ['/color$/', 'fill', 'stroke'],
      {
        ignoreValues: ['currentcolor', 'inherit', 'transparent', 'initial', 'unset', 'none'],
        ignoreFunctions: false,
      },
    ],
    // Shorthands like `background: #fff` or `border: 1px solid red` slip past the rule above.
    'color-no-hex': true,
    'color-named': 'never',
    'function-disallowed-list': [
      'rgb',
      'rgba',
      'hsl',
      'hsla',
      'hwb',
      'lab',
      'lch',
      'oklab',
      'oklch',
    ],
    'declaration-property-unit-disallowed-list': {
      '/^(scroll-)?(margin|padding)|^(gap|row-gap|column-gap|inset)/': ['px'],
    },
  },
};

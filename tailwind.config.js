/** @type {import('tailwindcss').Config} */
const token = (name) => `rgb(var(--${name}) / <alpha-value>)`;

export default {
  content: ['./index.html', './src/**/*.{vue,ts}'],
  theme: {
    extend: {
      colors: {
        ink: token('ink'),
        raised: token('raised'),
        line: token('line'),
        fg: token('fg'),
        muted: token('muted'),
        sage: token('sage'),
        clay: token('clay'),
        panel: token('panel'),
        'panel-mid': token('panel-mid'),
        'panel-fg': token('panel-fg'),
        'heat-1': token('heat-1'),
        'heat-2': token('heat-2'),
        'heat-3': token('heat-3'),
        'hand-r': token('hand-r'),
        'hand-l': token('hand-l'),
      },
      fontFamily: {
        sans: ['"Atkinson Hyperlegible Next Variable"', 'ui-sans-serif', 'system-ui', 'sans-serif'],
      },
    },
  },
  plugins: [],
};

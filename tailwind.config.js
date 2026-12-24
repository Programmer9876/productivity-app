const token = (name) => `rgb(var(--${name}) / <alpha-value>)`

/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: Object.fromEntries(
        [
          'canvas', 'surface', 'ink', 'muted', 'line',
          'accent', 'accent-soft', 'on-accent',
          'cheat', 'cheat-ink', 'cheat-soft',
          'heat-1', 'heat-2', 'heat-3', 'heat-4',
        ].map((name) => [name, token(name)]),
      ),
    },
  },
  plugins: [],
}

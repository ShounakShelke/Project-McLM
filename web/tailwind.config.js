/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  darkMode: ['selector', ':is(.dark, .eink)'],
  theme: {
    extend: {
      fontFamily: {
        display: ['"Astryx"', '"Space Grotesk"', 'system-ui', 'sans-serif'],
        sans: ['"Google Sans"', '"Plus Jakarta Sans"', 'system-ui', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'ui-monospace', 'SFMono-Regular', 'monospace'],
      },
      colors: {
        canvas: 'var(--bg-canvas)',
        surface: 'var(--bg-surface)',
        'surface-alt': 'var(--bg-surface-alt)',
        borderc: 'var(--border-color)',
        primary: 'var(--color-primary)',
        accent: 'var(--color-accent)',
        positive: 'var(--color-positive)',
        ink: 'var(--text-primary)',
        muted: 'var(--text-muted)',
      },
    },
  },
  plugins: [],
};

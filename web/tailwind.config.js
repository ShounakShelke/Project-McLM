/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        display: ['"Plus Jakarta Sans"', '"Inter"', 'system-ui', 'sans-serif'],
        heading: ['"Plus Jakarta Sans"', '"Inter"', 'system-ui', 'sans-serif'],
        sans: ['"Inter"', '"Plus Jakarta Sans"', 'system-ui', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'ui-monospace', 'SFMono-Regular', 'monospace'],
      },
      colors: {
        /* Obsidian Ink Single-Theme Palette */
        'ink-void': 'var(--ink-void)',
        'ink-base': 'var(--ink-base)',
        'ink-elevated': 'var(--ink-elevated)',
        'ink-glass': 'var(--ink-glass)',
        'ink-glass-hover': 'var(--ink-glass-hover)',
        'ink-border': 'var(--ink-border-subtle)',
        'ink-border-specular': 'var(--ink-border-specular)',
        'ink-border-active': 'var(--ink-border-active)',
        'ink-primary': 'var(--ink-text-primary)',
        'ink-secondary': 'var(--ink-text-secondary)',
        'ink-tertiary': 'var(--ink-text-tertiary)',
        'ink-accent': 'var(--ink-accent)',
        'ink-success': 'var(--ink-success)',
        'ink-warning': 'var(--ink-warning)',
        'ink-danger': 'var(--ink-danger)',

        /* Semantic aliases mapped strictly to Obsidian Ink for seamless component harmony */
        canvas: 'var(--ink-void)',
        surface: 'var(--ink-elevated)',
        'surface-alt': 'var(--ink-base)',
        borderc: 'var(--ink-border-subtle)',
        primary: 'var(--ink-accent)',
        accent: 'var(--ink-danger)',
        positive: 'var(--ink-success)',
        warning: 'var(--ink-warning)',
        ink: 'var(--ink-text-primary)',
        muted: 'var(--ink-text-secondary)',
      },
      borderRadius: {
        xl: '0.875rem',
        '2xl': '1.125rem',
      },
      boxShadow: {
        'ink-glass':
          '0 18px 48px rgba(0, 0, 0, 0.52), 0 1px 0 inset rgba(255, 255, 255, 0.16), 0 0 0 1px rgba(255, 255, 255, 0.06)',
        'ink-glow':
          '0 0 0 1px rgba(124, 156, 255, 0.45), 0 10px 34px rgba(99, 140, 255, 0.24)',
      },
    },
  },
  plugins: [],
};

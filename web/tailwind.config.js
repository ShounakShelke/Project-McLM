/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  darkMode: ['selector', ':is(.dark, .eink)'],
  theme: {
    extend: {
      fontFamily: {
        display: ['"Space Grotesk"', '"Inter"', 'system-ui', 'sans-serif'],
        heading: ['"Space Grotesk"', '"Inter"', 'system-ui', 'sans-serif'],
        sans: ['"Inter"', 'system-ui', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'ui-monospace', 'SFMono-Regular', 'monospace'],
      },
      colors: {
        /* v3.1 3-Theme Adaptive Palette (Carbon Dark / Paper Light / Dark E-Ink) */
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
        'ink-accent-deep': 'var(--ink-accent-deep)',
        'ink-accent-bright': 'var(--ink-accent-bright)',
        'ink-accent-secondary': 'var(--ink-accent-secondary)',
        'ink-accent-contrast': 'var(--ink-accent-contrast)',
        'ink-success': 'var(--ink-success)',
        'ink-warning': 'var(--ink-warning)',
        'ink-danger': 'var(--ink-danger)',

        /* Semantic aliases mapped dynamically to active theme */
        canvas: 'var(--ink-void)',
        surface: 'var(--ink-elevated)',
        'surface-alt': 'var(--ink-base)',
        borderc: 'var(--ink-border-subtle)',
        primary: 'var(--ink-accent)',
        accent: 'var(--ink-accent-bright)',
        positive: 'var(--ink-success)',
        warning: 'var(--ink-warning)',
        ink: 'var(--ink-text-primary)',
        muted: 'var(--ink-text-secondary)',
      },
      borderRadius: {
        xl: '0.875rem',
        '2xl': '1.125rem',
      },
    },
  },
  plugins: [],
};

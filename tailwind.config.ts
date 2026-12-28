import type { Config } from 'tailwindcss';

export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        ios: {
          blue: 'rgb(var(--tw-accent-rgb) / <alpha-value>)',
          green: '#34d399',
          red: '#ff2316',
          orange: '#ff9d1c',
          yellow: '#ffc966',
          purple: '#AF52DE',
          gray: '#8E8E93',
          bg: '#F2F2F7',
          card: '#FFFFFF',
          'dark-bg': '#070605',
          'dark-card': '#120e0a',
          'dark-secondary': '#1a140f',
          'dark-tertiary': '#302317',
        },
        binnacle: {
          950: '#070605',
          900: '#0c0a08',
          850: '#120e0a',
          800: '#1a140f',
          700: '#302317',
          600: '#3a2b1d',
        },
        s2k: {
          amber: '#ff9d1c',
          bright: '#ffc966',
          gold: '#ffb347',
          orange: '#ff5d14',
          red: '#ff2316',
          ok: '#34d399',
          cold: '#38bdf8',
        },
      },
      fontFamily: {
        sans: [
          'Inter',
          'system-ui',
          '-apple-system',
          'Segoe UI',
          'Roboto',
          'sans-serif',
        ],
        mono: [
          'ui-monospace',
          'SFMono-Regular',
          'Cascadia Mono',
          'Consolas',
          'Liberation Mono',
          'monospace',
        ],
      },
      boxShadow: {
        ios: '0 1px 3px rgba(0,0,0,0.12), 0 1px 2px rgba(0,0,0,0.06)',
        'ios-lg': '0 4px 20px rgba(0,0,0,0.10)',
        'ios-glow': '0 0 18px rgba(255, 157, 28, 0.28)',
        glass: '0 6px 24px rgba(0,0,0,0.08), inset 0 1px 0 rgba(255,255,255,0.6)',
        'glass-dark': '0 8px 24px rgba(0,0,0,0.45)',
      },
      screens: {
        xs: '375px',
      },
    },
  },
  plugins: [],
} satisfies Config;

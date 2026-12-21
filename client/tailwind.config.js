const c = (v) => `rgb(var(--${v}) / <alpha-value>)`;
/** @type {import('tailwindcss').Config} */
export default {
  darkMode: ['selector', '.dark'],
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        // Legacy semantic aliases mapped to the enterprise palette
        bg: c('bg'),
        panel: c('panel'),
        surface: c('surface'),
        card: c('card'),
        elevated: c('elevated'),
        ink: c('ink'),
        muted: c('muted'),
        line: c('line'),
        accent: c('accent'),
        'accent-hover': c('accent-hover'),
        danger: c('danger'),
        success: c('success'),
        warn: c('warn'),

        // Explicit enterprise design system tokens
        primary: {
          DEFAULT: 'var(--color-primary)',
          hover: 'var(--color-primary-hover)',
          active: 'var(--color-primary-active)',
          light: 'var(--color-primary-light)',
          border: 'var(--color-primary-border)',
        },
        nav: {
          DEFAULT: 'var(--color-nav)',
          deep: 'var(--color-nav-deep)',
          dark: 'var(--color-nav-dark)',
          hover: 'var(--color-nav-hover)',
          selected: 'var(--color-nav-selected)',
          indicator: 'var(--color-nav-indicator)',
          text: 'var(--color-nav-text)',
          icon: 'var(--color-nav-icon)',
        },
        heading: 'var(--color-heading)',
        'text-secondary': 'var(--color-text-secondary)',
        'text-muted': 'var(--color-text-muted)',
        placeholder: 'var(--color-placeholder)',
        disabled: 'var(--color-disabled-text)',
        divider: 'var(--color-divider)',
        'input-border': 'var(--color-input-border)',
        'table-header': 'var(--color-table-header)',
        'row-alt': 'var(--color-row-alternate)',
        'row-hover': 'var(--color-row-hover)',
        'row-selected': 'var(--color-row-selected)',
        'status-success-bg': 'var(--color-success-bg)',
        'status-error-bg': 'var(--color-error-bg)',
        'status-warning-bg': 'var(--color-warning-bg)',
        'status-info': 'var(--color-info)',
        'status-info-bg': 'var(--color-info-bg)',
        'neutral-bg': 'var(--color-neutral-bg)',
      },
      fontFamily: {
        sans: ['"Segoe UI"', '"Inter"', 'Arial', 'sans-serif'],
        serif: ['"Segoe UI"', '"Inter"', 'Arial', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'ui-monospace', 'SFMono-Regular', 'Menlo', 'Consolas', 'monospace'],
      },
      borderRadius: {
        sm: '4px',
        DEFAULT: '4px',
        md: '6px',
        lg: '8px',
        xl: '8px',
        '2xl': '10px',
      },
      boxShadow: {
        soft: 'var(--shadow-card)',
        card: 'var(--shadow-card)',
        lift: 'var(--shadow-dialog)',
        dialog: 'var(--shadow-dialog)',
        composer: 'var(--shadow-card)',
      },
      transitionDuration: {
        fast: '150ms',
        normal: '200ms',
      },
      keyframes: {
        'fade-in': {
          from: { opacity: '0' },
          to: { opacity: '1' },
        },
        'slide-up': {
          from: { opacity: '0', transform: 'translateY(4px)' },
          to: { opacity: '1', transform: 'translateY(0)' },
        },
        'slide-in-right': {
          from: { opacity: '0', transform: 'translateX(12px)' },
          to: { opacity: '1', transform: 'translateX(0)' },
        },
        'slide-in-left': {
          from: { opacity: '0', transform: 'translateX(-12px)' },
          to: { opacity: '1', transform: 'translateX(0)' },
        },
      },
      animation: {
        'fade-in': 'fade-in 150ms ease-out',
        'slide-up': 'slide-up 180ms ease-out',
        'slide-in-right': 'slide-in-right 200ms ease-out',
        'slide-in-left': 'slide-in-left 200ms ease-out',
      },
    },
  },
};

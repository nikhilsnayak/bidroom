import * as stylex from '@stylexjs/stylex';

const DARK = '@media (prefers-color-scheme: dark)';

export const colors = stylex.defineVars({
  page: { default: '#f7f7f8', [DARK]: '#0b0b0c' },
  surface: { default: '#ffffff', [DARK]: '#151517' },
  subtle: { default: '#f1f1f3', [DARK]: '#1f1f22' },
  ink: { default: '#18181b', [DARK]: '#f4f4f5' },
  muted: { default: '#6b6b74', [DARK]: '#a1a1aa' },
  border: { default: '#e7e7ea', [DARK]: '#26262a' },
  borderStrong: { default: '#d4d4d9', [DARK]: '#3a3a40' },
  accent: { default: '#22c55e', [DARK]: '#22c55e' },
  accentInk: { default: '#0b0b0c', [DARK]: '#0b0b0c' },
  accentHover: { default: '#16a34a', [DARK]: '#4ade80' },
  positive: { default: '#15803d', [DARK]: '#4ade80' },
  positiveSoft: { default: '#f0fdf4', [DARK]: 'rgb(74 222 128 / 0.1)' },
  danger: { default: '#c2261c', [DARK]: '#f87171' },
});

export const fonts = stylex.defineVars({
  sans: "'Inter', ui-sans-serif, system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif",
});

export const text = stylex.defineVars({
  xs: '0.75rem',
  small: '0.8125rem',
  body: '0.9375rem',
  lead: '1.0625rem',
  title: '1.25rem',
  display: 'clamp(1.75rem, 1.4rem + 1.5vw, 2.25rem)',
  figure: 'clamp(2.75rem, 2rem + 4vw, 3.75rem)',
});

export const space = stylex.defineVars({
  xxs: '0.25rem',
  xs: '0.5rem',
  sm: '0.75rem',
  md: '1rem',
  lg: '1.5rem',
  xl: '2rem',
  xxl: '4rem',
});

export const radii = stylex.defineVars({
  control: '8px',
  card: '12px',
  pill: '999px',
});

export const shadows = stylex.defineVars({
  card: '0 1px 2px rgb(16 16 20 / 0.04), 0 4px 16px rgb(16 16 20 / 0.04)',
  float: '0 8px 30px rgb(16 16 20 / 0.18)',
});

export const layout = stylex.defineVars({
  column: '36rem',
  wide: '68rem',
});

export const motion = stylex.defineVars({
  out: 'cubic-bezier(.2, .8, .2, 1)',
});

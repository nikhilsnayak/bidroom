import * as stylex from '@stylexjs/stylex';

import { colors, fonts, radii, space, text } from './tokens.stylex.ts';

const focusRing = {
  outlineWidth: { default: '0', ':focus-visible': '2px' },
  outlineStyle: 'solid',
  outlineColor: colors.ink,
  outlineOffset: '2px',
} as const;

export const button = stylex.create({
  base: {
    ...focusRing,
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: space.xs,
    minHeight: '2.75rem',
    paddingInline: '1.125rem',
    borderWidth: '1px',
    borderStyle: 'solid',
    borderRadius: radii.control,
    fontFamily: fonts.sans,
    fontSize: text.body,
    fontWeight: 600,
    lineHeight: 1,
    whiteSpace: 'nowrap',
    cursor: 'pointer',
    transform: { default: 'none', ':active': 'translateY(1px)' },
    transitionProperty: 'background-color, border-color, color, transform, opacity',
    transitionDuration: '150ms',
  },
  primary: {
    color: colors.accentInk,
    backgroundColor: { default: colors.accent, ':hover': colors.accentHover },
    borderColor: 'transparent',
  },
  secondary: {
    color: colors.ink,
    backgroundColor: { default: colors.surface, ':hover': colors.subtle },
    borderColor: colors.borderStrong,
  },
  large: {
    width: '100%',
    minHeight: '3.5rem',
    fontSize: text.lead,
  },
  disabled: {
    opacity: 0.5,
    cursor: 'not-allowed',
    transform: 'none',
  },
});

export const field = stylex.create({
  root: { display: 'grid', gap: space.xxs, alignContent: 'start' },
  label: {
    fontSize: text.small,
    fontWeight: 500,
    color: colors.ink,
  },
  control: {
    ...focusRing,
    outlineOffset: '0',
    width: '100%',
    minHeight: '2.75rem',
    paddingInline: '0.875rem',
    color: colors.ink,
    backgroundColor: colors.surface,
    borderWidth: '1px',
    borderStyle: 'solid',
    borderColor: { default: colors.borderStrong, ':hover': colors.muted, ':focus': colors.ink },
    borderRadius: radii.control,
    fontSize: text.body,
    transitionProperty: 'border-color',
    transitionDuration: '150ms',
    '::placeholder': { color: colors.muted },
  },
  invalid: {
    borderColor: { default: colors.danger, ':hover': colors.danger, ':focus': colors.danger },
  },
  error: {
    fontSize: text.small,
    color: colors.danger,
  },
});

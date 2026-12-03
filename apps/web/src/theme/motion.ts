import * as stylex from '@stylexjs/stylex';

import { motion } from './tokens.stylex.ts';

const fade = stylex.keyframes({
  from: { opacity: 0 },
  to: { opacity: 1 },
});

const settle = stylex.keyframes({
  from: { opacity: 0.4 },
  to: { opacity: 1 },
});

const breathe = stylex.keyframes({
  '0%, 100%': { opacity: 1 },
  '50%': { opacity: 0.35 },
});

const lock = stylex.keyframes({
  '0%': { opacity: 0, transform: 'scale(1.14)' },
  '60%': { opacity: 1, transform: 'scale(0.98)' },
  '100%': { opacity: 1, transform: 'scale(1)' },
});

const rise = stylex.keyframes({
  from: { opacity: 0, transform: 'translateY(0.375rem)' },
  to: { opacity: 1, transform: 'translateY(0)' },
});

const pop = stylex.keyframes({
  from: { transform: 'scale(1.18)' },
  to: { transform: 'scale(1)' },
});

export const animations = stylex.create({
  enter: {
    animationName: fade,
    animationDuration: '200ms',
    animationTimingFunction: motion.out,
    animationFillMode: 'backwards',
  },
  change: {
    animationName: settle,
    animationDuration: '320ms',
    animationTimingFunction: motion.out,
  },
  lock: {
    animationName: lock,
    animationDuration: '520ms',
    animationTimingFunction: motion.out,
    transformOrigin: 'left center',
  },
  rise: {
    animationName: rise,
    animationDuration: '360ms',
    animationTimingFunction: motion.out,
    animationFillMode: 'backwards',
  },
  pop: {
    animationName: pop,
    animationDuration: '260ms',
    animationTimingFunction: motion.out,
    transformOrigin: 'right center',
  },
  breathe: {
    animationName: breathe,
    animationDuration: '1.6s',
    animationIterationCount: 'infinite',
  },
});

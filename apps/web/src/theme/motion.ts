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
  breathe: {
    animationName: breathe,
    animationDuration: '1.6s',
    animationIterationCount: 'infinite',
  },
});

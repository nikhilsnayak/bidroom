import * as stylex from '@stylexjs/stylex';
import { Schema } from 'effect';
import { UiSchema } from 'effect/ui';
import { Canvas, Html, HtmlSubscription } from 'effect/ui/html';

const size = 1000;
const life = 3200;
const fade = 700;
const drag = 700;
const palette = ['#22c55e', '#86efac', '#fbbf24', '#a1a1aa'];

const ConfettiMessage = UiSchema.TaggedEnum({
  TickedFrame: { delta: Schema.Finite },
  ChangedMotion: { reduced: Schema.Boolean },
});

const reducedMotion = '(prefers-reduced-motion: reduce)';

const spread = (index: number, step: number) => (index * step) % 1;

export const confettiAt = (pieces: number, elapsed: number): ReadonlyArray<Canvas.Shape> =>
  Array.from({ length: pieces }, (_, index) => {
    const angle = -Math.PI / 2 + (spread(index, 0.618034) - 0.5) * 2.4;
    const speed = 0.3 + spread(index, 0.754878) * 0.75;
    const weight = spread(index, 0.569841);
    const thrown = drag * (1 - Math.exp(-elapsed / drag));
    return Canvas.Group({
      translate: {
        x: size / 2 + Math.cos(angle) * speed * thrown + Math.sin(elapsed * 0.004 + index) * 14,
        y:
          size * 0.6 +
          Math.sin(angle) * speed * thrown +
          (0.16 + weight * 0.12) * (elapsed - thrown),
      },
      rotate: index + elapsed * (0.003 + weight * 0.006),
      scale: { x: 1, y: Math.cos(elapsed * 0.009 + index) },
      opacity: Math.min(1, Math.max(0, (life - elapsed) / fade)),
      shapes: [
        Canvas.Rect({
          x: -7,
          y: -4,
          width: 14,
          height: 8,
          fill: palette[index % palette.length]!,
        }),
      ],
    });
  });

export const Confetti = Html.component({
  name: 'Confetti',
  props: Schema.Struct({ pieces: Schema.Int }),
  model: Schema.Struct({ elapsed: Schema.Finite, reduced: Schema.Boolean }),
  message: ConfettiMessage,
}).make({
  init: () => ({ elapsed: 0, reduced: true }),
  update: {
    TickedFrame: ($, { delta }) => $.evolve({ elapsed: (elapsed) => elapsed + delta }),
    ChangedMotion: ($, { reduced }) => $.evolve({ reduced: () => reduced }),
  },
  subscriptions: ({ model }) => [
    HtmlSubscription.onMediaQuery(reducedMotion, (reduced) =>
      ConfettiMessage.ChangedMotion({ reduced }),
    ),
    !model.reduced &&
      model.elapsed < life &&
      HtmlSubscription.onAnimationFrame((delta) => ConfettiMessage.TickedFrame({ delta })),
  ],
  view: (h, model) =>
    h.div
      .attr('aria-hidden', 'true')
      .attrs(stylex.attrs(styles.layer))
      .children(
        !model.reduced &&
          model.elapsed < life &&
          Canvas.view(h, {
            width: size,
            height: size,
            pixelRatio: 'auto',
            shapes: confettiAt(h.props.pieces, model.elapsed),
          }).style({ width: '100%', height: '100%', objectFit: 'cover' }),
      ),
});

const styles = stylex.create({
  layer: {
    position: 'fixed',
    inset: 0,
    zIndex: 10,
    pointerEvents: 'none',
  },
});

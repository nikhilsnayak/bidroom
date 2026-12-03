import * as stylex from '@stylexjs/stylex';
import { Schema } from 'effect';
import { Html } from 'effect/ui/html';

import { animations } from '#theme/motion.ts';
import { surface } from '#theme/surfaces.ts';
import { colors, radii, space } from '#theme/tokens.stylex.ts';

import { pulse } from './Pulse.ts';

export const AuctionSkeleton = Html.component({
  name: 'AuctionSkeleton',
  props: Schema.Struct({}),
  model: Schema.Struct({}),
  message: Schema.Never,
}).make({
  init: () => ({}),
  update: ($) => $.model,
  view: (h) =>
    h.div
      .attr('aria-hidden', 'true')
      .attrs(stylex.attrs(styles.page, animations.breathe))
      .children(
        h.div
          .attrs(stylex.attrs(surface.intro))
          .children(
            h.span.attrs(stylex.attrs(surface.badge, styles.bone, styles.w7)).children('\u00a0'),
            h.p
              .attrs(stylex.attrs(surface.title))
              .children(h.span.attrs(stylex.attrs(styles.bar, styles.w20))),
          ),
        h.div
          .attrs(stylex.attrs(surface.split))
          .children(
            h.div
              .attrs(stylex.attrs(surface.pane))
              .children(
                h.div
                  .attrs(stylex.attrs(surface.card, surface.hero))
                  .children(
                    h.div
                      .attrs(stylex.attrs(surface.priceRow))
                      .children(
                        h.div
                          .attrs(stylex.attrs(styles.stack))
                          .children(
                            h.p
                              .attrs(stylex.attrs(surface.muted))
                              .children(h.span.attrs(stylex.attrs(styles.bar, styles.w5))),
                            h.p
                              .attrs(stylex.attrs(surface.figure))
                              .children(h.span.attrs(stylex.attrs(styles.bar, styles.w9))),
                          ),
                        h.div
                          .attrs(stylex.attrs(styles.stack, styles.end))
                          .children(
                            h.p
                              .attrs(stylex.attrs(surface.muted))
                              .children(h.span.attrs(stylex.attrs(styles.bar, styles.w5))),
                            h.p
                              .attrs(stylex.attrs(surface.clock))
                              .children(h.span.attrs(stylex.attrs(styles.bar, styles.w3))),
                          ),
                      ),
                    h.p.children(h.span.attrs(stylex.attrs(styles.bar, styles.w9))),
                    h.div.attrs(stylex.attrs(pulse.frame, styles.bone, styles.chart)),
                    h.p
                      .attrs(stylex.attrs(surface.muted))
                      .children(h.span.attrs(stylex.attrs(styles.bar, styles.w9))),
                    h.p.attrs(stylex.attrs(surface.notice, styles.bone)).children('\u00a0'),
                  ),
              ),
            h.div
              .attrs(stylex.attrs(surface.side))
              .children(
                h.div
                  .attrs(stylex.attrs(surface.card))
                  .children(
                    h.p
                      .attrs(stylex.attrs(surface.cardTitle))
                      .children(
                        h.span.attrs(stylex.attrs(styles.bar, styles.w3)),
                        h.span
                          .attrs(stylex.attrs(surface.badge, styles.bone, styles.w2))
                          .children('\u00a0'),
                      ),
                    h.p
                      .attrs(stylex.attrs(surface.muted))
                      .children(h.span.attrs(stylex.attrs(styles.bar, styles.w14))),
                  ),
              ),
          ),
      ),
});

const styles = stylex.create({
  page: { display: 'flex', flexDirection: 'column', gap: space.md },
  bone: { color: 'transparent', backgroundColor: colors.subtle },
  bar: {
    display: 'inline-block',
    height: '0.75em',
    verticalAlign: 'middle',
    backgroundColor: colors.subtle,
    borderRadius: radii.control,
  },
  w2: { width: '1.75rem' },
  w3: { width: '3.5rem' },
  w5: { width: '5rem' },
  w7: { width: '7rem' },
  w9: { width: '9rem' },
  w14: { width: '14rem', maxWidth: '100%' },
  w20: { width: '20rem', maxWidth: '80%' },
  stack: { display: 'grid' },
  end: { justifyItems: 'end' },
  chart: { borderRadius: radii.control },
});

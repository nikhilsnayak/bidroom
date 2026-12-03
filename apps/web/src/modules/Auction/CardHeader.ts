import * as stylex from '@stylexjs/stylex';
import { Schema } from 'effect';
import { Html } from 'effect/ui/html';

import { surface } from '#theme/surfaces.ts';

export const CardHeader = Html.component({
  name: 'CardHeader',
  props: Schema.Struct({
    title: Schema.String,
    count: Schema.Int,
    spectators: Schema.Int,
  }),
  model: Schema.Struct({}),
  message: Schema.Never,
}).make({
  init: () => ({}),
  update: ($) => $.model,
  view: (h) => {
    const { title, count, spectators } = h.props;
    return h.div
      .attrs(stylex.attrs(surface.cardHeader))
      .children(
        h.h2
          .attrs(stylex.attrs(surface.cardTitle))
          .children(title, h.span.attrs(stylex.attrs(surface.badge)).children(String(count))),
        spectators > 0 && h.p.attrs(stylex.attrs(surface.muted)).children(`${spectators} watching`),
      );
  },
});

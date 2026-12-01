import { requestErrorMessage } from '@bidroom/client-runtime/AppRpcClient';
import { RoomPageLogic } from '@bidroom/client-runtime/modules/Room';
import { Html } from '@effect/ui/html';
import * as stylex from '@stylexjs/stylex';
import { AsyncResult } from 'effect/reactivity';

import { colors, space, text } from '#internal/theme/tokens.stylex.ts';

export const RoomPage = Html.component(RoomPageLogic).make({
  view: (h) =>
    h.section.attrs(stylex.attrs(styles.page)).children(
      AsyncResult.matchWithError(h.queries.room, {
        onInitial: () =>
          h.p.attr('role', 'status').attrs(stylex.attrs(styles.note)).children('Loading room…'),
        onError: (error) =>
          h.p
            .attr('role', 'alert')
            .attrs(stylex.attrs(styles.failure))
            .children(
              error._tag === 'RoomNotFound'
                ? 'This room does not exist.'
                : requestErrorMessage(error),
            ),
        onDefect: () =>
          h.p
            .attr('role', 'alert')
            .attrs(stylex.attrs(styles.failure))
            .children("This room couldn't be loaded."),
        onSuccess: ({ value: title }) =>
          h.div
            .attrs(stylex.attrs(styles.page))
            .children(
              h.p.attrs(stylex.attrs(styles.note)).children('Waiting room'),
              h.h1.attrs(stylex.attrs(styles.heading)).children(title),
            ),
      }),
    ),
});

const styles = stylex.create({
  page: { display: 'grid', gap: space.sm },
  heading: { fontSize: text.display, fontWeight: 800, lineHeight: 1, letterSpacing: '-0.04em' },
  note: { fontSize: text.small, color: colors.muted },
  failure: { color: colors.danger },
});

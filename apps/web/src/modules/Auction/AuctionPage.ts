import { requestErrorMessage } from '@sellmylot/client-runtime/AppRpcClient';
import {
  AuctionPageLayer,
  AuctionPageLogic,
} from '@sellmylot/client-runtime/modules/Auction/AuctionPageLogic';
import * as stylex from '@stylexjs/stylex';
import { AsyncResult } from 'effect/reactivity';
import { Component } from 'effect/ui';
import { Html } from 'effect/ui/html';

import { animations } from '#theme/motion.ts';
import { surface } from '#theme/surfaces.ts';
import { colors, space } from '#theme/tokens.stylex.ts';

import { Live } from './Live.ts';
import { Sold } from './Sold.ts';
import { Waiting } from './Waiting.ts';

export const AuctionPage = Html.component(AuctionPageLogic)
  .make({
    view: (h) =>
      h.section.attrs(stylex.attrs(styles.page)).children(
        AsyncResult.matchWithError(h.queries.auction, {
          onInitial: () => h.p.attr('role', 'status').attr('aria-label', 'Loading auction'),
          onError: (error) =>
            h.p
              .attr('role', 'alert')
              .attrs(stylex.attrs(surface.card, styles.failure))
              .children(
                error._tag === 'AuctionNotFound'
                  ? 'This auction does not exist.'
                  : requestErrorMessage(error),
              ),
          onDefect: () =>
            h.p
              .attr('role', 'alert')
              .attrs(stylex.attrs(surface.card, styles.failure))
              .children("This auction couldn't be loaded."),
          onSuccess: ({ value: view }) =>
            h.div
              .attrs(stylex.attrs(surface.page, animations.enter))
              .children(
                h.header
                  .attrs(stylex.attrs(styles.intro))
                  .children(
                    view.phase._tag === 'Waiting'
                      ? h.span
                          .attrs(stylex.attrs(surface.badge))
                          .children(h.span.attrs(stylex.attrs(surface.dot)), 'Waiting to start')
                      : view.phase._tag === 'Open'
                        ? h.span
                            .attrs(stylex.attrs(surface.badge, surface.live))
                            .children(
                              h.span.attrs(stylex.attrs(surface.dot, animations.breathe)),
                              'Live',
                            )
                        : h.span.attrs(stylex.attrs(surface.badge)).children('Auction ended'),
                    h.h1.attrs(stylex.attrs(surface.title)).children(view.title),
                  ),
                view.phase._tag === 'Waiting'
                  ? Waiting(h, { props: { view } })
                  : view.phase._tag === 'Open'
                    ? Live(h, { props: { view, phase: view.phase } })
                    : Sold(h, { props: { view, bids: view.phase.bids } }),
              ),
        }),
      ),
  })
  .pipe(Component.provide(AuctionPageLayer));

const styles = stylex.create({
  page: { display: 'flex', flexDirection: 'column', flex: '1 1 0', minHeight: 0 },
  intro: { display: 'grid', gap: space.xs },
  failure: { color: colors.danger },
});

import { AuctionPhase, AuctionView } from '@sellmylot/contracts/modules/Auction/Schemas';
import * as stylex from '@stylexjs/stylex';
import { Schema } from 'effect';
import { Html } from 'effect/ui/html';

import { animations } from '#theme/motion.ts';
import { surface } from '#theme/surfaces.ts';
import { colors, space } from '#theme/tokens.stylex.ts';

import { Closed } from './Closed.ts';
import { Live } from './Live.ts';
import { Waiting } from './Waiting.ts';

const Connection = Schema.Literals(['Connected', 'Reconnecting', 'Stopped']);

export const AuctionStage = Html.component({
  name: 'AuctionStage',
  props: Schema.Struct({ view: AuctionView, connection: Connection }),
  model: Schema.Struct({}),
  message: Schema.Never,
}).make({
  init: () => ({}),
  update: ($) => $.model,
  view: (h) => {
    const {
      view: { phase, ...auction },
      connection,
    } = h.props;
    return h.div
      .attr('inert', connection === 'Stopped' ? '' : undefined)
      .attrs(
        stylex.attrs(styles.stage, animations.enter, connection === 'Stopped' && styles.stopped),
      )
      .children(
        h.header.attrs(stylex.attrs(surface.intro)).children(
          h.div.attrs(stylex.attrs(styles.badges)).children(
            AuctionPhase.match(phase, {
              Waiting: () =>
                h.span
                  .attrs(stylex.attrs(surface.badge))
                  .children(h.span.attrs(stylex.attrs(surface.dot)), 'Waiting to start'),
              Open: () =>
                h.span
                  .attrs(stylex.attrs(surface.badge, styles.live))
                  .children(h.span.attrs(stylex.attrs(surface.dot, animations.breathe)), 'Live'),
              Closed: ({ bids }) =>
                h.span
                  .attrs(stylex.attrs(surface.badge))
                  .children(bids.length === 0 ? 'Auction ended' : 'Sold'),
            }),
            connection === 'Reconnecting' &&
              h.span
                .attr('role', 'status')
                .attrs(stylex.attrs(surface.badge, animations.enter))
                .children(
                  h.span.attrs(stylex.attrs(surface.dot, animations.breathe)),
                  'Reconnecting…',
                ),
          ),
          h.h1.attrs(stylex.attrs(surface.title)).children(auction.title),
        ),
        AuctionPhase.match(phase, {
          Waiting: () => Waiting(h, { props: { auction } }),
          Open: (phase) => Live(h, { props: { auction, phase } }),
          Closed: (phase) => Closed(h, { props: { auction, phase } }),
        }),
      );
  },
});

const styles = stylex.create({
  stage: { display: 'flex', flexDirection: 'column', gap: space.md, flex: '1 1 0', minHeight: 0 },
  stopped: { opacity: 0.5, filter: 'saturate(0.4)' },
  badges: { display: 'flex', flexWrap: 'wrap', gap: space.xs },
  live: { color: colors.positive, backgroundColor: colors.positiveSoft },
});

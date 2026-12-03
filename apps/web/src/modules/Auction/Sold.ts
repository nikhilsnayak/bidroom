import { formatRupees } from '@sellmylot/client-runtime/modules/Auction/Format';
import { isMe, nameOf } from '@sellmylot/client-runtime/modules/Auction/Participants';
import { AcceptedBid, AuctionView } from '@sellmylot/contracts/modules/Auction/Schemas';
import * as stylex from '@stylexjs/stylex';
import { Schema } from 'effect';
import { Html } from 'effect/ui/html';

import { animations } from '#theme/motion.ts';
import { surface } from '#theme/surfaces.ts';
import { colors, space } from '#theme/tokens.stylex.ts';

import { BidList } from './BidList.ts';

export const Sold = Html.component({
  name: 'Sold',
  props: Schema.Struct({ view: AuctionView, bids: Schema.Array(AcceptedBid) }),
  model: Schema.Struct({}),
  message: Schema.Never,
}).make({
  init: () => ({}),
  update: ($) => $.model,
  view: (h) => {
    const { view, bids } = h.props;
    const winner = bids[0];
    return h.div.attrs(stylex.attrs(surface.split)).children(
      h.div
        .attrs(stylex.attrs(surface.pane))
        .children(
          h.section
            .attrs(stylex.attrs(surface.card, styles.hero))
            .children(
              h.p
                .attrs(stylex.attrs(surface.muted))
                .children(winner === undefined ? 'Unsold' : 'Sold for'),
              h.p
                .attrs(stylex.attrs(surface.figure, animations.change))
                .children(winner === undefined ? 'No bids' : formatRupees(winner.amount)),
              winner !== undefined &&
                (isMe(view, winner.bidderId)
                  ? h.p.attrs(stylex.attrs(styles.verdict, styles.won)).children('You won')
                  : h.p
                      .attrs(stylex.attrs(styles.verdict))
                      .children(`Won by ${nameOf(view, winner.bidderId)}`)),
            ),
        ),
      h.div.attrs(stylex.attrs(surface.side)).children(
        BidList(h, {
          props: { view, bids, empty: 'Nobody bid before the clock ran out.' },
        }),
      ),
    );
  },
});

const styles = stylex.create({
  hero: { gap: space.xxs },
  verdict: { fontWeight: 500 },
  won: { color: colors.positive },
});

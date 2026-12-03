import { formatRupees } from '@sellmylot/client-runtime/modules/Auction/Format';
import { isMe, nameOf } from '@sellmylot/client-runtime/modules/Auction/Participants';
import { AuctionDetails, ClosedPhase } from '@sellmylot/contracts/modules/Auction/Schemas';
import * as stylex from '@stylexjs/stylex';
import { Schema } from 'effect';
import { Html } from 'effect/ui/html';

import { animations } from '#theme/motion.ts';
import { surface } from '#theme/surfaces.ts';
import { colors, space } from '#theme/tokens.stylex.ts';

import { BidList } from './BidList.ts';

export const Closed = Html.component({
  name: 'Closed',
  props: Schema.Struct({ auction: AuctionDetails, phase: ClosedPhase }),
  model: Schema.Struct({}),
  message: Schema.Never,
}).make({
  init: () => ({}),
  update: ($) => $.model,
  view: (h) => {
    const { auction, phase } = h.props;
    const winner = phase.bids[0];
    return h.div.attrs(stylex.attrs(surface.split)).children(
      h.div
        .attrs(stylex.attrs(surface.pane))
        .children(
          h.section
            .attrs(stylex.attrs(surface.card, styles.hero))
            .children(
              h.p
                .attrs(stylex.attrs(surface.muted))
                .children(winner === undefined ? 'Auction closed' : 'Sold for'),
              h.p
                .attrs(stylex.attrs(surface.figure, animations.change))
                .children(winner === undefined ? 'No bids' : formatRupees(winner.amount)),
              winner !== undefined &&
                (isMe(auction.role, winner.bidderId)
                  ? h.p.attrs(stylex.attrs(styles.verdict, styles.won)).children('You won')
                  : h.p
                      .attrs(stylex.attrs(styles.verdict))
                      .children(`Won by ${nameOf(auction.bidders, winner.bidderId)}`)),
            ),
        ),
      h.div.attrs(stylex.attrs(surface.side)).children(
        BidList(h, {
          props: { auction, bids: phase.bids, empty: 'Nobody bid before the clock ran out.' },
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

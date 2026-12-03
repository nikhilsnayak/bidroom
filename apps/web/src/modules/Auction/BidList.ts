import { formatRupees } from '@sellmylot/client-runtime/modules/Auction/Format';
import { isMe, nameOf } from '@sellmylot/client-runtime/modules/Auction/Participants';
import { AcceptedBid, AuctionDetails } from '@sellmylot/contracts/modules/Auction/Schemas';
import * as stylex from '@stylexjs/stylex';
import { Schema } from 'effect';
import { Html } from 'effect/ui/html';

import { animations } from '#theme/motion.ts';
import { surface } from '#theme/surfaces.ts';
import { colors, space } from '#theme/tokens.stylex.ts';

import { CardHeader } from './CardHeader.ts';
import { Person } from './Person.ts';

export const BidList = Html.component({
  name: 'BidList',
  props: Schema.Struct({
    auction: AuctionDetails,
    bids: Schema.Array(AcceptedBid),
    empty: Schema.String,
  }),
  model: Schema.Struct({}),
  message: Schema.Never,
}).make({
  init: () => ({}),
  update: ($) => $.model,
  view: (h) => {
    const { auction, bids, empty } = h.props;
    return h.section.attrs(stylex.attrs(surface.card, bids.length > 0 && styles.shrink)).children(
      CardHeader(h, {
        props: { title: 'Bids', count: bids.length, spectators: auction.presence.spectators },
      }),
      bids.length === 0
        ? h.p.attrs(stylex.attrs(surface.muted)).children(empty)
        : h.ol
            .attr('aria-label', 'Bids')
            .attrs(stylex.attrs(surface.list, styles.scroll))
            .children(
              ...bids.map((bid, index) =>
                h.li
                  .key(bid.id)
                  .attrs(stylex.attrs(surface.row, animations.enter))
                  .children(
                    Person(h, {
                      key: bid.id,
                      props: {
                        name: nameOf(auction.bidders, bid.bidderId),
                        me: isMe(auction.role, bid.bidderId),
                      },
                    }),
                    h.span
                      .attrs(stylex.attrs(styles.amount, index === 0 && styles.top))
                      .children(formatRupees(bid.amount)),
                  ),
              ),
            ),
    );
  },
});

const styles = stylex.create({
  shrink: { display: 'flex', flexDirection: 'column', minHeight: 0 },
  scroll: {
    flex: '0 1 auto',
    minHeight: 0,
    overflowY: 'auto',
    overscrollBehavior: 'contain',
    scrollbarGutter: 'stable',
    scrollbarWidth: 'thin',
    paddingInlineEnd: space.sm,
  },
  amount: { color: colors.muted },
  top: { color: colors.ink, fontWeight: 600 },
});

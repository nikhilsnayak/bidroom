import { formatRupees } from '@sellmylot/client-runtime/modules/Auction/Format';
import { isMe, nameOf } from '@sellmylot/client-runtime/modules/Auction/Participants';
import { AuctionDetails, AuctionRole } from '@sellmylot/contracts/modules/Auction/Schemas';
import * as stylex from '@stylexjs/stylex';
import { Duration, Schema } from 'effect';
import { Html } from 'effect/ui/html';

import { animations } from '#theme/motion.ts';
import { surface } from '#theme/surfaces.ts';
import { colors, space, text } from '#theme/tokens.stylex.ts';

import { CardHeader } from './CardHeader.ts';
import { HostControls } from './HostControls.ts';
import { JoinSection } from './JoinSection.ts';
import { Person } from './Person.ts';

export const Waiting = Html.component({
  name: 'Waiting',
  props: Schema.Struct({ auction: AuctionDetails }),
  model: Schema.Struct({}),
  message: Schema.Never,
}).make({
  init: () => ({}),
  update: ($) => $.model,
  view: (h) => {
    const { auction } = h.props;
    return h.div.attrs(stylex.attrs(surface.split)).children(
      h.div.attrs(stylex.attrs(surface.pane)).children(
        h.dl.attrs(stylex.attrs(surface.card, styles.terms)).children(
          ...(
            [
              ['Opening bid', formatRupees(auction.terms.startingPrice)],
              ['Raise', formatRupees(auction.terms.minimumRaise)],
              ['Bidding time', `${Duration.toMinutes(auction.terms.duration)} min`],
            ] as const
          ).map(([label, value]) =>
            h.div
              .key(label)
              .attrs(stylex.attrs(styles.term))
              .children(
                h.dt.attrs(stylex.attrs(surface.muted)).children(label),
                h.dd.attrs(stylex.attrs(styles.value)).children(value),
              ),
          ),
        ),
        AuctionRole.match(auction.role, {
          Host: () => HostControls(h, { props: { auctionId: auction.auctionId } }),
          Guest: () => JoinSection(h, { props: { auctionId: auction.auctionId } }),
          Bidder: ({ bidderId }) =>
            h.p
              .attrs(stylex.attrs(surface.notice))
              .children(
                `You're in as ${nameOf(auction.bidders, bidderId)}. Bidding opens when the host starts.`,
              ),
        }),
      ),
      h.div.attrs(stylex.attrs(surface.side)).children(
        h.section.attrs(stylex.attrs(surface.card)).children(
          CardHeader(h, {
            props: {
              title: 'Bidders',
              count: auction.bidders.length,
              spectators: auction.presence.spectators,
            },
          }),
          auction.bidders.length === 0
            ? h.p
                .attrs(stylex.attrs(surface.muted))
                .children('No one has joined yet. Bidders show up here as they join.')
            : h.ul.attrs(stylex.attrs(surface.list)).children(
                ...auction.bidders.map((bidder) => {
                  const here = auction.presence.bidders.includes(bidder.id);
                  return h.li
                    .key(String(bidder.id))
                    .attrs(stylex.attrs(surface.row, animations.enter))
                    .children(
                      Person(h, {
                        key: String(bidder.id),
                        props: { name: bidder.name, me: isMe(auction.role, bidder.id) },
                      }),
                      h.span
                        .attrs(stylex.attrs(styles.presence, here && styles.here))
                        .children(h.span.attrs(stylex.attrs(surface.dot)), here ? 'Here' : 'Away'),
                    );
                }),
              ),
        ),
      ),
    );
  },
});

const styles = stylex.create({
  terms: {
    gridTemplateColumns: 'repeat(3, 1fr)',
  },
  term: { display: 'grid', gap: space.xxs },
  value: { fontSize: text.lead, fontWeight: 600 },
  presence: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '0.375rem',
    flexShrink: 0,
    fontSize: text.small,
    color: colors.muted,
  },
  here: { color: colors.positive },
});

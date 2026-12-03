import { formatClock, formatRupees } from '@sellmylot/client-runtime/modules/Auction/Format';
import {
  extendedClock,
  LiveLogic,
  timeLeft,
} from '@sellmylot/client-runtime/modules/Auction/LiveLogic';
import {
  isMe,
  nameOf,
  Standing,
  standingOf,
} from '@sellmylot/client-runtime/modules/Auction/Participants';
import { softClose } from '@sellmylot/contracts/modules/Auction/Rules';
import * as stylex from '@stylexjs/stylex';
import { Duration, Option } from 'effect';
import { Html } from 'effect/ui/html';

import { animations } from '#theme/motion.ts';
import { surface } from '#theme/surfaces.ts';
import { colors, space, text } from '#theme/tokens.stylex.ts';

import { BidList } from './BidList.ts';
import { BidPanel } from './BidPanel.ts';
import { JoinSection } from './JoinSection.ts';
import { Pulse } from './Pulse.ts';

export const Live = Html.component(LiveLogic).make({
  view: (h, model) => {
    const { auction, phase } = h.props;
    const { terms, bidders, role } = auction;
    const top = phase.bids[0];
    const left = timeLeft(terms, phase, model.now);
    const expired = Option.exists(left, Duration.isZero);
    const finalSeconds = Option.exists(left, (left) =>
      Duration.isLessThanOrEqualTo(left, softClose),
    );
    const standing = standingOf(role, phase.bids);
    return h.div.attrs(stylex.attrs(surface.split)).children(
      h.div.attrs(stylex.attrs(surface.pane)).children(
        h.section.attrs(stylex.attrs(surface.card, styles.hero)).children(
          h.div.attrs(stylex.attrs(styles.priceRow)).children(
            h.div.attrs(stylex.attrs(styles.price)).children(
              h.p
                .attrs(stylex.attrs(surface.muted))
                .children(top === undefined ? 'Opening bid' : 'Current bid'),
              h.p
                .key(`price-${top?.id ?? 'none'}`)
                .attrs(stylex.attrs(surface.figure, animations.change))
                .children(formatRupees(top?.amount ?? terms.startingPrice)),
            ),
            h.div
              .attrs(stylex.attrs(styles.clockBox))
              .children(
                h.p.attrs(stylex.attrs(surface.muted)).children('Time left'),
                h.p
                  .attrs(stylex.attrs(styles.clock, finalSeconds && styles.urgent))
                  .children(Option.match(left, { onNone: () => '–:––', onSome: formatClock })),
              ),
          ),
          h.p
            .key(`standing-${top?.id ?? 'none'}`)
            .attrs(
              stylex.attrs(
                styles.standing,
                standing._tag === 'Leading' && styles.good,
                standing._tag === 'Outbid' && styles.bad,
                animations.enter,
              ),
            )
            .children(
              Standing.match(standing, {
                NoBids: () => 'No bids yet',
                Leading: () => "You're the highest bidder",
                Outbid: ({ leader }) => `${nameOf(bidders, leader)} outbid you`,
                Trailing: ({ leader }) => `${nameOf(bidders, leader)} is leading`,
              }),
            ),
          Pulse(h, { props: { terms, role, phase, now: model.now } }),
          h.p
            .attrs(stylex.attrs(surface.muted))
            .children(
              finalSeconds
                ? `Final seconds. Any bid resets the clock to ${formatClock(softClose)}.`
                : `Bids go up by ${formatRupees(terms.minimumRaise)}.`,
            ),
          role._tag === 'Host' &&
            h.p
              .attrs(stylex.attrs(surface.notice))
              .children("You're hosting. Bids appear here as they land."),
          role._tag === 'Bidder' &&
            (standing._tag === 'Leading'
              ? h.p
                  .attrs(stylex.attrs(surface.notice))
                  .children("You'll be able to bid again if someone goes above you.")
              : expired
                ? h.p
                    .attrs(stylex.attrs(surface.notice))
                    .children('Time is up. Closing the auction…')
                : BidPanel(h, {
                    props: {
                      auctionId: auction.auctionId,
                      terms,
                      bids: phase.bids,
                      answering:
                        standing._tag === 'Outbid'
                          ? Option.some(nameOf(bidders, standing.leader))
                          : Option.none(),
                    },
                  })),
          h.p
            .attr('aria-live', 'polite')
            .attrs(stylex.attrs(surface.visuallyHidden))
            .children(
              top === undefined
                ? ''
                : `${isMe(role, top.bidderId) ? 'You' : nameOf(bidders, top.bidderId)} bid ${formatRupees(top.amount)}.${extendedClock(terms, phase) ? ' Clock extended.' : ''}`,
            ),
        ),
        role._tag === 'Guest' && JoinSection(h, { props: { auctionId: auction.auctionId } }),
      ),
      h.div.attrs(stylex.attrs(surface.side)).children(
        BidList(h, {
          props: {
            auction,
            bids: phase.bids,
            empty: `No bids yet. The first bid is ${formatRupees(terms.startingPrice)}.`,
          },
        }),
      ),
    );
  },
});

const styles = stylex.create({
  hero: { gap: space.sm },
  priceRow: {
    display: 'flex',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: space.md,
  },
  price: { display: 'grid', minWidth: 0 },
  clockBox: { display: 'grid', justifyItems: 'end' },
  clock: {
    fontSize: text.title,
    fontWeight: 600,
    lineHeight: 1.6,
    transitionProperty: 'color',
    transitionDuration: '200ms',
  },
  urgent: { color: colors.danger },
  standing: { fontWeight: 500 },
  good: { color: colors.positive },
  bad: { color: colors.danger },
});

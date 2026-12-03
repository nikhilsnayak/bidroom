import { formatClock, formatRupees } from '@sellmylot/client-runtime/modules/Auction/Format';
import {
  extendedClock,
  LiveLogic,
  timeLeft,
} from '@sellmylot/client-runtime/modules/Auction/LiveLogic';
import { isMe, nameOf, standingOf } from '@sellmylot/client-runtime/modules/Auction/Participants';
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
    const { view, phase } = h.props;
    const top = phase.bids[0];
    const left = timeLeft(view.terms, phase, model.now);
    const expired = Option.exists(left, Duration.isZero);
    const finalSeconds = Option.exists(left, (left) =>
      Duration.isLessThanOrEqualTo(left, softClose),
    );
    const standing = standingOf(view, phase.bids);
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
                .children(formatRupees(top?.amount ?? view.terms.startingPrice)),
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
              standing._tag === 'NoBids'
                ? 'No bids yet'
                : standing._tag === 'Leading'
                  ? "You're the highest bidder"
                  : standing._tag === 'Outbid'
                    ? `${nameOf(view, standing.leader)} outbid you`
                    : `${nameOf(view, standing.leader)} is leading`,
            ),
          Pulse(h, { props: { view, phase, now: model.now } }),
          h.p
            .attrs(stylex.attrs(surface.muted))
            .children(
              finalSeconds
                ? `Final seconds. Any bid resets the clock to ${formatClock(softClose)}.`
                : `Bids go up by ${formatRupees(view.terms.minimumRaise)}.`,
            ),
          view.role._tag === 'Host' &&
            h.p
              .attrs(stylex.attrs(surface.notice))
              .children("You're hosting. Bids appear here as they land."),
          view.role._tag === 'Bidder' &&
            BidPanel(h, { props: { view, bids: phase.bids, expired } }),
          h.p
            .attr('aria-live', 'polite')
            .attrs(stylex.attrs(surface.visuallyHidden))
            .children(
              top === undefined
                ? ''
                : `${isMe(view, top.bidderId) ? 'You' : nameOf(view, top.bidderId)} bid ${formatRupees(top.amount)}.${extendedClock(view.terms, phase) ? ' Clock extended.' : ''}`,
            ),
        ),
        view.role._tag === 'Guest' && JoinSection(h, { props: { auctionId: view.auctionId } }),
      ),
      h.div.attrs(stylex.attrs(surface.side)).children(
        BidList(h, {
          props: {
            view,
            bids: phase.bids,
            empty: `No bids yet. The first bid is ${formatRupees(view.terms.startingPrice)}.`,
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

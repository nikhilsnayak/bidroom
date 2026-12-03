import { ClosedLogic } from '@sellmylot/client-runtime/modules/Auction/ClosedLogic';
import { formatRupees } from '@sellmylot/client-runtime/modules/Auction/Format';
import {
  nameOf,
  Outcome,
  outcomeOf,
  Verdict,
} from '@sellmylot/client-runtime/modules/Auction/Participants';
import * as stylex from '@stylexjs/stylex';
import { Html } from 'effect/ui/html';

import { button } from '#theme/controls.ts';
import { animations } from '#theme/motion.ts';
import { surface } from '#theme/surfaces.ts';
import { colors, space, text } from '#theme/tokens.stylex.ts';

import { AppRoute } from '../../Routes.ts';
import { BidList } from './BidList.ts';
import { Confetti } from './Confetti.ts';

export const Closed = Html.component(ClosedLogic).make({
  view: (h, { justClosed }) => {
    const { auction, phase } = h.props;
    const { bidders, role, terms } = auction;
    const outcome = outcomeOf(role, phase.bids);
    return h.div.attrs(stylex.attrs(surface.split)).children(
      h.div.attrs(stylex.attrs(surface.pane)).children(
        Outcome.match(outcome, {
          NoBids: () =>
            h.section
              .attr('aria-live', 'polite')
              .attrs(stylex.attrs(surface.card, styles.hero))
              .children(
                h.p.attrs(stylex.attrs(surface.muted)).children('Auction closed'),
                h.p.attrs(stylex.attrs(surface.figure, animations.change)).children('No bids'),
                role._tag === 'Host' &&
                  h.a
                    .attr('href', AppRoute.Home.href())
                    .attrs(stylex.attrs(button.base, button.secondary, styles.again))
                    .children('Create another auction'),
              ),
          Sold: ({ winner, amount, verdict }) => {
            const winnerName = nameOf(bidders, winner);
            const detail = Verdict.match(verdict, {
              Won: () => 'You and the host settle payment and handover directly.',
              Host: () => {
                const above = amount - terms.startingPrice;
                const count = phase.bids.length;
                return `${above > 0 ? `${formatRupees(above)} above` : 'At'} your starting price, from ${count} ${count === 1 ? 'bid' : 'bids'}. You and ${winnerName} settle payment and handover directly.`;
              },
              Lost: ({ best }) =>
                `Your best bid was ${formatRupees(best)}, ${formatRupees(amount - best)} short.`,
              Watched: () => undefined,
            });
            return h.section
              .attr('aria-live', 'polite')
              .attrs(stylex.attrs(surface.card, styles.hero))
              .children(
                h.p.attrs(stylex.attrs(surface.muted)).children('Sold for'),
                h.p
                  .attrs(
                    stylex.attrs(surface.figure, justClosed ? animations.lock : animations.change),
                  )
                  .children(formatRupees(amount)),
                h.p
                  .attrs(
                    stylex.attrs(
                      styles.verdict,
                      verdict._tag === 'Won' && styles.won,
                      justClosed && animations.rise,
                      justClosed && styles.second,
                    ),
                  )
                  .children(verdict._tag === 'Won' ? 'You won' : `Won by ${winnerName}`),
                detail !== undefined &&
                  h.p
                    .attrs(
                      stylex.attrs(
                        surface.muted,
                        styles.detail,
                        justClosed && animations.rise,
                        justClosed && styles.third,
                      ),
                    )
                    .children(detail),
              );
          },
        }),
        justClosed &&
          outcome._tag === 'Sold' &&
          (outcome.verdict._tag === 'Won' || outcome.verdict._tag === 'Host') &&
          Confetti(h, { props: { pieces: outcome.verdict._tag === 'Won' ? 140 : 50 } }),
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
  verdict: { fontSize: text.lead, fontWeight: 600 },
  won: { color: colors.positive },
  detail: { marginTop: space.xs },
  second: { animationDelay: '380ms' },
  third: { animationDelay: '640ms' },
  again: { marginTop: space.sm, justifySelf: 'start', textDecoration: 'none' },
});

import { isMe } from '@sellmylot/client-runtime/modules/Auction/Participants';
import { deadlineOf, softClose } from '@sellmylot/contracts/modules/Auction/Rules';
import {
  type AcceptedBid,
  AuctionRole,
  AuctionTerms,
  OpenPhase,
} from '@sellmylot/contracts/modules/Auction/Schemas';
import * as stylex from '@stylexjs/stylex';
import { DateTime, Duration, Option, Schema } from 'effect';
import { Html } from 'effect/ui/html';

import { colors, motion } from '#theme/tokens.stylex.ts';

const WIDTH = 320;
const HEIGHT = 120;
const INSET = 8;

const at = (bid: AcceptedBid) => DateTime.toEpochMillis(bid.at);

export const Pulse = Html.component({
  name: 'Pulse',
  props: Schema.Struct({
    terms: AuctionTerms,
    role: AuctionRole,
    phase: OpenPhase,
    now: Schema.OptionFromNullOr(Schema.DateTimeUtcFromMillis),
  }),
  model: Schema.Struct({}),
  message: Schema.Never,
}).make({
  init: () => ({}),
  update: ($) => $.model,
  view: (h) => {
    const { terms, role, phase, now } = h.props;
    const { startingPrice, minimumRaise } = terms;
    const bids = phase.bids.toReversed();
    const deadline = DateTime.toEpochMillis(deadlineOf(terms, phase));
    const opened = DateTime.toEpochMillis(phase.opened);
    const end = deadline + Duration.toMillis(softClose);
    const x = (time: number) => INSET + ((time - opened) / (end - opened)) * (WIDTH - 2 * INSET);

    const low = startingPrice - minimumRaise;
    const high = (phase.bids[0]?.amount ?? startingPrice) + 2 * minimumRaise;
    const y = (amount: number) =>
      INSET + (1 - (amount - low) / (high - low)) * (HEIGHT - 2 * INSET);

    const latest = Math.max(opened, ...bids.map(at));
    const cursor = Option.match(now, {
      onNone: () => latest,
      onSome: (now) => Math.min(Math.max(DateTime.toEpochMillis(now), latest), deadline),
    });
    const trace = bids.reduce(
      (path, bid) => `${path} H${x(at(bid)).toFixed(1)} V${y(bid.amount).toFixed(1)}`,
      `M${x(opened).toFixed(1)} ${y(startingPrice).toFixed(1)}`,
    );
    const wall = x(deadline);
    const band = wall - x(deadline - Duration.toMillis(softClose));
    const leader = phase.bids[0];

    return h.div.attrs(stylex.attrs(pulse.frame)).children(
      h.svg
        .attrs({
          viewBox: `0 0 ${WIDTH} ${HEIGHT}`,
          'aria-hidden': 'true',
        })
        .attrs(stylex.attrs(styles.svg))
        .children(
          h.line
            .attrs({
              x1: String(INSET),
              x2: String(WIDTH - INSET),
              y1: y(startingPrice).toFixed(1),
              y2: y(startingPrice).toFixed(1),
            })
            .attrs(stylex.attrs(styles.floor)),
          h.g.attrs(stylex.attrs(styles.slide, styles.at(wall))).children(
            h.rect
              .attrs({
                x: (-band).toFixed(1),
                y: '0',
                width: band.toFixed(1),
                height: String(HEIGHT),
              })
              .attrs(stylex.attrs(styles.band)),
            h.line
              .attrs({ x1: '0', x2: '0', y1: '0', y2: String(HEIGHT) })
              .attrs(stylex.attrs(styles.wall)),
          ),
          h.path.attr('d', `${trace} H${x(cursor).toFixed(1)}`).attrs(stylex.attrs(styles.trace)),
          ...bids.map((bid) => {
            const cx = x(at(bid));
            const cy = y(bid.amount);
            const mine = isMe(role, bid.bidderId);
            return bid === leader
              ? h.rect
                  .key(bid.id)
                  .attrs({
                    x: (cx - 4).toFixed(1),
                    y: (cy - 4).toFixed(1),
                    width: '8',
                    height: '8',
                    transform: `rotate(45 ${cx.toFixed(1)} ${cy.toFixed(1)})`,
                  })
                  .attrs(stylex.attrs(styles.leader, mine && styles.mineLeader))
              : h.circle
                  .key(bid.id)
                  .attrs({ cx: cx.toFixed(1), cy: cy.toFixed(1), r: '3' })
                  .attrs(stylex.attrs(styles.dot, mine && styles.mine));
          }),
          h.line
            .attrs({ x1: '0', x2: '0', y1: '0', y2: String(HEIGHT) })
            .attrs(stylex.attrs(styles.cursor, styles.tick, styles.at(x(cursor)))),
        ),
    );
  },
});

export const pulse = stylex.create({
  frame: { width: '100%', aspectRatio: `${WIDTH} / ${HEIGHT}` },
});

const styles = stylex.create({
  svg: { display: 'block', width: '100%', height: '100%', overflow: 'visible' },
  floor: { stroke: colors.border, strokeWidth: 1, strokeDasharray: '2 3' },
  band: { fill: colors.subtle },
  wall: { stroke: colors.muted, strokeWidth: 1.5 },
  trace: {
    fill: 'none',
    stroke: colors.ink,
    strokeWidth: 1.5,
    strokeLinejoin: 'round',
    vectorEffect: 'non-scaling-stroke',
  },
  dot: { fill: colors.surface, stroke: colors.muted, strokeWidth: 1.5 },
  mine: { fill: colors.ink, stroke: colors.ink },
  leader: { fill: colors.ink },
  mineLeader: { fill: colors.accent },
  cursor: { stroke: colors.accent, strokeWidth: 1, strokeDasharray: '3 3' },
  at: (offset: number) => ({ transform: `translateX(${offset.toFixed(1)}px)` }),
  slide: {
    transitionProperty: 'transform',
    transitionDuration: '300ms',
    transitionTimingFunction: motion.out,
  },
  tick: {
    transitionProperty: 'transform',
    transitionDuration: '200ms',
    transitionTimingFunction: 'linear',
  },
});

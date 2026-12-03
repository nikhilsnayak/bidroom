import { formatRupees } from '@sellmylot/client-runtime/modules/Auction/Format';
import { nameOf } from '@sellmylot/client-runtime/modules/Auction/Participants';
import { AuctionView } from '@sellmylot/contracts/modules/Auction/Schemas';
import * as stylex from '@stylexjs/stylex';
import { Duration, Schema } from 'effect';
import { Html } from 'effect/ui/html';

import { animations } from '#theme/motion.ts';
import { surface } from '#theme/surfaces.ts';
import { colors, space, text } from '#theme/tokens.stylex.ts';

import { HostControls } from './HostControls.ts';
import { JoinSection } from './JoinSection.ts';
import { Person } from './Person.ts';

export const Waiting = Html.component({
  name: 'Waiting',
  props: Schema.Struct({ view: AuctionView }),
  model: Schema.Struct({}),
  message: Schema.Never,
}).make({
  init: () => ({}),
  update: ($) => $.model,
  view: (h) => {
    const { view } = h.props;
    const { role } = view;
    return h.div.attrs(stylex.attrs(surface.split)).children(
      h.div.attrs(stylex.attrs(surface.pane)).children(
        h.dl.attrs(stylex.attrs(surface.card, styles.terms)).children(
          ...(
            [
              ['Opening bid', formatRupees(view.terms.startingPrice)],
              ['Raise', formatRupees(view.terms.minimumRaise)],
              ['Bidding time', `${Duration.toMinutes(view.terms.duration)} min`],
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
        role._tag === 'Host'
          ? HostControls(h, { props: { auctionId: view.auctionId } })
          : role._tag === 'Guest'
            ? JoinSection(h, { props: { auctionId: view.auctionId } })
            : h.p
                .attrs(stylex.attrs(surface.notice))
                .children(
                  `You're in as ${nameOf(view, role.bidderId)}. Bidding opens when the host starts.`,
                ),
      ),
      h.div.attrs(stylex.attrs(surface.side)).children(
        h.section.attrs(stylex.attrs(surface.card)).children(
          h.div
            .attrs(stylex.attrs(surface.cardHeader))
            .children(
              h.h2
                .attrs(stylex.attrs(surface.cardTitle))
                .children(
                  'Bidders',
                  h.span.attrs(stylex.attrs(surface.badge)).children(String(view.bidders.length)),
                ),
              view.presence.spectators > 0 &&
                h.p
                  .attrs(stylex.attrs(surface.muted))
                  .children(`${view.presence.spectators} watching`),
            ),
          view.bidders.length === 0
            ? h.p
                .attrs(stylex.attrs(surface.muted))
                .children('No one has joined yet. Bidders show up here as they join.')
            : h.ul.attrs(stylex.attrs(surface.list)).children(
                ...view.bidders.map((bidder) => {
                  const here = view.presence.bidders.includes(bidder.id);
                  return h.li
                    .key(String(bidder.id))
                    .attrs(stylex.attrs(surface.row, animations.enter))
                    .children(
                      Person(h, { key: String(bidder.id), props: { view, bidderId: bidder.id } }),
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

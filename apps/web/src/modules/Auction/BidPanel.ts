import {
  bidChoices,
  BidPanelLayer,
  BidPanelLogic,
  BidPanelMessage,
  bidStatus,
  placeBidErrorMessage,
} from '@sellmylot/client-runtime/modules/Auction/BidPanelLogic';
import { formatRupees } from '@sellmylot/client-runtime/modules/Auction/Format';
import { nameOf, standingOf } from '@sellmylot/client-runtime/modules/Auction/Participants';
import * as stylex from '@stylexjs/stylex';
import { Component } from 'effect/ui';
import { Html } from 'effect/ui/html';
import { Button } from 'effect/ui/kit';

import { button, field } from '#theme/controls.ts';
import { surface } from '#theme/surfaces.ts';
import { radii, space } from '#theme/tokens.stylex.ts';

export const BidPanel = Html.component(BidPanelLogic)
  .make({
    view: (h, model) => {
      const { view, bids, expired } = h.props;
      const standing = standingOf(view, bids);
      if (standing._tag === 'Leading') {
        return h.p
          .attrs(stylex.attrs(surface.notice))
          .children(`You'll be able to bid again if someone goes above you.`);
      }
      if (expired) {
        return h.p.attrs(stylex.attrs(surface.notice)).children('Time is up. Closing the auction…');
      }
      const [next, ...jumps] = bidChoices(view.terms, bids);
      const answering = standing._tag === 'Outbid' ? nameOf(view, standing.leader) : undefined;
      const status = bidStatus(model.bidding, view.terms, bids);
      const placing = status._tag === 'Busy';
      return h.div.attrs(stylex.attrs(styles.action)).children(
        Button(h, {
          props: { disabled: placing, focusableWhenDisabled: true },
          onPress: BidPanelMessage.RequestedBid({ amount: next }),
        })
          .attrs(
            stylex.attrs(button.base, button.primary, button.large, placing && button.disabled),
          )
          .children(
            placing
              ? 'Placing bid…'
              : answering === undefined
                ? `Bid ${formatRupees(next)}`
                : `Answer ${answering} · ${formatRupees(next)}`,
          ),
        h.div
          .attr('role', 'group')
          .attr('aria-label', 'Bid higher')
          .attrs(stylex.attrs(styles.jumps))
          .children(
            h.span.attrs(stylex.attrs(surface.muted)).children('or jump to'),
            ...jumps.map((amount, index) =>
              Button(h, {
                props: { disabled: placing, focusableWhenDisabled: true },
                onPress: BidPanelMessage.RequestedBid({ amount }),
              })
                .key(`jump-${index}`)
                .attrs(
                  stylex.attrs(
                    button.base,
                    button.secondary,
                    styles.jump,
                    placing && button.disabled,
                  ),
                )
                .children(formatRupees(amount)),
            ),
          ),
        status._tag === 'Failed' &&
          h.p
            .attr('role', 'alert')
            .attrs(stylex.attrs(field.error))
            .children(placeBidErrorMessage(status.error)),
      );
    },
  })
  .pipe(Component.provide(BidPanelLayer));

const styles = stylex.create({
  action: { display: 'grid', gap: space.sm, paddingTop: space.xs },
  jumps: {
    display: 'grid',
    gridTemplateColumns: 'auto 1fr 1fr',
    alignItems: 'center',
    gap: space.xs,
  },
  jump: { borderRadius: radii.control },
});

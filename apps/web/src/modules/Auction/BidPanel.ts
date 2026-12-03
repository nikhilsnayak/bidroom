import {
  bidChoices,
  BidPanelLayer,
  BidPanelLogic,
  BidPanelMessage,
  bidStatus,
  placeBidErrorMessage,
} from '@sellmylot/client-runtime/modules/Auction/BidPanelLogic';
import { formatRupees } from '@sellmylot/client-runtime/modules/Auction/Format';
import * as stylex from '@stylexjs/stylex';
import { Option } from 'effect';
import { Component } from 'effect/ui';
import { Html } from 'effect/ui/html';
import { Button } from 'effect/ui/kit';

import { button, field } from '#theme/controls.ts';
import { surface } from '#theme/surfaces.ts';
import { space } from '#theme/tokens.stylex.ts';

export const BidPanel = Html.component(BidPanelLogic)
  .make({
    view: (h, model) => {
      const { terms, bids, answering } = h.props;
      const [next, ...jumps] = bidChoices(terms, bids);
      const status = bidStatus(model.bidding, terms, bids);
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
              : Option.match(answering, {
                  onNone: () => `Bid ${formatRupees(next)}`,
                  onSome: (leader) => `Answer ${leader} · ${formatRupees(next)}`,
                }),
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
                .attrs(stylex.attrs(button.base, button.secondary, placing && button.disabled))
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
});

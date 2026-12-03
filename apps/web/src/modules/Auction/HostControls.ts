import {
  HostControlsLayer,
  HostControlsLogic,
  HostControlsMessage,
  isStartLocked,
  startAuctionErrorMessage,
} from '@sellmylot/client-runtime/modules/Auction/HostControlsLogic';
import * as stylex from '@stylexjs/stylex';
import { Component } from 'effect/ui';
import { Html } from 'effect/ui/html';
import { Button } from 'effect/ui/kit';

import { button, field } from '#theme/controls.ts';
import { surface } from '#theme/surfaces.ts';
import { space } from '#theme/tokens.stylex.ts';

import { ShareAuctionLayer } from './ShareAuction.ts';

export const HostControls = Html.component(HostControlsLogic)
  .make({
    view: (h, model) => {
      const starting = isStartLocked(model.starting);
      return h.section.attrs(stylex.attrs(surface.card)).children(
        h.div
          .attrs(stylex.attrs(styles.intro))
          .children(
            h.h2.attrs(stylex.attrs(surface.cardTitle)).children('Invite bidders'),
            h.p
              .attrs(stylex.attrs(surface.muted))
              .children("Share the link, then start when everyone's in."),
          ),
        h.div.attrs(stylex.attrs(styles.actions)).children(
          Button(h, { onPress: HostControlsMessage.RequestedShare() })
            .attrs(stylex.attrs(button.base, button.secondary))
            .children('Copy link'),
          Button(h, {
            props: { disabled: starting, focusableWhenDisabled: true },
            onPress: HostControlsMessage.RequestedStart(),
          })
            .attrs(stylex.attrs(button.base, button.primary, starting && button.disabled))
            .children(starting ? 'Starting…' : 'Start auction'),
        ),
        model.starting._tag === 'Failed' &&
          h.p
            .attr('role', 'alert')
            .attrs(stylex.attrs(field.error))
            .children(startAuctionErrorMessage(model.starting.error)),
      );
    },
  })
  .pipe(Component.provide([HostControlsLayer, ShareAuctionLayer]));

const styles = stylex.create({
  intro: { display: 'grid', gap: space.xs },
  actions: { display: 'flex', flexWrap: 'wrap', gap: space.sm },
});

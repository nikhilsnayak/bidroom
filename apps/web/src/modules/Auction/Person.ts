import { isMe, nameOf } from '@sellmylot/client-runtime/modules/Auction/Participants';
import { AuctionView, BidderId } from '@sellmylot/contracts/modules/Auction/Schemas';
import * as stylex from '@stylexjs/stylex';
import { Schema } from 'effect';
import { Html } from 'effect/ui/html';

import { surface } from '#theme/surfaces.ts';
import { colors, radii, space, text } from '#theme/tokens.stylex.ts';

export const Person = Html.component({
  name: 'Person',
  props: Schema.Struct({ view: AuctionView, bidderId: BidderId }),
  model: Schema.Struct({}),
  message: Schema.Never,
}).make({
  init: () => ({}),
  update: ($) => $.model,
  view: (h) => {
    const { view, bidderId } = h.props;
    const name = nameOf(view, bidderId);
    const me = isMe(view, bidderId);
    return h.span.attrs(stylex.attrs(styles.person)).children(
      h.span
        .attr('aria-hidden', 'true')
        .attrs(stylex.attrs(styles.avatar, me && styles.myAvatar))
        .children(name.slice(0, 1).toUpperCase()),
      h.span.attrs(stylex.attrs(styles.name)).children(name),
      me && h.span.attrs(stylex.attrs(surface.badge)).children('You'),
    );
  },
});

const styles = stylex.create({
  person: {
    display: 'flex',
    alignItems: 'center',
    gap: space.sm,
    minWidth: 0,
  },
  avatar: {
    flexShrink: 0,
    display: 'grid',
    placeItems: 'center',
    width: '2rem',
    height: '2rem',
    color: colors.ink,
    backgroundColor: colors.subtle,
    borderRadius: radii.pill,
    fontSize: text.small,
    fontWeight: 600,
  },
  myAvatar: { color: colors.accentInk, backgroundColor: colors.accent },
  name: {
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
    fontWeight: 500,
  },
});

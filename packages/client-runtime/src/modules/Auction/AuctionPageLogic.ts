import { AuctionId } from '@sellmylot/contracts/modules/Auction/Schemas';
import { Option, Schema } from 'effect';
import { AsyncResult } from 'effect/reactivity';
import { Component, Head } from 'effect/ui';

import { WatchAuction } from './Queries.ts';

export const AuctionPageLayer = WatchAuction.layer;

export const AuctionPageLogic = Component.define({
  name: 'AuctionPage',
  props: Schema.Struct({ auctionId: AuctionId }),
  model: Schema.Struct({}),
  message: Schema.Never,
  queries: {
    auction: { query: WatchAuction, args: ({ props }) => ({ auctionId: props.auctionId }) },
  },
}).logic({
  init: () => ({}),
  update: ($) => $.model,
  head: ({ queries }) => [
    Head.title(
      Option.match(AsyncResult.value(queries.auction), {
        onNone: () => 'Auction',
        onSome: (view) => view.title,
      }),
    ),
  ],
});

import { AuctionId } from '@sellmylot/contracts/modules/Auction/Schemas';
import { Option, Schema } from 'effect';
import { AsyncResult } from 'effect/reactivity';
import { Command, Component, Head, UiSchema } from 'effect/ui';

import { WatchAuction } from './Queries.ts';

export const AuctionPageLayer = WatchAuction.layer;

export const AuctionPageMessage = UiSchema.TaggedEnum({
  RequestedReload: {},
});
export type AuctionPageMessage = typeof AuctionPageMessage.Type;

export class ReloadPage extends Command.Service<ReloadPage>()('Auction/ReloadPage', {
  args: {},
  success: Schema.Void,
}) {}

export const AuctionPageLogic = Component.define({
  name: 'AuctionPage',
  props: Schema.Struct({ auctionId: AuctionId }),
  model: Schema.Struct({}),
  message: AuctionPageMessage,
  queries: {
    auction: { query: WatchAuction, args: ({ props }) => ({ auctionId: props.auctionId }) },
  },
}).logic({
  init: () => ({}),
  update: {
    RequestedReload: ($) => $.run(ReloadPage.make({}).pipe(Command.asNoop)),
  },
  head: ({ queries }) => [
    Head.title(
      Option.match(AsyncResult.value(queries.auction), {
        onNone: () => 'Auction',
        onSome: (watched) => (watched._tag === 'Unreachable' ? 'Auction' : watched.view.title),
      }),
    ),
  ],
});

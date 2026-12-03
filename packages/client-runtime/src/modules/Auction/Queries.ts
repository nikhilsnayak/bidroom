import { AuctionNotFound } from '@sellmylot/contracts/modules/Auction/Errors';
import { AuctionId, AuctionView } from '@sellmylot/contracts/modules/Auction/Schemas';
import { Effect, Schema, Stream } from 'effect';
import { Query } from 'effect/ui';

import { AppRpcClient, RequestError, withStreamPolicy } from '../../AppRpcClient.ts';

export const WatchAuctionFailure = Schema.Union([AuctionNotFound, RequestError]);
export type WatchAuctionFailure = typeof WatchAuctionFailure.Type;

export class WatchAuction extends Query.StreamService<WatchAuction>()('Auction/WatchAuction', {
  args: { auctionId: AuctionId },
  success: AuctionView,
  error: WatchAuctionFailure,
  idleTimeToLive: '10 seconds',
}) {
  static readonly layer = this.toLayer(
    Effect.gen(function* () {
      const client = yield* AppRpcClient;
      return ({ auctionId }) =>
        client['Auction.Watch']({ auctionId }).pipe(Stream.forever, withStreamPolicy);
    }),
  );
}

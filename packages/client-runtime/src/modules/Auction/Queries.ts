import { AuctionNotFound } from '@bidroom/contracts/modules/Auction/Errors';
import { AuctionId, AuctionView } from '@bidroom/contracts/modules/Auction/Schemas';
import { Effect, Schedule, Schema, Stream } from 'effect';
import { Query } from 'effect/ui';

import { AppRpcClient, isTransient, RequestError } from '../../AppRpcClient.ts';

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
        client['Auction.Watch']({ auctionId }).pipe(
          Stream.forever,
          Stream.retry(($) =>
            $(Schedule.spaced('1 second')).pipe(Schedule.while(({ input }) => isTransient(input))),
          ),
        );
    }),
  );
}

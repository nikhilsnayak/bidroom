import { AuctionNotFound } from '@bidroom/contracts/modules/Auction/Errors';
import { AuctionId, AuctionView } from '@bidroom/contracts/modules/Auction/Schemas';
import { Effect, Schema } from 'effect';
import { Query } from 'effect/ui';

import { AppRpcClient, RequestError, withRequestPolicy } from '../../AppRpcClient.ts';

export class GetAuction extends Query.Service<GetAuction>()('Auction/GetAuction', {
  args: { auctionId: AuctionId },
  staleTime: '30 seconds',
  success: AuctionView,
  error: Schema.Union([AuctionNotFound, RequestError]),
}) {
  static readonly layer = this.toLayer(
    Effect.gen(function* () {
      const client = yield* AppRpcClient;
      return ({ auctionId }) => client['Auction.Get']({ auctionId }).pipe(withRequestPolicy);
    }),
  );
}

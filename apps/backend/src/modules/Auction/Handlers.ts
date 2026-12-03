import { AuctionRpcs } from '@sellmylot/contracts/modules/Auction/Rpcs';
import { CurrentSession } from '@sellmylot/contracts/modules/Session/Middleware';
import { Effect, Stream } from 'effect';

import { deliveryFailures } from '#lib/cluster/DeliveryFailure.ts';

import { Auction } from './Auction.ts';

export const AuctionHandlersLayer = AuctionRpcs.toLayer(
  Effect.gen(function* () {
    const auction = yield* Auction.client;

    return AuctionRpcs.of({
      'Auction.Watch': ({ auctionId }) =>
        Stream.unwrap(
          Effect.map(CurrentSession, (session) => auction(auctionId).Watch({ session })),
        ).pipe(Stream.catchTag(deliveryFailures, Stream.die)),
      'Auction.Create': Effect.fnUntraced(
        function* ({ auctionId, title, terms }) {
          const host = yield* CurrentSession;
          return yield* auction(auctionId).Create({ title, terms, host });
        },
        Effect.catchTag(deliveryFailures, Effect.die),
      ),
      'Auction.Join': Effect.fnUntraced(
        function* ({ auctionId, name }) {
          const session = yield* CurrentSession;
          return yield* auction(auctionId).Join({ session, name });
        },
        Effect.catchTag(deliveryFailures, Effect.die),
      ),
      'Auction.Start': Effect.fnUntraced(
        function* ({ auctionId }) {
          const session = yield* CurrentSession;
          return yield* auction(auctionId).Start({ session });
        },
        Effect.catchTag(deliveryFailures, Effect.die),
      ),
      'Auction.Bid': Effect.fnUntraced(
        function* ({ auctionId, bidId, amount }) {
          const session = yield* CurrentSession;
          return yield* auction(auctionId).Bid({ session, bidId, amount });
        },
        Effect.catchTag(deliveryFailures, Effect.die),
      ),
    });
  }),
);

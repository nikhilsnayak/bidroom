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
      'Auction.Create': ({ auctionId, title, terms }) =>
        CurrentSession.pipe(
          Effect.flatMap((session) => auction(auctionId).Create({ session, title, terms })),
          Effect.catchTag(deliveryFailures, Effect.die),
        ),
      'Auction.Join': ({ auctionId, name }) =>
        CurrentSession.pipe(
          Effect.flatMap((session) => auction(auctionId).Join({ session, name })),
          Effect.catchTag(deliveryFailures, Effect.die),
        ),
      'Auction.Start': ({ auctionId }) =>
        CurrentSession.pipe(
          Effect.flatMap((session) => auction(auctionId).Start({ session })),
          Effect.catchTag(deliveryFailures, Effect.die),
        ),
      'Auction.Bid': ({ auctionId, bidId, amount }) =>
        CurrentSession.pipe(
          Effect.flatMap((session) => auction(auctionId).Bid({ session, bidId, amount })),
          Effect.catchTag(deliveryFailures, Effect.die),
        ),
    });
  }),
);

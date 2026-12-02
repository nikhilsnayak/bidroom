import { RoomRpcs } from '@bidroom/contracts/modules/Room';
import { CurrentSession } from '@bidroom/contracts/modules/Session';
import { Effect, Stream } from 'effect';

import { deliveryFailures } from '#internal/DeliveryFailure.ts';

import { AuctionRoom } from './AuctionRoom.ts';

export const RoomHandlersLayer = RoomRpcs.toLayer(
  Effect.gen(function* () {
    const room = yield* AuctionRoom.client;

    return RoomRpcs.of({
      'Room.Watch': ({ roomId }) =>
        Stream.unwrap(
          Effect.map(CurrentSession, (session) => room(roomId).Watch({ session })),
        ).pipe(Stream.catchTag(deliveryFailures, Stream.die)),
      'Room.Create': Effect.fnUntraced(
        function* ({ roomId, title, terms }) {
          const host = yield* CurrentSession;
          return yield* room(roomId).Create({ title, terms, host });
        },
        Effect.catchTag(deliveryFailures, Effect.die),
      ),
      'Room.Join': Effect.fnUntraced(
        function* ({ roomId, name }) {
          const session = yield* CurrentSession;
          return yield* room(roomId).Join({ session, name });
        },
        Effect.catchTag(deliveryFailures, Effect.die),
      ),
      'Room.Start': Effect.fnUntraced(
        function* ({ roomId }) {
          const session = yield* CurrentSession;
          return yield* room(roomId).Start({ session });
        },
        Effect.catchTag(deliveryFailures, Effect.die),
      ),
      'Room.Bid': Effect.fnUntraced(
        function* ({ roomId, bidId, amount }) {
          const session = yield* CurrentSession;
          return yield* room(roomId).Bid({ session, bidId, amount });
        },
        Effect.catchTag(deliveryFailures, Effect.die),
      ),
    });
  }),
);

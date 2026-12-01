import { RoomRpcs } from '@bidroom/contracts/modules/Room';
import { CurrentSession } from '@bidroom/contracts/modules/Session';
import { Effect } from 'effect';

import { dieOnDeliveryFailure } from '#internal/DeliveryFailure.ts';

import { AuctionRoom } from './AuctionRoom.ts';

export const RoomHandlersLayer = RoomRpcs.toLayer(
  Effect.gen(function* () {
    const room = yield* AuctionRoom.client;

    return RoomRpcs.of({
      'Room.Create': Effect.fnUntraced(function* ({ roomId, title }) {
        const host = yield* CurrentSession;
        yield* room(roomId).Create({ title, host });
      }, dieOnDeliveryFailure('Room.Create')),
      'Room.Get': ({ roomId }) => room(roomId).Get().pipe(dieOnDeliveryFailure('Room.Get')),
    });
  }),
);

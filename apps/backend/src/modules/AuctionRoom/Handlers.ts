import { RoomId, RoomRpcs } from '@bidroom/contracts/modules/Room';
import { Effect } from 'effect';
import { SecureRandom } from 'effect/crypto';

import { AuctionRoom } from './AuctionRoom.ts';

export const RoomHandlersLayer = RoomRpcs.toLayer(
  Effect.gen(function* () {
    const random = yield* SecureRandom.SecureRandom;
    const room = yield* AuctionRoom.client;

    return RoomRpcs.of({
      'Room.Create': Effect.fnUntraced(function* ({ title }) {
        const uuid = yield* random.uuidV7();
        const roomId = RoomId.make(uuid);
        yield* room(roomId).Create({ title }).pipe(Effect.orDie);
        return roomId;
      }),
      'Room.Get': ({ roomId }) =>
        room(roomId)
          .Get()
          .pipe(
            Effect.catchTags({
              MailboxFull: Effect.die,
              AlreadyProcessingMessage: Effect.die,
              PersistenceError: Effect.die,
              EntityNotAssignedToRunner: Effect.die,
            }),
          ),
    });
  }),
);

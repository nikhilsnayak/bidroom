import { RoomId, RoomIdTaken, RoomNotFound, RoomTitle } from '@bidroom/contracts/modules/Room';
import { Command, Query } from '@effect/ui';
import { Effect, Layer, Schedule, Schema } from 'effect';
import { SecureRandom } from 'effect/crypto';

import {
  AppRpcClient,
  RequestError,
  requestErrorMessage,
  withRequestPolicy,
} from '#internal/AppRpcClient.ts';

export class GetRoom extends Query.Service<GetRoom>()('Room/GetRoom', {
  args: { roomId: RoomId },
  staleTime: '30 seconds',
  success: RoomTitle,
  error: Schema.Union([RoomNotFound, RequestError]),
}) {
  static readonly layer = this.toLayer(
    Effect.gen(function* () {
      const client = yield* AppRpcClient;
      return ({ roomId }) => client['Room.Get']({ roomId }).pipe(withRequestPolicy);
    }),
  );
}

export const CreateRoomError = Schema.Union([RoomIdTaken, RequestError]);
export type CreateRoomError = typeof CreateRoomError.Type;

export const createRoomErrorMessage = (error: CreateRoomError) =>
  error._tag === 'RoomIdTaken'
    ? "Couldn't create the room. Try again."
    : requestErrorMessage(error);

const encodeBase64Url = Schema.encodeSync(Schema.Uint8ArrayFromBase64Url);

const isTransient = (error: CreateRoomError) =>
  error._tag === 'RpcClientError' || error._tag === 'InternalServerError';

export class CreateRoom extends Command.Service<CreateRoom>()('Room/CreateRoom', {
  args: { title: RoomTitle },
  success: RoomId,
  error: CreateRoomError,
}) {
  static readonly layer = this.toLayer(
    Effect.gen(function* () {
      const client = yield* AppRpcClient;
      const random = yield* SecureRandom.SecureRandom;
      return Effect.fnUntraced(function* ({ title }) {
        const bytes = yield* random.randomBytes(16);
        const roomId = RoomId.make(encodeBase64Url(bytes));
        yield* client['Room.Create']({ roomId, title }).pipe(
          withRequestPolicy,
          Effect.retry(($) =>
            $(Schedule.exponential('250 millis')).pipe(
              Schedule.upTo({ times: 3 }),
              Schedule.while(({ input }) => isTransient(input)),
            ),
          ),
        );
        return roomId;
      });
    }),
  );
}

export const RoomLayer = Layer.mergeAll(GetRoom.layer, CreateRoom.layer);

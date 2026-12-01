import {
  BidderName,
  JoinRoomError,
  RoomId,
  RoomIdTaken,
  RoomNotFound,
  RoomTerms,
  RoomTitle,
  RoomView,
} from '@bidroom/contracts/modules/Room';
import { Command, Query } from '@effect/ui';
import { Effect, Layer, Schema } from 'effect';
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
  success: RoomView,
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

export class CreateRoom extends Command.Service<CreateRoom>()('Room/CreateRoom', {
  args: { title: RoomTitle, terms: RoomTerms },
  success: RoomView,
  error: CreateRoomError,
  writes: (view) => [GetRoom.set({ roomId: view.roomId }, view)],
}) {
  static readonly layer = this.toLayer(
    Effect.gen(function* () {
      const client = yield* AppRpcClient;
      const random = yield* SecureRandom.SecureRandom;
      return Effect.fnUntraced(function* ({ title, terms }) {
        const bytes = yield* random.randomBytes(16);
        const roomId = RoomId.make(encodeBase64Url(bytes));
        return yield* client['Room.Create']({ roomId, title, terms }).pipe(withRequestPolicy);
      });
    }),
  );
}

export const JoinRoomFailure = Schema.Union([JoinRoomError, RequestError]);
export type JoinRoomFailure = typeof JoinRoomFailure.Type;

export const joinRoomErrorMessage = (error: JoinRoomFailure) => {
  switch (error._tag) {
    case 'RoomNotFound':
      return 'This room no longer exists.';
    case 'HostCannotJoin':
      return 'You are hosting this room, so you cannot bid in it.';
    case 'BidderNameTaken':
      return 'Someone in this room already has that name.';
    default:
      return requestErrorMessage(error);
  }
};

export class JoinRoom extends Command.Service<JoinRoom>()('Room/JoinRoom', {
  args: { roomId: RoomId, name: BidderName },
  success: RoomView,
  error: JoinRoomFailure,
  writes: (view, { roomId }) => [GetRoom.set({ roomId }, view)],
}) {
  static readonly layer = this.toLayer(
    Effect.gen(function* () {
      const client = yield* AppRpcClient;
      return ({ roomId, name }) => client['Room.Join']({ roomId, name }).pipe(withRequestPolicy);
    }),
  );
}

export const RoomLayer = Layer.mergeAll(GetRoom.layer, CreateRoom.layer, JoinRoom.layer);

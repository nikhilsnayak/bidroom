import { RoomId, RoomNotFound, RoomTitle } from '@bidroom/contracts/modules/Room';
import { Command, Query } from '@effect/ui';
import { Effect, Layer, Schema } from 'effect';

import {
  AppRpcClient,
  catchResponseDefects,
  RequestError,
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

export class CreateRoom extends Command.Service<CreateRoom>()('Room/CreateRoom', {
  args: { title: RoomTitle },
  success: RoomId,
  error: RequestError,
}) {
  static readonly layer = this.toLayer(
    Effect.gen(function* () {
      const client = yield* AppRpcClient;
      return ({ title }) => client['Room.Create']({ title }).pipe(catchResponseDefects);
    }),
  );
}

export const RoomLayer = Layer.mergeAll(GetRoom.layer, CreateRoom.layer);

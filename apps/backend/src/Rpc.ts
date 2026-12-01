import { AppRpcSerialization, AppRpcs, rpcPath } from '@bidroom/contracts/AppRpcs';
import { RoomId } from '@bidroom/contracts/modules/Room';
import { Context, Effect, Layer } from 'effect';
import { SecureRandom } from 'effect/crypto';
import { HttpRouter } from 'effect/http';
import { RpcServer } from 'effect/rpc';

import { AuctionRoom } from '#modules/AuctionRoom/AuctionRoom.ts';

import { RpcDefectBoundaryLayer } from './RpcDefectBoundary.ts';

const HandlersLayer = AppRpcs.toLayer(
  Effect.gen(function* () {
    const random = yield* SecureRandom.SecureRandom;
    const room = yield* AuctionRoom.client;
    return AppRpcs.of({
      'Room.Create': ({ title }) =>
        Effect.gen(function* () {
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

const RpcLayer = RpcServer.layer(AppRpcs).pipe(
  Layer.merge(HttpRouter.cors({ allowedMethods: ['POST'], credentials: false })),
  Layer.provide(HandlersLayer),
  Layer.provide(RpcDefectBoundaryLayer),
  Layer.provide(SecureRandom.layerWebCrypto),
  Layer.provide(RpcServer.layerProtocolHttp({ path: rpcPath })),
  Layer.provide(AppRpcSerialization),
);

const makeHttpApp = HttpRouter.toHttpEffect(RpcLayer);

export class HttpApp extends Context.Service<HttpApp, Effect.Success<typeof makeHttpApp>>()(
  '@bidroom/backend/HttpApp',
) {
  static readonly layer = Layer.effect(this, makeHttpApp);
}

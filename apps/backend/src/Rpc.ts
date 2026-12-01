import { AppRpcSerialization, AppRpcs, rpcPath } from '@bidroom/contracts/AppRpcs';
import { Context, Effect, Layer } from 'effect';
import { SecureRandom } from 'effect/crypto';
import { HttpRouter } from 'effect/http';
import { RpcServer } from 'effect/rpc';

import { RoomHandlersLayer } from '#modules/AuctionRoom/Handlers.ts';
import { SessionHandlersLayer } from '#modules/Session/Handlers.ts';
import { SessionMiddlewareLayer, webOrigins } from '#modules/Session/SessionMiddleware.ts';

import { RpcDefectBoundaryLayer } from './RpcDefectBoundary.ts';

const RpcLayer = RpcServer.layer(AppRpcs).pipe(
  Layer.merge(
    HttpRouter.cors({ allowedOrigins: webOrigins, allowedMethods: ['POST'], credentials: true }),
  ),
  Layer.provide([RoomHandlersLayer, SessionHandlersLayer]),
  Layer.provide([SessionMiddlewareLayer, RpcDefectBoundaryLayer]),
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

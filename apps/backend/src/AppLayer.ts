import { AppRpcSerialization, AppRpcs, rpcPath } from '@sellmylot/contracts/AppRpcs';
import { Context, Effect, Layer } from 'effect';
import { Digest, SecureRandom } from 'effect/crypto';
import { HttpRouter } from 'effect/http';
import { RpcServer } from 'effect/rpc';

import { HealthRoute } from '#lib/http/HealthRoute.ts';
import { WebOrigin } from '#lib/http/WebOrigin.ts';
import { RpcDefectBoundaryMiddlewareLayer } from '#lib/rpc/RpcDefectBoundary.ts';
import { AuctionHandlersLayer } from '#modules/Auction/Handlers.ts';
import { SessionMiddlewareLayer } from '#modules/Session/SessionMiddleware.ts';

const RpcLayer = RpcServer.layer(AppRpcs).pipe(
  Layer.provide(AuctionHandlersLayer),
  Layer.provide([SessionMiddlewareLayer, RpcDefectBoundaryMiddlewareLayer]),
);

const CorsLayer = Layer.unwrap(
  Effect.map(WebOrigin, (webOrigin) =>
    HttpRouter.cors({ allowedOrigins: [webOrigin], allowedMethods: ['POST'], credentials: true }),
  ),
);

export const AppLayer = Layer.mergeAll(RpcLayer, HealthRoute, CorsLayer).pipe(
  Layer.provide([SecureRandom.layerWebCrypto, Digest.layerWebCrypto]),
  Layer.provide(RpcServer.layerProtocolHttp({ path: rpcPath })),
  Layer.provide(AppRpcSerialization),
);

const makeHttpApp = HttpRouter.toHttpEffect(AppLayer);

export class HttpApp extends Context.Service<HttpApp, Effect.Success<typeof makeHttpApp>>()(
  '@sellmylot/backend/HttpApp',
) {
  static readonly layer = Layer.effect(this, makeHttpApp);
}

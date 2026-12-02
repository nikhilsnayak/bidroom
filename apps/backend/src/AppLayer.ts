import { AppRpcSerialization, rpcPath } from '@bidroom/contracts/AppRpcs';
import { Context, Effect, Layer } from 'effect';
import { SecureRandom } from 'effect/crypto';
import { HttpRouter } from 'effect/http';
import { RpcServer } from 'effect/rpc';

import { webOrigins } from '#modules/Session/SessionMiddleware.ts';

import { HealthRoute } from './HealthRoute.ts';
import { RpcLayer } from './Rpc.ts';

const CorsLayer = HttpRouter.cors({
  allowedOrigins: webOrigins,
  allowedMethods: ['POST'],
  credentials: true,
});

export const AppLayer = Layer.mergeAll(RpcLayer, HealthRoute, CorsLayer).pipe(
  Layer.provide(SecureRandom.layerWebCrypto),
  Layer.provide(RpcServer.layerProtocolHttp({ path: rpcPath })),
  Layer.provide(AppRpcSerialization),
);

const makeHttpApp = HttpRouter.toHttpEffect(AppLayer);

export class HttpApp extends Context.Service<HttpApp, Effect.Success<typeof makeHttpApp>>()(
  '@bidroom/backend/HttpApp',
) {
  static readonly layer = Layer.effect(this, makeHttpApp);
}

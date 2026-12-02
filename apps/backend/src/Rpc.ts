import { AppRpcs } from '@bidroom/contracts/AppRpcs';
import { Layer } from 'effect';
import { RpcServer } from 'effect/rpc';

import { RoomHandlersLayer } from '#modules/AuctionRoom/Handlers.ts';
import { SessionMiddlewareLayer } from '#modules/Session/SessionMiddleware.ts';

import { RpcDefectBoundaryMiddlewareLayer } from './RpcDefectBoundary.ts';

export const RpcLayer = RpcServer.layer(AppRpcs).pipe(
  Layer.provide(RoomHandlersLayer),
  Layer.provide([SessionMiddlewareLayer, RpcDefectBoundaryMiddlewareLayer]),
);

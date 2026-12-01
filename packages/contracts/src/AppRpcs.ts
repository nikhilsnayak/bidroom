import { RpcMiddleware, RpcSerialization } from 'effect/rpc';

import { InternalServerError } from '#internal/InternalServerError.ts';
import { RoomRpcs } from '#modules/Room/Room.ts';
import { SessionRpcs } from '#modules/Session/Session.ts';

export class RpcDefectBoundary extends RpcMiddleware.Service<RpcDefectBoundary>()(
  '@bidroom/contracts/RpcDefectBoundary',
  { error: InternalServerError },
) {}

export const AppRpcs = RoomRpcs.merge(SessionRpcs).middleware(RpcDefectBoundary);

export const rpcPath = '/rpc';
export const AppRpcSerialization = RpcSerialization.layerNdjson;

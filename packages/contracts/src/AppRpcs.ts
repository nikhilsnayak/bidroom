import { RpcMiddleware, RpcSerialization } from 'effect/rpc';

import { InternalServerError } from '#internal/InternalServerError.ts';
import { RoomRpcs } from '#modules/Room/Room.ts';

export class RpcDefectBoundary extends RpcMiddleware.Service<RpcDefectBoundary>()(
  '@bidroom/contracts/RpcDefectBoundary',
  { error: InternalServerError },
) {}

export const AppRpcs = RoomRpcs.middleware(RpcDefectBoundary);

export const rpcPath = '/rpc';
export const AppRpcSerialization = RpcSerialization.layerNdjson;

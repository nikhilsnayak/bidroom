import { RpcGroup, RpcMiddleware, RpcSerialization } from 'effect/rpc';

import { InternalServerError } from '#internal/InternalServerError.ts';

export class RpcDefectBoundary extends RpcMiddleware.Service<RpcDefectBoundary>()(
  '@bidroom/contracts/RpcDefectBoundary',
  { error: InternalServerError },
) {}

export const AppRpcs = RpcGroup.make().middleware(RpcDefectBoundary);

export const rpcPath = '/rpc';
export const AppRpcSerialization = RpcSerialization.layerNdjson;

import { RpcSerialization } from 'effect/rpc';

import { RpcDefectBoundaryMiddleware } from '#internal/RpcMiddleware.ts';
import { RoomRpcs } from '#modules/Room/Room.ts';

export const AppRpcs = RoomRpcs.middleware(RpcDefectBoundaryMiddleware);

export const rpcPath = '/rpc';
export const AppRpcSerialization = RpcSerialization.layerNdjson;

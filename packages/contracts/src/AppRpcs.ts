import { RpcSerialization } from 'effect/rpc';

import { RpcDefectBoundaryMiddleware } from '#lib/Middleware.ts';
import { AuctionRpcs } from '#modules/Auction/Rpcs.ts';

export const AppRpcs = AuctionRpcs.middleware(RpcDefectBoundaryMiddleware);

export const rpcPath = '/rpc';
export const AppRpcSerialization = RpcSerialization.layerNdjson;

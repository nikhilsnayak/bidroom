import { RpcMiddleware } from 'effect/rpc';

import { InternalServerError } from './Errors.ts';

export class RpcDefectBoundaryMiddleware extends RpcMiddleware.Service<RpcDefectBoundaryMiddleware>()(
  '@sellmylot/contracts/RpcDefectBoundaryMiddleware',
  { error: InternalServerError },
) {}

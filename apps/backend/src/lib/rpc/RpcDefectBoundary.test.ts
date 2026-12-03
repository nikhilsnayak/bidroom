import { assert, it } from '@effect/vitest';
import { InternalServerError } from '@sellmylot/contracts/lib/Errors';
import { RpcDefectBoundaryMiddleware } from '@sellmylot/contracts/lib/Middleware';
import { Effect, Layer, Logger, Schema } from 'effect';
import { SecureRandom } from 'effect/crypto';
import { Rpc, RpcGroup, RpcTest } from 'effect/rpc';

import { RpcDefectBoundaryMiddlewareLayer } from './RpcDefectBoundary.ts';

const TestRpcs = RpcGroup.make(Rpc.make('Test.Defect', { success: Schema.Void })).middleware(
  RpcDefectBoundaryMiddleware,
);

it.effect('answers a defect with InternalServerError and keeps its details private', () =>
  Effect.gen(function* () {
    const client = yield* RpcTest.makeClient(TestRpcs);
    const failure = yield* client['Test.Defect']().pipe(Effect.flip);
    assert.instanceOf(failure, InternalServerError);
    assert.sameMembers(Object.keys(failure), ['_tag', 'errorId']);
  }).pipe(
    Effect.provide(
      Layer.mergeAll(
        TestRpcs.toLayer({ 'Test.Defect': () => Effect.die(new Error('private database detail')) }),
        RpcDefectBoundaryMiddlewareLayer,
        Logger.layer([]),
      ).pipe(Layer.provide(SecureRandom.layerWebCrypto)),
    ),
  ),
);

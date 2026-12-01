import { assert, it } from '@effect/vitest';
import { Effect, Fiber } from 'effect';
import { TestClock } from 'effect/testing';

import { withRequestPolicy } from '#internal/AppRpcClient.ts';

it.effect('gives up on a request the server never answers after retrying', () =>
  Effect.gen(function* () {
    const request = yield* Effect.forkChild(Effect.flip(withRequestPolicy(Effect.never)));
    yield* TestClock.adjust('1 minute');
    const error = yield* Fiber.join(request);
    assert.strictEqual(error._tag, 'RpcClientError');
  }),
);

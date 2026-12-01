import { assert, it } from '@effect/vitest';
import { Effect, Fiber } from 'effect';
import { TestClock } from 'effect/testing';

import { requestTimeout, withRequestPolicy } from '#internal/AppRpcClient.ts';

it.effect('gives up on a request the server never answers', () =>
  Effect.gen(function* () {
    const request = yield* Effect.forkChild(Effect.flip(withRequestPolicy(Effect.never)));
    yield* TestClock.adjust(requestTimeout);
    const error = yield* Fiber.join(request);
    assert.strictEqual(error._tag, 'RpcClientError');
  }),
);

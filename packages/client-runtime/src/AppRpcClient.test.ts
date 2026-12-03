import { assert, it } from '@effect/vitest';
import { Effect, Fiber, Stream } from 'effect';
import { TestClock } from 'effect/testing';

import { withRequestPolicy, withStreamPolicy } from './AppRpcClient.ts';

it.effect('gives up on a request the server never answers after retrying', () =>
  Effect.gen(function* () {
    const request = yield* Effect.forkChild(Effect.flip(withRequestPolicy(Effect.never)));
    yield* TestClock.adjust('1 minute');
    const error = yield* Fiber.join(request);
    assert.strictEqual(error._tag, 'RpcClientError');
  }),
);

it.effect('ends a stream whose response cannot be read with a client error', () =>
  Effect.gen(function* () {
    const error = yield* Effect.flip(Stream.runDrain(withStreamPolicy(Stream.die('bad frame'))));
    assert.strictEqual(error._tag, 'RpcClientError');
  }),
);

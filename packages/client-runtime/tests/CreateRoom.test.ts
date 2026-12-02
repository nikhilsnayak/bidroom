import { AppRpcs } from '@bidroom/contracts/AppRpcs';
import { InternalServerError } from '@bidroom/contracts/InternalServerError';
import { RoomId, RoomIdTaken, RoomRpcs, RoomView } from '@bidroom/contracts/modules/Room';
import { CurrentSession, SessionId, SessionMiddleware } from '@bidroom/contracts/modules/Session';
import { RpcDefectBoundaryMiddleware } from '@bidroom/contracts/RpcMiddleware';
import { assert, describe, it } from '@effect/vitest';
import { Effect, Fiber, Layer } from 'effect';
import { SecureRandom } from 'effect/crypto';
import { RpcTest } from 'effect/rpc';
import { TestClock } from 'effect/testing';
import { Renderer } from 'effect/ui';
import { TestQuery } from 'effect/ui/testing';

import { AppRpcClient } from '#internal/AppRpcClient.ts';
import { CreateRoom } from '#modules/Room/Room.ts';

import { waitingRoom } from './fixtures.ts';

const sessionId = SessionId.make('s'.repeat(43));
const errorId = '0193a1b2-0000-7000-8000-0000000000ff';

const serverLayer = (create: (roomId: RoomId) => Effect.Effect<RoomView, RoomIdTaken>) =>
  Layer.mergeAll(
    RoomRpcs.toLayer({
      'Room.Create': ({ roomId }) => create(roomId),
      'Room.Get': () => Effect.die('unused'),
      'Room.Join': () => Effect.die('unused'),
    }),
    Layer.succeed(
      SessionMiddleware,
      SessionMiddleware.of((effect) =>
        effect.pipe(Effect.provideService(CurrentSession, sessionId)),
      ),
    ),
    Layer.succeed(
      RpcDefectBoundaryMiddleware,
      RpcDefectBoundaryMiddleware.of((effect) =>
        effect.pipe(Effect.catchDefect(() => Effect.fail(new InternalServerError({ errorId })))),
      ),
    ),
  );

const createRoom = (create: (roomId: RoomId) => Effect.Effect<RoomView, RoomIdTaken>) =>
  Effect.gen(function* () {
    const run = yield* CreateRoom;
    return yield* run({ title: 'Vintage lamp', terms: waitingRoom().terms });
  }).pipe(
    Effect.provide(
      Layer.mergeAll(
        CreateRoom.layer.pipe(
          Layer.provide(Layer.effect(AppRpcClient, RpcTest.makeClient(AppRpcs))),
          Layer.provide([serverLayer(create), SecureRandom.layerWebCrypto]),
        ),
        TestQuery.layer(),
        Layer.succeed(Renderer.Refs, { lookup: () => Effect.succeedNone }),
      ),
    ),
  );

describe('CreateRoom', () => {
  it.effect('retries a server failure with the same room ID', () =>
    Effect.gen(function* () {
      const attempts: Array<RoomId> = [];
      const fiber = yield* Effect.forkChild(
        createRoom((roomId) =>
          Effect.suspend(() => {
            attempts.push(roomId);
            return attempts.length === 1
              ? Effect.die('storage unavailable')
              : Effect.succeed({ ...waitingRoom(), roomId });
          }),
        ),
      );
      yield* TestClock.adjust('1 second');
      const { roomId } = yield* Fiber.join(fiber);

      assert.strictEqual(attempts.length, 2);
      assert.strictEqual(attempts[0], roomId);
      assert.strictEqual(attempts[1], roomId);
    }),
  );

  it.effect('does not retry a taken room ID', () =>
    Effect.gen(function* () {
      let attempts = 0;
      const error = yield* createRoom(() =>
        Effect.suspend(() => {
          attempts += 1;
          return Effect.fail(new RoomIdTaken());
        }),
      ).pipe(Effect.flip);

      assert.instanceOf(error, RoomIdTaken);
      assert.strictEqual(attempts, 1);
    }),
  );
});

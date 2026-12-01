import { RoomNotFound } from '@bidroom/contracts/modules/Room';
import { assert, describe, it } from '@effect/vitest';
import { Cause, Effect, Exit } from 'effect';
import { ClusterError } from 'effect/cluster';

import { dieOnDeliveryFailure } from '#internal/DeliveryFailure.ts';

describe('dieOnDeliveryFailure', () => {
  it.effect('turns a delivery failure into a defect naming the operation', () =>
    Effect.gen(function* () {
      const failure: Effect.Effect<never, ClusterError.PersistenceError> = Effect.fail(
        new ClusterError.PersistenceError({ cause: 'storage unavailable' }),
      );
      const exit = yield* failure.pipe(dieOnDeliveryFailure('Room.Get'), Effect.exit);
      assert.isTrue(Exit.hasDies(exit));
      const defect = Exit.isFailure(exit) ? Cause.squash(exit.cause) : undefined;
      assert.instanceOf(defect, Error);
      assert.strictEqual(defect.message, 'Delivery failure in Room.Get: PersistenceError.');
    }),
  );

  it.effect('keeps other failures typed', () =>
    Effect.gen(function* () {
      const failure: Effect.Effect<never, RoomNotFound | ClusterError.PersistenceError> =
        Effect.fail(new RoomNotFound());
      const error = yield* failure.pipe(dieOnDeliveryFailure('Room.Get'), Effect.flip);
      assert.instanceOf(error, RoomNotFound);
    }),
  );
});

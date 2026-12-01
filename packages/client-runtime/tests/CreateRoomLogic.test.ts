import { InternalServerError } from '@bidroom/contracts/InternalServerError';
import { RoomId } from '@bidroom/contracts/modules/Room';
import { Story } from '@effect/ui/testing';
import { assert, describe, it } from '@effect/vitest';
import { Effect } from 'effect';

import {
  CreateRoom,
  CreateRoomEvents,
  CreateRoomLogic,
  CreateRoomMessage,
} from '#modules/Room/index.ts';

const roomId = RoomId.make('0193a1b2-0000-7000-8000-000000000001');
const errorId = '0193a1b2-0000-7000-8000-0000000000ff';

describe('CreateRoomLogic', () => {
  it.effect('refuses a blank title', () =>
    Effect.gen(function* () {
      const s = yield* Story.make(CreateRoomLogic, {});
      s.send(CreateRoomMessage.UpdatedTitle({ value: '   ' }))
        .send(CreateRoomMessage.SubmittedForm())
        .expectNone();
      assert.strictEqual(s.model.submission._tag, 'Idle');
    }),
  );

  it.effect('creates a room with the trimmed title and announces it', () =>
    Effect.gen(function* () {
      const s = yield* Story.make(CreateRoomLogic, {});
      s.send(CreateRoomMessage.UpdatedTitle({ value: '  Vintage lamp ' }))
        .send(CreateRoomMessage.SubmittedForm())
        .expectExact(CreateRoom);
      assert.deepStrictEqual(s.pending[0]?.command.args, { title: 'Vintage lamp' });
      s.resolve(CreateRoom, roomId).emitted(CreateRoomEvents.CreatedRoom({ roomId }));
    }),
  );

  it.effect('keeps the title when the server fails', () =>
    Effect.gen(function* () {
      const s = yield* Story.make(CreateRoomLogic, {});
      s.send(CreateRoomMessage.UpdatedTitle({ value: 'Vintage lamp' }))
        .send(CreateRoomMessage.SubmittedForm())
        .fail(CreateRoom, new InternalServerError({ errorId }));
      assert.strictEqual(s.model.title, 'Vintage lamp');
      assert.strictEqual(s.model.submission._tag, 'Failed');
    }),
  );
});

import { InternalServerError } from '@bidroom/contracts/InternalServerError';
import { Story } from '@effect/ui/testing';
import { assert, describe, it } from '@effect/vitest';
import { Effect } from 'effect';

import {
  CreateRoom,
  CreateRoomEvents,
  CreateRoomLogic,
  CreateRoomMessage,
  RoomForm,
} from '#modules/Room/index.ts';

import { roomId, waitingRoom } from './fixtures.ts';

const errorId = '0193a1b2-0000-7000-8000-0000000000ff';

const filledIn = Effect.map(Story.make(CreateRoomLogic, {}), (s) =>
  s
    .send(CreateRoomMessage.UpdatedField({ field: 'title', value: '  Vintage lamp ' }))
    .send(CreateRoomMessage.UpdatedField({ field: 'startingPrice', value: '500' })),
);

describe('CreateRoomLogic', () => {
  it.effect('refuses a form with missing or invalid fields', () =>
    Effect.gen(function* () {
      const s = yield* Story.make(CreateRoomLogic, {});
      s.send(CreateRoomMessage.UpdatedField({ field: 'title', value: '   ' }))
        .send(CreateRoomMessage.UpdatedField({ field: 'minimumRaise', value: '0.5' }))
        .send(CreateRoomMessage.SubmittedForm())
        .expectNone();

      const fields = RoomForm.validate(s.model.form).fields;
      assert.strictEqual(s.model.submission._tag, 'Idle');
      assert.strictEqual(fields.title._tag, 'Invalid');
      assert.strictEqual(fields.startingPrice._tag, 'Invalid');
      assert.strictEqual(fields.minimumRaise._tag, 'Invalid');
      assert.strictEqual(fields.minutes._tag, 'Valid');
    }),
  );

  it.effect('creates a room from the decoded terms and announces it', () =>
    Effect.gen(function* () {
      const s = yield* filledIn;
      s.send(CreateRoomMessage.SubmittedForm()).expectExact(CreateRoom);

      assert.deepStrictEqual(s.pending[0]?.command.args, {
        title: 'Vintage lamp',
        terms: waitingRoom().terms,
      });
      s.resolve(CreateRoom, waitingRoom()).emitted(CreateRoomEvents.CreatedRoom({ roomId }));
    }),
  );

  it.effect('ignores a second submit while saving', () =>
    Effect.gen(function* () {
      const s = yield* filledIn;
      s.send(CreateRoomMessage.SubmittedForm())
        .expectExact(CreateRoom)
        .keepPending(CreateRoom)
        .send(CreateRoomMessage.SubmittedForm());
      assert.strictEqual(s.pending.length, 1);
      s.resolve(CreateRoom, waitingRoom()).emitted(CreateRoomEvents.CreatedRoom({ roomId }));
    }),
  );

  it.effect('keeps the form when the server fails and lets the user try again', () =>
    Effect.gen(function* () {
      const s = yield* filledIn;
      s.send(CreateRoomMessage.SubmittedForm()).fail(
        CreateRoom,
        new InternalServerError({ errorId }),
      );
      assert.strictEqual(s.model.form.values.title, '  Vintage lamp ');
      assert.strictEqual(s.model.submission._tag, 'Failed');
      s.send(CreateRoomMessage.SubmittedForm()).expectExact(CreateRoom);
      s.resolve(CreateRoom, waitingRoom()).emitted(CreateRoomEvents.CreatedRoom({ roomId }));
    }),
  );
});

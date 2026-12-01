import { BidderNameTaken, RoomNotFound, RoomRole } from '@bidroom/contracts/modules/Room';
import { Story } from '@effect/ui/testing';
import { assert, describe, it } from '@effect/vitest';
import { Effect } from 'effect';

import { JoinForm, JoinRoom, RoomPageLogic, RoomPageMessage } from '#modules/Room/index.ts';

import { roomId, waitingRoom } from './fixtures.ts';

const asGuest = Effect.map(Story.make(RoomPageLogic, { roomId }), (s) =>
  s.loaded('room', waitingRoom(RoomRole.cases.Guest.make({}))),
);

describe('RoomPageLogic', () => {
  it.effect('refuses a blank name', () =>
    Effect.gen(function* () {
      const s = yield* asGuest;
      s.send(RoomPageMessage.UpdatedName({ value: '  ' }))
        .send(RoomPageMessage.SubmittedJoin())
        .expectNone();
      assert.strictEqual(JoinForm.validate(s.model.form).fields.name._tag, 'Invalid');
    }),
  );

  it.effect('joins under the trimmed name', () =>
    Effect.gen(function* () {
      const s = yield* asGuest;
      s.send(RoomPageMessage.UpdatedName({ value: ' Asha ' }))
        .send(RoomPageMessage.SubmittedJoin())
        .expectExact(JoinRoom);
      assert.deepStrictEqual(s.pending[0]?.command.args, { roomId, name: 'Asha' });
      s.resolve(JoinRoom, waitingRoom());
      assert.strictEqual(s.model.joining._tag, 'Idle');
    }),
  );

  it.effect('shows a taken name on the name field', () =>
    Effect.gen(function* () {
      const s = yield* asGuest;
      s.send(RoomPageMessage.UpdatedName({ value: 'Asha' }))
        .send(RoomPageMessage.SubmittedJoin())
        .fail(JoinRoom, new BidderNameTaken());

      const { name } = JoinForm.validate(s.model.form).fields;
      assert.strictEqual(s.model.joining._tag, 'Idle');
      assert.deepStrictEqual(name._tag === 'Invalid' ? name.errors : [], [
        'Someone in this room already has that name',
      ]);
    }),
  );

  it.effect('keeps other failures for the page to show', () =>
    Effect.gen(function* () {
      const s = yield* asGuest;
      s.send(RoomPageMessage.UpdatedName({ value: 'Asha' }))
        .send(RoomPageMessage.SubmittedJoin())
        .fail(JoinRoom, new RoomNotFound());
      assert.strictEqual(s.model.joining._tag, 'Failed');
    }),
  );
});

import { assert, describe, it } from '@effect/vitest';
import { AuctionNotFound, BidderNameTaken } from '@sellmylot/contracts/modules/Auction/Errors';
import { Effect } from 'effect';
import { Story } from 'effect/ui/testing';

import { auctionId } from './Fixtures.ts';
import { JoinAuction, JoinForm, JoinSectionLogic, JoinSectionMessage } from './JoinSectionLogic.ts';

const join = Story.make(JoinSectionLogic, { auctionId });

describe('JoinSectionLogic', () => {
  it.effect('refuses a blank name', () =>
    Effect.gen(function* () {
      const s = yield* join;
      s.send(JoinSectionMessage.UpdatedName({ value: '  ' }))
        .send(JoinSectionMessage.RequestedJoin())
        .expectNone();
      assert.strictEqual(JoinForm.validate(s.model.form).fields.name._tag, 'Invalid');
    }),
  );

  it.effect('joins under the trimmed name', () =>
    Effect.gen(function* () {
      const s = yield* join;
      s.send(JoinSectionMessage.UpdatedName({ value: ' Asha ' }))
        .send(JoinSectionMessage.RequestedJoin())
        .expectExact(JoinAuction);
      assert.deepStrictEqual(s.pending[0]?.command.args, { auctionId, name: 'Asha' });
      s.resolve(JoinAuction, JoinSectionMessage.SucceededJoin());
      assert.strictEqual(s.model.joining._tag, 'Joined');
    }),
  );

  it.effect('joins under one spelling of an accented name', () =>
    Effect.gen(function* () {
      const s = yield* join;
      s.send(JoinSectionMessage.UpdatedName({ value: 'Jose\u0301' }))
        .send(JoinSectionMessage.RequestedJoin())
        .expectExact(JoinAuction);
      assert.deepStrictEqual(s.pending[0]?.command.args, { auctionId, name: 'Jos\u00e9' });
      s.resolve(JoinAuction, JoinSectionMessage.SucceededJoin());
    }),
  );

  it.effect('shows a taken name on the name field', () =>
    Effect.gen(function* () {
      const s = yield* join;
      s.send(JoinSectionMessage.UpdatedName({ value: 'Asha' }))
        .send(JoinSectionMessage.RequestedJoin())
        .resolve(JoinAuction, JoinSectionMessage.FailedJoin({ error: new BidderNameTaken() }));

      const { name } = JoinForm.validate(s.model.form).fields;
      assert.strictEqual(s.model.joining._tag, 'Idle');
      assert.deepStrictEqual(name._tag === 'Invalid' ? name.errors : [], [
        'Someone in this auction already has that name',
      ]);
    }),
  );

  it.effect('keeps other failures for the section to show', () =>
    Effect.gen(function* () {
      const s = yield* join;
      s.send(JoinSectionMessage.UpdatedName({ value: 'Asha' }))
        .send(JoinSectionMessage.RequestedJoin())
        .resolve(JoinAuction, JoinSectionMessage.FailedJoin({ error: new AuctionNotFound() }));
      assert.strictEqual(s.model.joining._tag, 'Failed');
    }),
  );
});

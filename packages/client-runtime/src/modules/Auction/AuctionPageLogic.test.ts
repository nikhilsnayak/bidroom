import { AuctionNotFound, BidderNameTaken } from '@bidroom/contracts/modules/Auction/Errors';
import { AuctionRole } from '@bidroom/contracts/modules/Auction/Schemas';
import { assert, describe, it } from '@effect/vitest';
import { Effect } from 'effect';
import { Story } from 'effect/ui/testing';

import { AuctionPageLogic, AuctionPageMessage, JoinAuction, JoinForm } from './AuctionPageLogic.ts';
import { auctionId, waitingAuction } from './Fixtures.ts';

const asGuest = Effect.map(Story.make(AuctionPageLogic, { auctionId }), (s) =>
  s.loaded('auction', waitingAuction(AuctionRole.cases.Guest.make({}))),
);

describe('AuctionPageLogic', () => {
  it.effect('refuses a blank name', () =>
    Effect.gen(function* () {
      const s = yield* asGuest;
      s.send(AuctionPageMessage.UpdatedName({ value: '  ' }))
        .send(AuctionPageMessage.SubmittedJoin())
        .expectNone();
      assert.strictEqual(JoinForm.validate(s.model.form).fields.name._tag, 'Invalid');
    }),
  );

  it.effect('joins under the trimmed name', () =>
    Effect.gen(function* () {
      const s = yield* asGuest;
      s.send(AuctionPageMessage.UpdatedName({ value: ' Asha ' }))
        .send(AuctionPageMessage.SubmittedJoin())
        .expectExact(JoinAuction);
      assert.deepStrictEqual(s.pending[0]?.command.args, { auctionId, name: 'Asha' });
      s.resolve(JoinAuction, waitingAuction());
      assert.strictEqual(s.model.joining._tag, 'Idle');
    }),
  );

  it.effect('shows a taken name on the name field', () =>
    Effect.gen(function* () {
      const s = yield* asGuest;
      s.send(AuctionPageMessage.UpdatedName({ value: 'Asha' }))
        .send(AuctionPageMessage.SubmittedJoin())
        .fail(JoinAuction, new BidderNameTaken());

      const { name } = JoinForm.validate(s.model.form).fields;
      assert.strictEqual(s.model.joining._tag, 'Idle');
      assert.deepStrictEqual(name._tag === 'Invalid' ? name.errors : [], [
        'Someone in this auction already has that name',
      ]);
    }),
  );

  it.effect('keeps other failures for the page to show', () =>
    Effect.gen(function* () {
      const s = yield* asGuest;
      s.send(AuctionPageMessage.UpdatedName({ value: 'Asha' }))
        .send(AuctionPageMessage.SubmittedJoin())
        .fail(JoinAuction, new AuctionNotFound());
      assert.strictEqual(s.model.joining._tag, 'Failed');
    }),
  );
});

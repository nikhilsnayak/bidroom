import { assert, describe, it } from '@effect/vitest';
import { AuctionRole } from '@sellmylot/contracts/modules/Auction/Schemas';
import { DateTime, Duration, Effect, Option } from 'effect';
import { Story } from 'effect/ui/testing';

import { asha, auctionDetails, bid, deadline, openPhase, ravi } from './Fixtures.ts';
import { callOf, extendedClock, LiveLogic, LiveMessage, timeLeft } from './LiveLogic.ts';

const auction = auctionDetails(AuctionRole.cases.Bidder.make({ bidderId: asha }));
const phase = openPhase();

describe('LiveLogic', () => {
  it.effect('counts down to the deadline', () =>
    Effect.gen(function* () {
      const s = yield* Story.make(LiveLogic, { auction, phase });
      assert.deepStrictEqual(s.subscriptions, ['clock']);
      s.subscription(
        'clock',
        LiveMessage.Ticked({ now: DateTime.subtract(deadline, { seconds: 9 }) }),
      );
      assert.deepStrictEqual(
        timeLeft(auction.terms, phase, s.model.now),
        Option.some(Duration.seconds(9)),
      );
      s.subscription('clock', LiveMessage.Ticked({ now: deadline }));
      assert.deepStrictEqual(
        timeLeft(auction.terms, phase, s.model.now),
        Option.some(Duration.zero),
      );
    }),
  );

  it('notices when the top bid moved the deadline', () => {
    const late = { ...bid(ravi, 510), at: DateTime.subtract(deadline, { seconds: 4 }) };
    assert.isTrue(extendedClock(auction.terms, { ...phase, bids: [late] }));
    const onTheBell = { ...bid(ravi, 510), at: DateTime.subtract(deadline, { seconds: 10 }) };
    assert.isFalse(extendedClock(auction.terms, { ...phase, bids: [onTheBell] }));
    assert.isFalse(extendedClock(auction.terms, { ...phase, bids: [bid(ravi, 510)] }));
    assert.isFalse(extendedClock(auction.terms, phase));
  });

  it('calls the last quiet seconds once there is a bid to sell to', () => {
    const bids = [bid(ravi, 510)];
    const left = (seconds: number) => Option.some(Duration.seconds(seconds));
    assert.deepStrictEqual(callOf(left(7), bids), Option.none());
    assert.deepStrictEqual(callOf(left(6), bids), Option.some('Once'));
    assert.deepStrictEqual(callOf(left(3), bids), Option.some('Twice'));
    assert.deepStrictEqual(callOf(left(0), bids), Option.some('Closing'));
    assert.deepStrictEqual(callOf(left(2), []), Option.none());
    assert.deepStrictEqual(callOf(Option.none(), bids), Option.none());
  });
});

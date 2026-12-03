import { assert, describe, it } from '@effect/vitest';
import { AuctionRole } from '@sellmylot/contracts/modules/Auction/Schemas';
import { DateTime, Duration, Effect, Option } from 'effect';
import { Story } from 'effect/ui/testing';

import { asha, bid, deadline, openAuction, openPhase, ravi } from './Fixtures.ts';
import { extendedClock, LiveLogic, LiveMessage, timeLeft } from './LiveLogic.ts';

const view = openAuction(AuctionRole.cases.Bidder.make({ bidderId: asha }));
const phase = openPhase();

describe('LiveLogic', () => {
  it.effect('counts down to the deadline', () =>
    Effect.gen(function* () {
      const s = yield* Story.make(LiveLogic, { view, phase });
      const clock = `clock:${Duration.toMillis(Duration.minutes(5))}`;
      assert.deepStrictEqual(s.subscriptions, [clock]);
      s.subscription(
        clock,
        LiveMessage.Ticked({ now: DateTime.subtract(deadline, { seconds: 9 }) }),
      );
      assert.deepStrictEqual(
        timeLeft(view.terms, phase, s.model.now),
        Option.some(Duration.seconds(9)),
      );
      s.subscription(clock, LiveMessage.Ticked({ now: deadline }));
      assert.deepStrictEqual(timeLeft(view.terms, phase, s.model.now), Option.some(Duration.zero));
    }),
  );

  it('notices when the top bid moved the deadline', () => {
    const late = { ...bid(ravi, 510), at: DateTime.subtract(deadline, { seconds: 4 }) };
    assert.isTrue(extendedClock(view.terms, { ...phase, bids: [late] }));
    const onTheBell = { ...bid(ravi, 510), at: DateTime.subtract(deadline, { seconds: 10 }) };
    assert.isFalse(extendedClock(view.terms, { ...phase, bids: [onTheBell] }));
    assert.isFalse(extendedClock(view.terms, { ...phase, bids: [bid(ravi, 510)] }));
    assert.isFalse(extendedClock(view.terms, phase));
  });
});

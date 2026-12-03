import { AuctionRole } from '@bidroom/contracts/modules/Auction/Schemas';
import { assert, describe, it } from '@effect/vitest';
import { DateTime, Duration, Effect, Option } from 'effect';
import { Story } from 'effect/ui/testing';

import { asha, deadline, openAuction } from './Fixtures.ts';
import { LiveLogic, LiveMessage, timeLeft } from './LiveLogic.ts';

const view = openAuction(AuctionRole.cases.Bidder.make({ bidderId: asha }));
const phase = { _tag: 'Open', deadline, bids: [] } as const;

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
      assert.deepStrictEqual(timeLeft(phase, s.model.now), Option.some(Duration.seconds(9)));
      s.subscription(clock, LiveMessage.Ticked({ now: deadline }));
      assert.deepStrictEqual(timeLeft(phase, s.model.now), Option.some(Duration.zero));
    }),
  );
});

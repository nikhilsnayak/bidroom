import { describe, it } from '@effect/vitest';
import {
  asha,
  auctionDetails,
  bid,
  deadline,
  openPhase,
  ravi,
} from '@sellmylot/client-runtime/modules/Auction/Fixtures';
import { LiveMessage } from '@sellmylot/client-runtime/modules/Auction/LiveLogic';
import { type AcceptedBid, AuctionRole } from '@sellmylot/contracts/modules/Auction/Schemas';
import { DateTime, Effect } from 'effect';
import { HtmlScene } from 'effect/ui/html/testing';
import { Locator } from 'effect/ui/testing';

import { Live } from './Live.ts';

const live = (role: AuctionRole, bids: ReadonlyArray<AcceptedBid>) =>
  HtmlScene.make(Live, { auction: auctionDetails(role), phase: openPhase(bids) });

const asAsha = AuctionRole.cases.Bidder.make({ bidderId: asha });

describe('Live', () => {
  it.effect('shows the current bid and who leads', () =>
    Effect.gen(function* () {
      const s = yield* live(asAsha, [bid(ravi, 500)]);
      s.expect(Locator.text('Current bid'))
        .toExist()
        .expect(Locator.text('Ravi is leading'))
        .toExist();
    }),
  );

  it.effect('says when someone outbids you', () =>
    Effect.gen(function* () {
      const s = yield* live(asAsha, [bid(ravi, 510), bid(asha, 500)]);
      s.expect(Locator.text('Ravi outbid you')).toExist();
    }),
  );

  it.effect('tells the host bids will appear', () =>
    Effect.gen(function* () {
      const s = yield* live(AuctionRole.cases.Host.make({}), []);
      s.expect(Locator.text("You're hosting. Bids appear here as they land.")).toExist();
    }),
  );

  it.effect('warns in the final seconds that a bid resets the clock', () =>
    Effect.gen(function* () {
      const s = yield* live(asAsha, [bid(ravi, 500)]);
      s.subscription(
        'clock',
        LiveMessage.Ticked({ now: DateTime.subtract(deadline, { seconds: 8 }) }),
      )
        .expect(Locator.text('0:08'))
        .toExist()
        .expect(Locator.text('Final seconds. Any bid resets the clock to 0:10.'))
        .toExist();
    }),
  );

  it.effect('calls the last quiet seconds before the auction sells', () =>
    Effect.gen(function* () {
      const s = yield* live(asAsha, [bid(ravi, 500)]);
      s.subscription(
        'clock',
        LiveMessage.Ticked({ now: DateTime.subtract(deadline, { seconds: 5 }) }),
      )
        .expect(Locator.text('Going once…'))
        .toExist()
        .subscription(
          'clock',
          LiveMessage.Ticked({ now: DateTime.subtract(deadline, { seconds: 2 }) }),
        )
        .expect(Locator.text('Going twice…'))
        .toExist()
        .expect(Locator.text('Time left'))
        .toBeAbsent();
    }),
  );

  it.effect('shows the clock going back when a late bid extends it', () =>
    Effect.gen(function* () {
      const late = { ...bid(ravi, 500), at: DateTime.subtract(deadline, { seconds: 4 }) };
      const s = yield* live(asAsha, [late]);
      s.subscription(
        'clock',
        LiveMessage.Ticked({ now: DateTime.subtract(deadline, { seconds: 3 }) }),
      )
        .expect(Locator.text('Reset to 0:10'))
        .toExist()
        .expect(Locator.text('0:09'))
        .toExist();
    }),
  );

  it.effect('lets the leader wait instead of bidding against themselves', () =>
    Effect.gen(function* () {
      const s = yield* live(asAsha, [bid(asha, 500)]);
      s.expect(Locator.text("You'll be able to bid again if someone goes above you.")).toExist();
    }),
  );

  it.effect('stops bidding once time is up', () =>
    Effect.gen(function* () {
      const s = yield* live(asAsha, [bid(ravi, 500)]);
      s.subscription('clock', LiveMessage.Ticked({ now: deadline }))
        .expect(Locator.text('Time is up. Closing the auction…'))
        .toExist();
    }),
  );
});

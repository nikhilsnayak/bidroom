import { describe, it } from '@effect/vitest';
import { asha, auctionDetails } from '@sellmylot/client-runtime/modules/Auction/Fixtures';
import { AuctionRole } from '@sellmylot/contracts/modules/Auction/Schemas';
import { Effect } from 'effect';
import { HtmlLocator, HtmlScene } from 'effect/ui/html/testing';
import { Locator } from 'effect/ui/testing';

import { Waiting } from './Waiting.ts';

describe('Waiting', () => {
  it.effect('shows the terms in rupees and who is in the auction', () =>
    Effect.gen(function* () {
      const s = yield* HtmlScene.make(Waiting, { auction: auctionDetails() });
      s.expect(Locator.text('₹500'))
        .toExist()
        .expect(Locator.text('5 min'))
        .toExist()
        .expect(HtmlLocator.role('listitem'))
        .toHaveCount(2)
        .expect(Locator.text('Here'))
        .toHaveCount(1);
    }),
  );

  it.effect('tells a bidder they are in', () =>
    Effect.gen(function* () {
      const s = yield* HtmlScene.make(Waiting, {
        auction: auctionDetails(AuctionRole.cases.Bidder.make({ bidderId: asha })),
      });
      s.expect(Locator.text("You're in as Asha. Bidding opens when the host starts.")).toExist();
    }),
  );
});

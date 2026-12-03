import { describe, it } from '@effect/vitest';
import {
  asha,
  bid,
  auctionDetails,
  closedPhase,
  ravi,
} from '@sellmylot/client-runtime/modules/Auction/Fixtures';
import { AuctionRole } from '@sellmylot/contracts/modules/Auction/Schemas';
import { Effect } from 'effect';
import { HtmlScene } from 'effect/ui/html/testing';
import { Locator } from 'effect/ui/testing';

import { Closed } from './Closed.ts';

const bids = [bid(asha, 510), bid(ravi, 500)];

describe('Closed', () => {
  it.effect('announces the winner', () =>
    Effect.gen(function* () {
      const s = yield* HtmlScene.make(Closed, {
        auction: auctionDetails(AuctionRole.cases.Bidder.make({ bidderId: asha })),
        phase: closedPhase(bids),
      });
      s.expect(Locator.text('Sold for')).toExist().expect(Locator.text('You won')).toExist();
    }),
  );

  it.effect('names the winner to everyone else', () =>
    Effect.gen(function* () {
      const s = yield* HtmlScene.make(Closed, {
        auction: auctionDetails(),
        phase: closedPhase(bids),
      });
      s.expect(Locator.text('Won by Asha')).toExist();
    }),
  );

  it.effect('says plainly when nobody bid', () =>
    Effect.gen(function* () {
      const s = yield* HtmlScene.make(Closed, { auction: auctionDetails(), phase: closedPhase() });
      s.expect(Locator.text('No bids')).toExist();
    }),
  );
});

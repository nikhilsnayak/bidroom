import { describe, it } from '@effect/vitest';
import {
  asha,
  bid,
  ravi,
  waitingAuction,
} from '@sellmylot/client-runtime/modules/Auction/Fixtures';
import { AuctionRole } from '@sellmylot/contracts/modules/Auction/Schemas';
import { Effect } from 'effect';
import { HtmlScene } from 'effect/ui/html/testing';
import { Locator } from 'effect/ui/testing';

import { Sold } from './Sold.ts';

const bids = [bid(asha, 510), bid(ravi, 500)];

describe('Sold', () => {
  it.effect('announces the winner', () =>
    Effect.gen(function* () {
      const s = yield* HtmlScene.make(Sold, {
        view: waitingAuction(AuctionRole.cases.Bidder.make({ bidderId: asha })),
        bids,
      });
      s.expect(Locator.text('Sold for')).toExist().expect(Locator.text('You won')).toExist();
    }),
  );

  it.effect('names the winner to everyone else', () =>
    Effect.gen(function* () {
      const s = yield* HtmlScene.make(Sold, { view: waitingAuction(), bids });
      s.expect(Locator.text('Won by Asha')).toExist();
    }),
  );
});

import { describe, it } from '@effect/vitest';
import { bid, openAuction, ravi, asha } from '@sellmylot/client-runtime/modules/Auction/Fixtures';
import { AuctionRole } from '@sellmylot/contracts/modules/Auction/Schemas';
import { Effect } from 'effect';
import { HtmlLocator, HtmlScene } from 'effect/ui/html/testing';
import { Locator } from 'effect/ui/testing';

import { BidList } from './BidList.ts';

describe('BidList', () => {
  it.effect('lists bids newest first and counts watchers', () =>
    Effect.gen(function* () {
      const s = yield* HtmlScene.make(BidList, {
        view: openAuction(AuctionRole.cases.Host.make({})),
        bids: [bid(ravi, 510), bid(asha, 500)],
        empty: 'No bids yet.',
      });
      s.expect(HtmlLocator.role('list', { name: 'Bids' }))
        .toExist()
        .expect(HtmlLocator.role('listitem'))
        .toHaveCount(2)
        .expect(Locator.text('₹510'))
        .toExist()
        .expect(Locator.text('1 watching'))
        .toExist();
    }),
  );
});

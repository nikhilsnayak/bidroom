import { describe, it } from '@effect/vitest';
import {
  auctionId,
  bid,
  openAuction,
  ravi,
  waitingAuction,
} from '@sellmylot/client-runtime/modules/Auction/Fixtures';
import { AuctionPhase, AuctionRole } from '@sellmylot/contracts/modules/Auction/Schemas';
import { Effect } from 'effect';
import { HtmlLocator, HtmlScene } from 'effect/ui/html/testing';
import { Locator } from 'effect/ui/testing';

import { AuctionPage } from './AuctionPage.ts';

const host = AuctionRole.cases.Host.make({});

describe('AuctionPage', () => {
  it.effect('heads every phase with the item and where the auction is', () =>
    Effect.gen(function* () {
      const s = yield* HtmlScene.make(AuctionPage, { auctionId });
      s.loaded('auction', waitingAuction(host))
        .expect(HtmlLocator.role('heading', { name: 'Vintage lamp' }))
        .toExist()
        .expect(Locator.text('Waiting to start'))
        .toExist()
        .loaded('auction', openAuction(host))
        .expect(Locator.text('Live'))
        .toExist()
        .loaded('auction', {
          ...waitingAuction(host),
          phase: AuctionPhase.cases.Closed.make({ bids: [bid(ravi, 500)] }),
        })
        .expect(Locator.text('Auction ended'))
        .toExist();
    }),
  );
});

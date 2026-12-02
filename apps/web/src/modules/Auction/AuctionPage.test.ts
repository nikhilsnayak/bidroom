import { asha, auctionId, waitingAuction } from '@bidroom/client-runtime/modules/Auction/Fixtures';
import { AuctionRole, AuctionView, Rupees } from '@bidroom/contracts/modules/Auction/Schemas';
import { describe, it } from '@effect/vitest';
import { Effect } from 'effect';
import { HtmlLocator, HtmlScene } from 'effect/ui/html/testing';
import { Locator } from 'effect/ui/testing';

import { AuctionPage } from './AuctionPage.ts';

const lamp = (role: AuctionRole): AuctionView => {
  const view = waitingAuction(role);
  return { ...view, terms: { ...view.terms, startingPrice: Rupees.make(150000) } };
};

const open = (role: AuctionRole) =>
  Effect.map(HtmlScene.make(AuctionPage, { auctionId }), (s) => s.loaded('auction', lamp(role)));

describe('AuctionPage', () => {
  it.effect('shows the terms in rupees and the bidders', () =>
    Effect.gen(function* () {
      const s = yield* open(AuctionRole.cases.Host.make({}));
      s.expect(HtmlLocator.role('heading', { name: 'Vintage lamp' }))
        .toExist()
        .expect(Locator.text('₹1,50,000'))
        .toExist()
        .expect(Locator.text('5 min'))
        .toExist()
        .expect(HtmlLocator.role('listitem'))
        .toHaveText('Asha')
        .expect(HtmlLocator.role('button', { name: 'Join auction' }))
        .toBeAbsent();
    }),
  );

  it.effect('asks a guest for their name', () =>
    Effect.gen(function* () {
      const s = yield* open(AuctionRole.cases.Guest.make({}));
      s.expect(HtmlLocator.label('Your name'))
        .toExist()
        .expect(HtmlLocator.role('button', { name: 'Join auction' }))
        .toExist();
    }),
  );

  it.effect('marks the bidder in the list', () =>
    Effect.gen(function* () {
      const s = yield* open(AuctionRole.cases.Bidder.make({ bidderId: asha }));
      s.expect(HtmlLocator.role('listitem'))
        .toHaveText('Asha (you)')
        .expect(HtmlLocator.role('button', { name: 'Join auction' }))
        .toBeAbsent();
    }),
  );
});

import { describe, it } from '@effect/vitest';
import { BidPanelMessage, PlaceBid } from '@sellmylot/client-runtime/modules/Auction/BidPanelLogic';
import {
  asha,
  auctionDetails,
  auctionId,
  bid,
  ravi,
} from '@sellmylot/client-runtime/modules/Auction/Fixtures';
import type { AcceptedBid } from '@sellmylot/contracts/modules/Auction/Schemas';
import { Effect, Option } from 'effect';
import { HtmlLocator, HtmlScene } from 'effect/ui/html/testing';

import { BidPanel } from './BidPanel.ts';

const panel = (bids: ReadonlyArray<AcceptedBid>, answering = Option.none<string>()) =>
  HtmlScene.make(BidPanel, { auctionId, terms: auctionDetails().terms, bids, answering });

const bidButton = HtmlLocator.role('button', { name: /^Bid / });

describe('BidPanel', () => {
  it.effect('places the next bid from one press', () =>
    Effect.gen(function* () {
      const s = yield* panel([bid(ravi, 500)]);
      s.expect(bidButton).toHaveAccessibleName('Bid ₹510');
      s.click(bidButton);
      s.expectExact(PlaceBid)
        .expect(HtmlLocator.role('button', { name: 'Placing bid…' }))
        .toExist();
      s.resolve(PlaceBid, BidPanelMessage.SucceededBid());
    }),
  );

  it.effect('jumps four or nine raises above the minimum', () =>
    Effect.gen(function* () {
      const s = yield* panel([bid(ravi, 500)]);
      s.expect(HtmlLocator.role('button', { name: '₹600' })).toExist();
      s.click(HtmlLocator.role('button', { name: '₹550' }));
      s.expectExact(PlaceBid);
      s.resolve(PlaceBid, BidPanelMessage.SucceededBid());
    }),
  );

  it.effect('answers whoever outbid you', () =>
    Effect.gen(function* () {
      const s = yield* panel([bid(ravi, 510), bid(asha, 500)], Option.some('Ravi'));
      s.expect(bidButton).toBeAbsent();
      s.expect(HtmlLocator.role('button', { name: 'Answer Ravi · ₹520' })).toExist();
    }),
  );
});

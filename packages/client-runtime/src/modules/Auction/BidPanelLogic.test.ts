import { assert, describe, it } from '@effect/vitest';
import { BidTooLow } from '@sellmylot/contracts/modules/Auction/Errors';
import {
  type AcceptedBid,
  AuctionRole,
  Rupees,
} from '@sellmylot/contracts/modules/Auction/Schemas';
import { Effect } from 'effect';
import { Story } from 'effect/ui/testing';

import {
  bidChoices,
  BidPanelLogic,
  BidPanelMessage,
  bidStatus,
  PlaceBid,
} from './BidPanelLogic.ts';
import { asha, auctionId, bid, openAuction, ravi } from './Fixtures.ts';

const view = openAuction(AuctionRole.cases.Bidder.make({ bidderId: asha }));

const panel = (bids: ReadonlyArray<AcceptedBid> = [bid(ravi, 500)], expired = false) =>
  Story.make(BidPanelLogic, { view, bids, expired });

const tooLow = (minimum: number) =>
  BidPanelMessage.FailedBid({ error: new BidTooLow({ minimum: Rupees.make(minimum) }) });

describe('BidPanelLogic', () => {
  it('offers the minimum and jumps of four and nine raises above it', () => {
    assert.deepStrictEqual<ReadonlyArray<number>>(bidChoices(view.terms, []), [500, 540, 590]);
    assert.deepStrictEqual<ReadonlyArray<number>>(
      bidChoices(view.terms, [bid(ravi, 500)]),
      [510, 550, 600],
    );
  });

  it.effect('places the chosen bid and waits for the auction to show it', () =>
    Effect.gen(function* () {
      const s = yield* panel();
      s.send(BidPanelMessage.RequestedBid({ amount: Rupees.make(550) })).expectExact(PlaceBid);
      assert.deepStrictEqual(s.pending[0]?.command.args, { auctionId, amount: 550 });
      s.resolve(PlaceBid, BidPanelMessage.SucceededBid());
      assert.strictEqual(bidStatus(s.model.bidding, view.terms, [bid(ravi, 500)])._tag, 'Busy');
      s.send(BidPanelMessage.RequestedBid({ amount: Rupees.make(510) })).expectNone();
      const shown = [bid(asha, 550), bid(ravi, 500)];
      assert.strictEqual(bidStatus(s.model.bidding, view.terms, shown)._tag, 'Ready');
    }),
  );

  it.effect('ignores another bid while one is being placed', () =>
    Effect.gen(function* () {
      const s = yield* panel();
      s.send(BidPanelMessage.RequestedBid({ amount: Rupees.make(510) }))
        .expectExact(PlaceBid)
        .keepPending(PlaceBid);
      s.send(BidPanelMessage.RequestedBid({ amount: Rupees.make(510) }));
      assert.strictEqual(s.pending.length, 1);
      s.resolve(PlaceBid, BidPanelMessage.SucceededBid());
    }),
  );

  it.effect('does not let the leader bid', () =>
    Effect.gen(function* () {
      const s = yield* panel([bid(asha, 500)]);
      s.send(BidPanelMessage.RequestedBid({ amount: Rupees.make(510) })).expectNone();
    }),
  );

  it.effect('does not bid once the clock reaches zero', () =>
    Effect.gen(function* () {
      const s = yield* panel([bid(ravi, 500)], true);
      s.send(BidPanelMessage.RequestedBid({ amount: Rupees.make(510) })).expectNone();
    }),
  );

  it.effect('shows a lost race whether the winning bid arrives before or after', () =>
    Effect.gen(function* () {
      const s = yield* panel();
      const won = [bid(ravi, 510), bid(ravi, 500)];
      s.send(BidPanelMessage.RequestedBid({ amount: Rupees.make(510) }));
      s.props({ view, bids: won, expired: false });
      s.resolve(PlaceBid, tooLow(520));
      assert.strictEqual(bidStatus(s.model.bidding, view.terms, won)._tag, 'Failed');
      assert.strictEqual(bidStatus(s.model.bidding, view.terms, [bid(ravi, 500)])._tag, 'Failed');
    }),
  );

  it.effect('drops a refused bid once the auction moves on', () =>
    Effect.gen(function* () {
      const s = yield* panel();
      s.send(BidPanelMessage.RequestedBid({ amount: Rupees.make(510) }));
      s.resolve(PlaceBid, tooLow(520));
      const later = [bid(asha, 520), bid(ravi, 510), bid(ravi, 500)];
      assert.strictEqual(bidStatus(s.model.bidding, view.terms, later)._tag, 'Ready');
      s.props({ view, bids: [bid(ravi, 530), ...later], expired: false });
      s.send(BidPanelMessage.RequestedBid({ amount: Rupees.make(540) })).expectExact(PlaceBid);
      s.resolve(PlaceBid, BidPanelMessage.SucceededBid());
    }),
  );
});

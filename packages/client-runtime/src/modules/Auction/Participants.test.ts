import { assert, describe, it } from '@effect/vitest';
import { AuctionRole, Rupees } from '@sellmylot/contracts/modules/Auction/Schemas';

import { asha, bid, ravi } from './Fixtures.ts';
import { Outcome, outcomeOf, standingOf, Verdict } from './Participants.ts';

const asAsha = AuctionRole.cases.Bidder.make({ bidderId: asha });

describe('Participants', () => {
  it('tells a bidder where they stand', () => {
    assert.deepStrictEqual(standingOf(asAsha, []), { _tag: 'NoBids' });
    assert.deepStrictEqual(standingOf(asAsha, [bid(asha, 500)]), { _tag: 'Leading' });
    assert.deepStrictEqual(standingOf(asAsha, [bid(ravi, 510), bid(asha, 500)]), {
      _tag: 'Outbid',
      leader: ravi,
    });
    assert.deepStrictEqual(standingOf(asAsha, [bid(ravi, 500)]), {
      _tag: 'Trailing',
      leader: ravi,
    });
  });

  it('tells each viewer how the auction ended for them', () => {
    const bids = [bid(ravi, 520), bid(asha, 510), bid(asha, 500)];
    const asRavi = AuctionRole.cases.Bidder.make({ bidderId: ravi });
    const sold = (verdict: Verdict, amount = 520) =>
      Outcome.Sold({ winner: ravi, amount: Rupees.make(amount), verdict });
    assert.deepStrictEqual(outcomeOf(asAsha, []), Outcome.NoBids());
    assert.deepStrictEqual(outcomeOf(asRavi, bids), sold(Verdict.Won()));
    assert.deepStrictEqual(outcomeOf(AuctionRole.cases.Host.make({}), bids), sold(Verdict.Host()));
    assert.deepStrictEqual(outcomeOf(asAsha, bids), sold(Verdict.Lost({ best: Rupees.make(510) })));
    assert.deepStrictEqual(
      outcomeOf(AuctionRole.cases.Guest.make({}), bids),
      sold(Verdict.Watched()),
    );
    assert.deepStrictEqual(outcomeOf(asAsha, [bid(ravi, 500)]), sold(Verdict.Watched(), 500));
  });
});

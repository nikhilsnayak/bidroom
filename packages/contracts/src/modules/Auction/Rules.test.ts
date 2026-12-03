import { assert, describe, it } from '@effect/vitest';
import { DateTime, Duration } from 'effect';

import { deadlineOf, isLeader, minimumBid } from './Rules.ts';
import { type AcceptedBid, AuctionTerms, BidId, BidderId, Rupees } from './Schemas.ts';

const terms = AuctionTerms.make({
  startingPrice: Rupees.make(100),
  minimumRaise: Rupees.make(10),
  duration: Duration.minutes(5),
});

const asha = BidderId.make(1);

const bidAt = (amount: number, seconds: number): AcceptedBid => ({
  id: BidId.make(String(amount).padStart(22, 'b')),
  bidderId: asha,
  amount: Rupees.make(amount),
  at: DateTime.makeUnsafe(seconds * 1000),
});

describe('Rules', () => {
  it('asks for the starting price, then one raise over the top bid', () => {
    assert.strictEqual(minimumBid(terms, []), 100);
    assert.strictEqual(minimumBid(terms, [bidAt(120, 1)]), 130);
  });

  it('knows who holds the top bid', () => {
    assert.isTrue(isLeader([bidAt(120, 1)], asha));
    assert.isFalse(isLeader([], asha));
  });

  it('closes after the duration, or ten seconds after a late bid', () => {
    const opened = DateTime.makeUnsafe(0);
    const at = (seconds: number) => DateTime.makeUnsafe(seconds * 1000);
    assert.deepStrictEqual(deadlineOf(terms, { opened, bids: [] }), at(300));
    assert.deepStrictEqual(deadlineOf(terms, { opened, bids: [bidAt(100, 60)] }), at(300));
    assert.deepStrictEqual(deadlineOf(terms, { opened, bids: [bidAt(100, 290)] }), at(300));
    assert.deepStrictEqual(deadlineOf(terms, { opened, bids: [bidAt(100, 296)] }), at(306));
  });
});

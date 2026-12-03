import { assert, describe, it } from '@effect/vitest';
import { AuctionRole } from '@sellmylot/contracts/modules/Auction/Schemas';

import { asha, bid, openAuction, ravi } from './Fixtures.ts';
import { standingOf } from './Participants.ts';

const asAsha = openAuction(AuctionRole.cases.Bidder.make({ bidderId: asha }));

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
});

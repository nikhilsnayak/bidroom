import {
  asha,
  bid,
  deadline,
  openAuction,
  ravi,
} from '@bidroom/client-runtime/modules/Auction/Fixtures';
import { type AcceptedBid, AuctionRole } from '@bidroom/contracts/modules/Auction/Schemas';
import { describe, it } from '@effect/vitest';
import { Effect } from 'effect';
import { HtmlScene } from 'effect/ui/html/testing';
import { Locator } from 'effect/ui/testing';

import { Live } from './Live.ts';

const live = (role: AuctionRole, bids: ReadonlyArray<AcceptedBid>) =>
  HtmlScene.make(Live, { view: openAuction(role, bids), phase: { _tag: 'Open', deadline, bids } });

const asAsha = AuctionRole.cases.Bidder.make({ bidderId: asha });

describe('Live', () => {
  it.effect('shows the current bid and who leads', () =>
    Effect.gen(function* () {
      const s = yield* live(asAsha, [bid(ravi, 500)]);
      s.expect(Locator.text('Current bid'))
        .toExist()
        .expect(Locator.text('Ravi is leading'))
        .toExist();
    }),
  );

  it.effect('says when someone outbids you', () =>
    Effect.gen(function* () {
      const s = yield* live(asAsha, [bid(ravi, 510), bid(asha, 500)]);
      s.expect(Locator.text('Ravi outbid you')).toExist();
    }),
  );

  it.effect('tells the host bids will appear', () =>
    Effect.gen(function* () {
      const s = yield* live(AuctionRole.cases.Host.make({}), []);
      s.expect(Locator.text("You're hosting. Bids appear here as they land.")).toExist();
    }),
  );
});

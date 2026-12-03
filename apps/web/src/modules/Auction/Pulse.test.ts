import { describe, it } from '@effect/vitest';
import {
  asha,
  auctionDetails,
  bid,
  openPhase,
  ravi,
} from '@sellmylot/client-runtime/modules/Auction/Fixtures';
import { AuctionRole } from '@sellmylot/contracts/modules/Auction/Schemas';
import { DateTime, Effect, Option } from 'effect';
import { HtmlScene } from 'effect/ui/html/testing';
import { Locator } from 'effect/ui/testing';

import { Pulse } from './Pulse.ts';

describe('Pulse', () => {
  it.effect('marks every bid and sets the leader apart', () =>
    Effect.gen(function* () {
      const bids = [bid(ravi, 520), bid(asha, 510), bid(ravi, 500)];
      const s = yield* HtmlScene.make(Pulse, {
        terms: auctionDetails().terms,
        role: AuctionRole.cases.Host.make({}),
        phase: openPhase(bids),
        now: Option.none(),
      });
      s.expect(Locator.tag('circle'))
        .toHaveCount(2)
        .expect(Locator.attr('transform', /^rotate/))
        .toHaveCount(1);
    }),
  );

  it.effect('never draws the price line back past the newest bid', () =>
    Effect.gen(function* () {
      const bids = [{ ...bid(asha, 500), at: DateTime.makeUnsafe(60_000) }];
      const s = yield* HtmlScene.make(Pulse, {
        terms: auctionDetails().terms,
        role: AuctionRole.cases.Host.make({}),
        phase: openPhase(bids),
        now: Option.some(DateTime.makeUnsafe(30_000)),
      });
      s.expect(Locator.attr('d', /H([\d.]+) V[\d.]+ H\1$/)).toExist();
    }),
  );
});

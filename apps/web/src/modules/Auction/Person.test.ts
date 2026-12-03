import { describe, it } from '@effect/vitest';
import { asha, openAuction, ravi } from '@sellmylot/client-runtime/modules/Auction/Fixtures';
import { AuctionRole } from '@sellmylot/contracts/modules/Auction/Schemas';
import { Effect } from 'effect';
import { HtmlScene } from 'effect/ui/html/testing';
import { Locator } from 'effect/ui/testing';

import { Person } from './Person.ts';

const view = openAuction(AuctionRole.cases.Bidder.make({ bidderId: asha }));

describe('Person', () => {
  it.effect('marks you', () =>
    Effect.gen(function* () {
      const s = yield* HtmlScene.make(Person, { view, bidderId: asha });
      s.expect(Locator.text('Asha')).toExist().expect(Locator.text('You')).toExist();
    }),
  );

  it.effect('names everyone else', () =>
    Effect.gen(function* () {
      const s = yield* HtmlScene.make(Person, { view, bidderId: ravi });
      s.expect(Locator.text('Ravi')).toExist().expect(Locator.text('You')).toBeAbsent();
    }),
  );
});

import { describe, it } from '@effect/vitest';
import {
  bid,
  closedPhase,
  openAuction,
  ravi,
  waitingAuction,
} from '@sellmylot/client-runtime/modules/Auction/Fixtures';
import { AuctionRole } from '@sellmylot/contracts/modules/Auction/Schemas';
import { Effect } from 'effect';
import { HtmlLocator, HtmlScene } from 'effect/ui/html/testing';
import { Locator } from 'effect/ui/testing';

import { AuctionStage } from './AuctionStage.ts';

const host = AuctionRole.cases.Host.make({});

describe('AuctionStage', () => {
  it.effect('heads every phase with the item and where the auction is', () =>
    Effect.gen(function* () {
      const s = yield* HtmlScene.make(AuctionStage, {
        view: waitingAuction(host),
        connection: 'Connected',
      });
      s.expect(HtmlLocator.role('heading', { name: 'Vintage lamp' }))
        .toExist()
        .expect(Locator.text('Waiting to start'))
        .toExist()
        .props({ view: openAuction(host), connection: 'Connected' })
        .expect(Locator.text('Live'))
        .toExist()
        .props({
          view: { ...waitingAuction(host), phase: closedPhase([bid(ravi, 500)]) },
          connection: 'Connected',
        })
        .expect(Locator.text('Auction ended'))
        .toExist();
    }),
  );

  it.effect('says when it is reconnecting', () =>
    Effect.gen(function* () {
      const s = yield* HtmlScene.make(AuctionStage, {
        view: openAuction(host),
        connection: 'Reconnecting',
      });
      s.expect(HtmlLocator.role('status'))
        .toHaveText('Reconnecting…')
        .props({ view: openAuction(host), connection: 'Connected' })
        .expect(Locator.text('Reconnecting…'))
        .toBeAbsent();
    }),
  );

  it.effect('takes a stopped view out of reach', () =>
    Effect.gen(function* () {
      const s = yield* HtmlScene.make(AuctionStage, {
        view: openAuction(host),
        connection: 'Stopped',
      });
      s.expect(Locator.attr('inert')).toHaveCount(1);
    }),
  );
});

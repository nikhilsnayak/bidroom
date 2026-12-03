import { describe, it } from '@effect/vitest';
import { auctionId } from '@sellmylot/client-runtime/modules/Auction/Fixtures';
import {
  HostControlsMessage,
  StartAuction,
} from '@sellmylot/client-runtime/modules/Auction/HostControlsLogic';
import { Effect } from 'effect';
import { HtmlLocator, HtmlScene } from 'effect/ui/html/testing';

import { HostControls } from './HostControls.ts';

describe('HostControls', () => {
  it.effect('lets the host copy the link and start the auction', () =>
    Effect.gen(function* () {
      const s = yield* HtmlScene.make(HostControls, { auctionId });
      s.expect(HtmlLocator.role('button', { name: 'Copy link' }))
        .toExist()
        .click(HtmlLocator.role('button', { name: 'Start auction' }))
        .expectExact(StartAuction)
        .expect(HtmlLocator.role('button', { name: 'Starting…' }))
        .toExist();
      s.resolve(StartAuction, HostControlsMessage.SucceededStart());
    }),
  );
});

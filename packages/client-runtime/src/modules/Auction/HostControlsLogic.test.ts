import { assert, describe, it } from '@effect/vitest';
import { Effect } from 'effect';
import { Story } from 'effect/ui/testing';

import { auctionId } from './Fixtures.ts';
import {
  HostControlsLogic,
  HostControlsMessage,
  ShareAuction,
  StartAuction,
} from './HostControlsLogic.ts';

describe('HostControlsLogic', () => {
  it.effect('lets the host share the link and start the auction once', () =>
    Effect.gen(function* () {
      const s = yield* Story.make(HostControlsLogic, { auctionId });
      s.send(HostControlsMessage.RequestedShare()).expectExact(ShareAuction);
      s.resolve(ShareAuction, undefined);
      s.send(HostControlsMessage.RequestedStart())
        .expectExact(StartAuction)
        .keepPending(StartAuction);
      s.send(HostControlsMessage.RequestedStart());
      assert.strictEqual(s.pending.length, 1);
      s.resolve(StartAuction, HostControlsMessage.SucceededStart());
      s.send(HostControlsMessage.RequestedStart()).expectNone();
    }),
  );
});

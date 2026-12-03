import { assert, describe, it } from '@effect/vitest';
import { OnlyHostCanStart } from '@sellmylot/contracts/modules/Auction/Errors';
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

  it.effect('lets the host try again after a failed start', () =>
    Effect.gen(function* () {
      const s = yield* Story.make(HostControlsLogic, { auctionId });
      s.send(HostControlsMessage.RequestedStart()).resolve(
        StartAuction,
        HostControlsMessage.FailedStart({ error: new OnlyHostCanStart() }),
      );
      assert.strictEqual(s.model.starting._tag, 'Failed');
      s.send(HostControlsMessage.RequestedStart()).expectExact(StartAuction);
      s.resolve(StartAuction, HostControlsMessage.SucceededStart());
    }),
  );
});

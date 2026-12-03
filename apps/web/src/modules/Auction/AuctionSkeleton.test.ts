import { describe, it } from '@effect/vitest';
import { Effect } from 'effect';
import { HtmlScene } from 'effect/ui/html/testing';
import { Locator } from 'effect/ui/testing';

import { AuctionSkeleton } from './AuctionSkeleton.ts';

describe('AuctionSkeleton', () => {
  it.effect('stays out of the accessibility tree', () =>
    Effect.gen(function* () {
      const s = yield* HtmlScene.make(AuctionSkeleton, {});
      s.expect(Locator.attr('aria-hidden', 'true')).toExist();
    }),
  );
});

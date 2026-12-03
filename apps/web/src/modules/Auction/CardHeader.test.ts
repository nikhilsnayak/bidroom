import { describe, it } from '@effect/vitest';
import { Effect } from 'effect';
import { HtmlLocator, HtmlScene } from 'effect/ui/html/testing';
import { Locator } from 'effect/ui/testing';

import { CardHeader } from './CardHeader.ts';

describe('CardHeader', () => {
  it.effect('counts the rows and who is watching', () =>
    Effect.gen(function* () {
      const s = yield* HtmlScene.make(CardHeader, { title: 'Bids', count: 2, spectators: 3 });
      s.expect(HtmlLocator.role('heading'))
        .toHaveText('Bids2')
        .expect(Locator.text('3 watching'))
        .toExist();
    }),
  );

  it.effect('leaves out watchers when nobody is watching', () =>
    Effect.gen(function* () {
      const s = yield* HtmlScene.make(CardHeader, { title: 'Bids', count: 0, spectators: 0 });
      s.expect(Locator.text('watching')).toBeAbsent();
    }),
  );
});

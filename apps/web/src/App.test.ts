import { describe, it } from '@effect/vitest';
import { Effect } from 'effect';
import { HtmlLocator, HtmlScene } from 'effect/ui/html/testing';

import { App } from './App.ts';
import { AppRoute } from './Routes.ts';

describe('App', () => {
  it.effect('links back home from an unknown page', () =>
    Effect.gen(function* () {
      const s = yield* HtmlScene.make(App, {
        route: AppRoute.NotFound({ params: { '*': 'missing' } }),
      });
      s.expect(HtmlLocator.role('heading', { name: 'Page not found' }))
        .toExist()
        .expect(HtmlLocator.role('link', { name: 'Back to SellMyLot' }))
        .toExist();
    }),
  );
});

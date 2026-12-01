import { HtmlLocator, HtmlScene } from '@effect/ui/html/testing';
import { describe, it } from '@effect/vitest';
import { Effect } from 'effect';

import { App } from '#internal/App.ts';
import { AppRoute } from '#internal/Routes.ts';

describe('App', () => {
  it.effect('shows the home page at the root', () =>
    Effect.gen(function* () {
      const s = yield* HtmlScene.make(App, { route: AppRoute.Home() });
      s.expect(HtmlLocator.role('heading', { name: 'Bidroom' })).toExist();
    }),
  );

  it.effect('links back home from an unknown page', () =>
    Effect.gen(function* () {
      const s = yield* HtmlScene.make(App, {
        route: AppRoute.NotFound({ params: { '*': 'missing' } }),
      });
      s.expect(HtmlLocator.role('heading', { name: 'Page not found' }))
        .toExist()
        .expect(HtmlLocator.role('link', { name: 'Back to Bidroom' }))
        .toExist();
    }),
  );
});

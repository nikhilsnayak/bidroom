import { HtmlLocator, HtmlScene } from '@effect/ui/html/testing';
import { describe, it } from '@effect/vitest';
import { Effect } from 'effect';

import { CreateRoomPage } from '#modules/Room/CreateRoomPage.ts';

describe('CreateRoomPage', () => {
  it.effect('asks for the item to auction', () =>
    Effect.gen(function* () {
      const s = yield* HtmlScene.make(CreateRoomPage, {});
      s.expect(HtmlLocator.role('heading', { name: 'New room' }))
        .toExist()
        .expect(HtmlLocator.role('button', { name: 'Create room' }))
        .toExist();
    }),
  );
});

import { Form, FormEvents } from '@effect/ui-kit';
import { HtmlLocator, HtmlScene } from '@effect/ui/html/testing';
import { Locator } from '@effect/ui/testing';
import { describe, it } from '@effect/vitest';
import { Effect } from 'effect';

import { CreateRoomPage } from '#modules/Room/CreateRoomPage.ts';

describe('CreateRoomPage', () => {
  it.effect('asks for the terms with a ₹10 raise and five minutes filled in', () =>
    Effect.gen(function* () {
      const s = yield* HtmlScene.make(CreateRoomPage, {});
      s.expect(HtmlLocator.role('heading', { name: 'New room' }))
        .toExist()
        .expect(HtmlLocator.label('Item'))
        .toHaveValue('')
        .expect(HtmlLocator.label('Minimum raise (₹)'))
        .toHaveValue('10')
        .expect(HtmlLocator.label('Bidding time (minutes)'))
        .toHaveValue('5')
        .expect(HtmlLocator.role('button', { name: 'Create room' }))
        .toExist();
    }),
  );

  it.effect('points at the missing fields on submit', () =>
    Effect.gen(function* () {
      const s = yield* HtmlScene.make(CreateRoomPage, {});
      s.type(HtmlLocator.label('Starting price (₹)'), '12.5')
        .childEmit(Form, FormEvents.Submitted({ fields: {}, entries: [] }))
        .expect(Locator.text('Name the item'))
        .toExist()
        .expect(Locator.text('Enter whole rupees above zero'))
        .toExist();
    }),
  );
});

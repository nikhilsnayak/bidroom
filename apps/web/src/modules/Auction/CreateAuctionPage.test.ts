import { describe, it } from '@effect/vitest';
import { Effect } from 'effect';
import { HtmlLocator, HtmlScene } from 'effect/ui/html/testing';
import { Form, FormEvents } from 'effect/ui/kit';
import { Locator } from 'effect/ui/testing';

import { CreateAuctionPage } from './CreateAuctionPage.ts';

describe('CreateAuctionPage', () => {
  it.effect('asks for the terms with a ₹10 raise and five minutes filled in', () =>
    Effect.gen(function* () {
      const s = yield* HtmlScene.make(CreateAuctionPage, {});
      s.expect(HtmlLocator.role('heading', { name: 'New auction' }))
        .toExist()
        .expect(HtmlLocator.label('Item'))
        .toHaveValue('')
        .expect(HtmlLocator.label('Minimum raise (₹)'))
        .toHaveValue('10')
        .expect(HtmlLocator.label('Bidding time (minutes)'))
        .toHaveValue('5')
        .expect(HtmlLocator.role('button', { name: 'Create auction' }))
        .toExist();
    }),
  );

  it.effect('points at the missing fields on submit', () =>
    Effect.gen(function* () {
      const s = yield* HtmlScene.make(CreateAuctionPage, {});
      s.type(HtmlLocator.label('Starting price (₹)'), '12.5')
        .childEmit(Form, FormEvents.Submitted({ fields: {}, entries: [] }))
        .expect(Locator.text('Name the item'))
        .toExist()
        .expect(Locator.text('Enter whole rupees from ₹1 to ₹1,00,00,000'))
        .toExist();
    }),
  );
});

import { describe, it } from '@effect/vitest';
import { auctionId } from '@sellmylot/client-runtime/modules/Auction/Fixtures';
import {
  JoinAuction,
  JoinSectionMessage,
} from '@sellmylot/client-runtime/modules/Auction/JoinSectionLogic';
import { Effect } from 'effect';
import { HtmlLocator, HtmlScene } from 'effect/ui/html/testing';
import { Form, FormEvents } from 'effect/ui/kit';

import { JoinSection } from './JoinSection.ts';

describe('JoinSection', () => {
  it.effect('joins under the name the guest typed', () =>
    Effect.gen(function* () {
      const s = yield* HtmlScene.make(JoinSection, { auctionId });
      s.type(HtmlLocator.label('Your name'), 'Asha')
        .childEmit(Form, FormEvents.Submitted({ fields: {}, entries: [] }))
        .expectExact(JoinAuction)
        .expect(HtmlLocator.role('button', { name: 'Joining…' }))
        .toExist();
      s.resolve(JoinAuction, JoinSectionMessage.SucceededJoin());
    }),
  );
});

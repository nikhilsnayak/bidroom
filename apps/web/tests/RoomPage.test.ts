import { BidderId, RoomId, RoomRole, RoomView, Rupees } from '@bidroom/contracts/modules/Room';
import { HtmlLocator, HtmlScene } from '@effect/ui/html/testing';
import { Locator } from '@effect/ui/testing';
import { describe, it } from '@effect/vitest';
import { Duration, Effect } from 'effect';

import { RoomPage } from '#modules/Room/RoomPage.ts';

const roomId = RoomId.make('r'.repeat(22));
const asha = BidderId.make(1);

const roomAs = (role: RoomRole): RoomView => ({
  roomId,
  status: 'Waiting',
  title: 'Vintage lamp',
  terms: {
    startingPrice: Rupees.make(150000),
    minimumRaise: Rupees.make(500),
    duration: Duration.minutes(5),
  },
  bidders: [{ id: asha, name: 'Asha' }],
  role,
});

const open = (role: RoomRole) =>
  Effect.map(HtmlScene.make(RoomPage, { roomId }), (s) => s.loaded('room', roomAs(role)));

describe('RoomPage', () => {
  it.effect('shows the terms in rupees and the bidders', () =>
    Effect.gen(function* () {
      const s = yield* open(RoomRole.cases.Host.make({}));
      s.expect(HtmlLocator.role('heading', { name: 'Vintage lamp' }))
        .toExist()
        .expect(Locator.text('₹1,50,000'))
        .toExist()
        .expect(Locator.text('5 min'))
        .toExist()
        .expect(HtmlLocator.role('listitem'))
        .toHaveText('Asha')
        .expect(HtmlLocator.role('button', { name: 'Join room' }))
        .toBeAbsent();
    }),
  );

  it.effect('asks a guest for their name', () =>
    Effect.gen(function* () {
      const s = yield* open(RoomRole.cases.Guest.make({}));
      s.expect(HtmlLocator.label('Your name'))
        .toExist()
        .expect(HtmlLocator.role('button', { name: 'Join room' }))
        .toExist();
    }),
  );

  it.effect('marks the bidder in the list', () =>
    Effect.gen(function* () {
      const s = yield* open(RoomRole.cases.Bidder.make({ bidderId: asha }));
      s.expect(HtmlLocator.role('listitem'))
        .toHaveText('Asha (you)')
        .expect(HtmlLocator.role('button', { name: 'Join room' }))
        .toBeAbsent();
    }),
  );
});

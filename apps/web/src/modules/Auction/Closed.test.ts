import { describe, it } from '@effect/vitest';
import { ClosedMessage } from '@sellmylot/client-runtime/modules/Auction/ClosedLogic';
import {
  asha,
  bid,
  auctionDetails,
  closedPhase,
  ravi,
} from '@sellmylot/client-runtime/modules/Auction/Fixtures';
import { AuctionRole } from '@sellmylot/contracts/modules/Auction/Schemas';
import { DateTime, type Duration, Effect } from 'effect';
import { HtmlLocator, HtmlScene } from 'effect/ui/html/testing';
import { Locator } from 'effect/ui/testing';

import { Closed } from './Closed.ts';

const bids = [bid(asha, 510), bid(ravi, 500)];

const nodesOf = (node: Locator.Node): ReadonlyArray<Locator.Node> => [
  node,
  ...(node.children ?? []).flatMap(nodesOf),
];

const confetti = Locator.make('Confetti', (root) =>
  nodesOf(root).filter(
    (node): node is typeof root => node.props !== undefined && 'pieces' in node.props,
  ),
);

const readClockAfter = (elapsed: Duration.Input) =>
  ClosedMessage.ReadClock({ now: DateTime.addDuration(closedPhase(bids).closedAt, elapsed) });

describe('Closed', () => {
  it.effect('announces the winner', () =>
    Effect.gen(function* () {
      const s = yield* HtmlScene.make(Closed, {
        auction: auctionDetails(AuctionRole.cases.Bidder.make({ bidderId: asha })),
        phase: closedPhase(bids),
      });
      s.expect(Locator.text('Sold for'))
        .toExist()
        .expect(Locator.text('You won'))
        .toExist()
        .expect(Locator.text('You and the host settle payment and handover directly.'))
        .toExist();
    }),
  );

  it.effect('names the winner to everyone else', () =>
    Effect.gen(function* () {
      const s = yield* HtmlScene.make(Closed, {
        auction: auctionDetails(AuctionRole.cases.Guest.make({})),
        phase: closedPhase(bids),
      });
      s.expect(Locator.text('Won by Asha')).toExist();
    }),
  );

  it.effect('tells the host what the sale made', () =>
    Effect.gen(function* () {
      const s = yield* HtmlScene.make(Closed, {
        auction: auctionDetails(),
        phase: closedPhase(bids),
      });
      s.expect(
        Locator.text(
          '₹10 above your starting price, from 2 bids. You and Asha settle payment and handover directly.',
        ),
      ).toExist();
    }),
  );

  it.effect('tells a bidder who lost how close they came', () =>
    Effect.gen(function* () {
      const s = yield* HtmlScene.make(Closed, {
        auction: auctionDetails(AuctionRole.cases.Bidder.make({ bidderId: ravi })),
        phase: closedPhase(bids),
      });
      s.expect(Locator.text('Your best bid was ₹500, ₹10 short.')).toExist();
    }),
  );

  it.effect('celebrates with the winner and the host right after the close', () =>
    Effect.gen(function* () {
      const s = yield* HtmlScene.make(Closed, {
        auction: auctionDetails(AuctionRole.cases.Bidder.make({ bidderId: asha })),
        phase: closedPhase(bids),
      });
      s.subscription('clock', readClockAfter({ seconds: 1 }))
        .expect(confetti)
        .toExist()
        .props({ auction: auctionDetails(), phase: closedPhase(bids) })
        .expect(confetti)
        .toExist()
        .props({
          auction: auctionDetails(AuctionRole.cases.Bidder.make({ bidderId: ravi })),
          phase: closedPhase(bids),
        })
        .expect(confetti)
        .toBeAbsent();
    }),
  );

  it.effect('shows the result still to someone who opens it later', () =>
    Effect.gen(function* () {
      const s = yield* HtmlScene.make(Closed, {
        auction: auctionDetails(AuctionRole.cases.Bidder.make({ bidderId: asha })),
        phase: closedPhase(bids),
      });
      s.subscription('clock', readClockAfter({ minutes: 1 }))
        .expect(Locator.text('You won'))
        .toExist()
        .expect(confetti)
        .toBeAbsent();
    }),
  );

  it.effect('says plainly when nobody bid', () =>
    Effect.gen(function* () {
      const s = yield* HtmlScene.make(Closed, {
        auction: auctionDetails(),
        phase: closedPhase(),
      });
      s.expect(Locator.text('No bids'))
        .toExist()
        .expect(HtmlLocator.role('link', { name: 'Create another auction' }))
        .toHaveAttribute('href', '/');
    }),
  );
});

import { ShareAuction } from '@sellmylot/client-runtime/modules/Auction/HostControlsLogic';
import { Effect } from 'effect';
import { Toaster } from 'effect/ui/kit';

import { AppRoute } from '../../Routes.ts';

export const ShareAuctionLayer = ShareAuction.toLayer(
  Effect.gen(function* () {
    const toaster = yield* Toaster;
    return ({ auctionId }) =>
      Effect.tryPromise(() =>
        navigator.clipboard.writeText(
          new URL(AppRoute.Auction.href({ params: { auctionId } }), location.origin).href,
        ),
      ).pipe(
        Effect.matchEffect({
          onSuccess: () => toaster.add({ id: 'share', title: 'Link copied' }),
          onFailure: () =>
            toaster.add({ id: 'share', title: "Couldn't copy the link", type: 'error' }),
        }),
      );
  }),
);

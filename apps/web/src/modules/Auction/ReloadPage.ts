import { ReloadPage } from '@sellmylot/client-runtime/modules/Auction/AuctionPageLogic';
import { Effect } from 'effect';

export const ReloadPageLayer = ReloadPage.toLayer(
  Effect.succeed(() => Effect.sync(() => location.reload())),
);

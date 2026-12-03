import { AuctionId } from '@sellmylot/contracts/modules/Auction/Schemas';
import { Route } from 'effect/ui';

export const AppRoute = Route.union({
  Home: Route.make('/'),
  Auction: Route.make('/auctions/:auctionId', { params: { auctionId: AuctionId } }),
  NotFound: Route.make('/*'),
});

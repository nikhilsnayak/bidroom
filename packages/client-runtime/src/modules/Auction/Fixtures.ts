import {
  AuctionId,
  AuctionRole,
  AuctionView,
  BidderId,
  Rupees,
} from '@bidroom/contracts/modules/Auction/Schemas';
import { Duration } from 'effect';

export const auctionId = AuctionId.make('r'.repeat(22));

export const asha = BidderId.make(1);

export const waitingAuction = (
  role: AuctionRole = AuctionRole.cases.Host.make({}),
): AuctionView => ({
  auctionId,
  status: 'Waiting',
  title: 'Vintage lamp',
  terms: {
    startingPrice: Rupees.make(500),
    minimumRaise: Rupees.make(10),
    duration: Duration.minutes(5),
  },
  bidders: [{ id: asha, name: 'Asha' }],
  role,
});

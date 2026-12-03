import { deadlineOf } from '@sellmylot/contracts/modules/Auction/Rules';
import {
  AcceptedBid,
  AuctionId,
  AuctionPhase,
  AuctionRole,
  AuctionView,
  BidId,
  BidderId,
  Rupees,
} from '@sellmylot/contracts/modules/Auction/Schemas';
import { DateTime, Duration } from 'effect';

export const auctionId = AuctionId.make('r'.repeat(22));

export const asha = BidderId.make(1);
export const ravi = BidderId.make(2);

const opened = DateTime.makeUnsafe(0);

export const waitingAuction = (
  role: AuctionRole = AuctionRole.cases.Host.make({}),
): AuctionView => ({
  auctionId,
  title: 'Vintage lamp',
  terms: {
    startingPrice: Rupees.make(500),
    minimumRaise: Rupees.make(10),
    duration: Duration.minutes(5),
  },
  bidders: [
    { id: asha, name: 'Asha' },
    { id: ravi, name: 'Ravi' },
  ],
  role,
  phase: { _tag: 'Waiting' },
  presence: { bidders: [asha], spectators: 1 },
});

export const bid = (bidderId: BidderId, amount: number): AcceptedBid => ({
  id: BidId.make(String(amount).padStart(22, 'b')),
  bidderId,
  amount: Rupees.make(amount),
  at: DateTime.makeUnsafe(0),
});

export const openPhase = (bids: ReadonlyArray<AcceptedBid> = []) =>
  AuctionPhase.cases.Open.make({ opened, bids });

export const deadline = deadlineOf(waitingAuction().terms, openPhase());

export const openAuction = (
  role: AuctionRole,
  bids: ReadonlyArray<AcceptedBid> = [],
): AuctionView => ({
  ...waitingAuction(role),
  phase: openPhase(bids),
});

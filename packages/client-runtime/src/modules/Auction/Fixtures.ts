import { deadlineOf } from '@sellmylot/contracts/modules/Auction/Rules';
import {
  AcceptedBid,
  type AuctionDetails,
  AuctionId,
  AuctionRole,
  AuctionView,
  BidId,
  BidderId,
  ClosedPhase,
  OpenPhase,
  Rupees,
} from '@sellmylot/contracts/modules/Auction/Schemas';
import { DateTime, Duration } from 'effect';

export const auctionId = AuctionId.make('r'.repeat(22));

export const asha = BidderId.make(1);
export const ravi = BidderId.make(2);

const opened = DateTime.makeUnsafe(0);

export const auctionDetails = (
  role: AuctionRole = AuctionRole.cases.Host.make({}),
): AuctionDetails => ({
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
  presence: { bidders: [asha], spectators: 1 },
});

export const waitingAuction = (role?: AuctionRole): AuctionView => ({
  ...auctionDetails(role),
  phase: { _tag: 'Waiting' },
});

export const bid = (bidderId: BidderId, amount: number): AcceptedBid => ({
  id: BidId.make(String(amount).padStart(22, 'b')),
  bidderId,
  amount: Rupees.make(amount),
  at: DateTime.makeUnsafe(0),
});

export const openPhase = (bids: ReadonlyArray<AcceptedBid> = []) =>
  OpenPhase.make({ opened, bids });

export const closedPhase = (bids: ReadonlyArray<AcceptedBid> = []) =>
  ClosedPhase.make({ closedAt: deadlineOf(auctionDetails().terms, { opened, bids }), bids });

export const deadline = deadlineOf(auctionDetails().terms, openPhase());

export const openAuction = (
  role: AuctionRole,
  bids: ReadonlyArray<AcceptedBid> = [],
): AuctionView => ({
  ...auctionDetails(role),
  phase: openPhase(bids),
});

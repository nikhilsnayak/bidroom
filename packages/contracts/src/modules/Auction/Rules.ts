import { Duration } from 'effect';

import { type AcceptedBid, type AuctionTerms, type BidderId, Rupees } from './Schemas.ts';

export const softClose = Duration.seconds(10);

export const minimumBid = (terms: AuctionTerms, bids: ReadonlyArray<AcceptedBid>): Rupees =>
  bids[0] === undefined ? terms.startingPrice : Rupees.make(bids[0].amount + terms.minimumRaise);

export const isLeader = (bids: ReadonlyArray<AcceptedBid>, bidderId: BidderId) =>
  bids[0]?.bidderId === bidderId;

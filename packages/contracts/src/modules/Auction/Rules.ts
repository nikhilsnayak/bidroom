import { DateTime, Duration } from 'effect';

import { type AcceptedBid, type AuctionTerms, type BidderId, Rupees } from './Schemas.ts';

export const softClose = Duration.seconds(10);

export const deadlineOf = (
  terms: AuctionTerms,
  { opened, bids }: { readonly opened: DateTime.Utc; readonly bids: ReadonlyArray<AcceptedBid> },
): DateTime.Utc => {
  const closing = DateTime.addDuration(opened, terms.duration);
  return bids[0] === undefined
    ? closing
    : DateTime.max(closing, DateTime.addDuration(bids[0].at, softClose));
};

export const minimumBid = (terms: AuctionTerms, bids: ReadonlyArray<AcceptedBid>): Rupees =>
  bids[0] === undefined ? terms.startingPrice : Rupees.make(bids[0].amount + terms.minimumRaise);

export const isLeader = (bids: ReadonlyArray<AcceptedBid>, bidderId: BidderId) =>
  bids[0]?.bidderId === bidderId;

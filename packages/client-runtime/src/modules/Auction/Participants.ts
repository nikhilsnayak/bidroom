import { isLeader } from '@sellmylot/contracts/modules/Auction/Rules';
import {
  type AcceptedBid,
  type AuctionRole,
  type Bidder,
  BidderId,
  Rupees,
} from '@sellmylot/contracts/modules/Auction/Schemas';
import { UiSchema } from 'effect/ui';

export const isMe = (role: AuctionRole, bidderId: BidderId) =>
  role._tag === 'Bidder' && role.bidderId === bidderId;

export const nameOf = (bidders: ReadonlyArray<Bidder>, bidderId: BidderId) =>
  bidders.find(({ id }) => id === bidderId)?.name ?? 'Someone';

export const Standing = UiSchema.TaggedEnum({
  NoBids: {},
  Leading: {},
  Outbid: { leader: BidderId },
  Trailing: { leader: BidderId },
});
export type Standing = typeof Standing.Type;

export const standingOf = (role: AuctionRole, bids: ReadonlyArray<AcceptedBid>): Standing => {
  const [top] = bids;
  if (top === undefined) {
    return Standing.NoBids();
  }
  if (role._tag === 'Bidder' && isLeader(bids, role.bidderId)) {
    return Standing.Leading();
  }
  return bids.some(({ bidderId }) => isMe(role, bidderId))
    ? Standing.Outbid({ leader: top.bidderId })
    : Standing.Trailing({ leader: top.bidderId });
};

export const Verdict = UiSchema.TaggedEnum({
  Won: {},
  Host: {},
  Lost: { best: Rupees },
  Watched: {},
});
export type Verdict = typeof Verdict.Type;

export const Outcome = UiSchema.TaggedEnum({
  NoBids: {},
  Sold: { winner: BidderId, amount: Rupees, verdict: Verdict },
});
export type Outcome = typeof Outcome.Type;

export const outcomeOf = (role: AuctionRole, bids: ReadonlyArray<AcceptedBid>): Outcome => {
  const [top] = bids;
  if (top === undefined) {
    return Outcome.NoBids();
  }
  const { bidderId: winner, amount } = top;
  const sold = (verdict: Verdict) => Outcome.Sold({ winner, amount, verdict });
  if (isMe(role, winner)) {
    return sold(Verdict.Won());
  }
  if (role._tag === 'Host') {
    return sold(Verdict.Host());
  }
  const best = bids.find(({ bidderId }) => isMe(role, bidderId));
  return sold(best === undefined ? Verdict.Watched() : Verdict.Lost({ best: best.amount }));
};

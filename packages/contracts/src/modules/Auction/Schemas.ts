import { Duration, Schema } from 'effect';

const RandomId = Schema.String.check(Schema.isPattern(/^[A-Za-z0-9_-]{22}$/));

export const AuctionId = RandomId.pipe(Schema.brand('AuctionId'));
export type AuctionId = typeof AuctionId.Type;

export const AuctionTitle = Schema.String.check(
  Schema.isTrimmed(),
  Schema.isNonEmpty(),
  Schema.isMaxLength(80),
);

export const Rupees = Schema.Int.check(Schema.isGreaterThan(0)).pipe(Schema.brand('Rupees'));
export type Rupees = typeof Rupees.Type;

export const maximumPrice = Rupees.make(10_000_000);

export const TermsRupees = Rupees.check(Schema.isLessThanOrEqualTo(maximumPrice));

export const maximumDuration = Duration.hours(24);

export const AuctionDuration = Schema.DurationFromIsoString.check(
  Schema.makeFilter(
    (duration) =>
      Duration.isPositive(duration) &&
      Duration.isLessThanOrEqualTo(duration, maximumDuration) &&
      Number.isInteger(Duration.toSeconds(duration)),
    { expected: 'a whole number of seconds, up to 24 hours' },
  ),
);

export const AuctionTerms = Schema.Struct({
  startingPrice: TermsRupees,
  minimumRaise: TermsRupees,
  duration: AuctionDuration,
});
export type AuctionTerms = typeof AuctionTerms.Type;

export const BidderId = Schema.Int.check(Schema.isGreaterThan(0)).pipe(Schema.brand('BidderId'));
export type BidderId = typeof BidderId.Type;

export const BidderName = Schema.String.check(
  Schema.isTrimmed(),
  Schema.makeFilter((name) => name === name.normalize('NFC'), { expected: 'NFC-normalized text' }),
  Schema.isNonEmpty(),
  Schema.isMaxLength(40),
);

export const Bidder = Schema.Struct({ id: BidderId, name: BidderName });
export type Bidder = typeof Bidder.Type;

export const AuctionRole = Schema.TaggedUnion({
  Host: {},
  Guest: {},
  Bidder: { bidderId: BidderId },
});
export type AuctionRole = typeof AuctionRole.Type;

export const BidId = RandomId.pipe(Schema.brand('BidId'));
export type BidId = typeof BidId.Type;

export const AcceptedBid = Schema.Struct({
  id: BidId,
  bidderId: BidderId,
  amount: Rupees,
  at: Schema.DateTimeUtcFromString,
});
export type AcceptedBid = typeof AcceptedBid.Type;

export const AuctionPhase = Schema.TaggedUnion({
  Waiting: {},
  Open: {
    opened: Schema.DateTimeUtcFromString,
    bids: Schema.Array(AcceptedBid),
  },
  Closed: {
    closedAt: Schema.DateTimeUtcFromString,
    bids: Schema.Array(AcceptedBid),
  },
});
export type AuctionPhase = typeof AuctionPhase.Type;

export const OpenPhase = AuctionPhase.cases.Open;
export type OpenPhase = typeof OpenPhase.Type;

export const ClosedPhase = AuctionPhase.cases.Closed;
export type ClosedPhase = typeof ClosedPhase.Type;

export const Presence = Schema.Struct({
  bidders: Schema.Array(BidderId),
  spectators: Schema.Int.check(Schema.isGreaterThanOrEqualTo(0)),
});
export type Presence = typeof Presence.Type;

export const AuctionDetails = Schema.Struct({
  auctionId: AuctionId,
  title: AuctionTitle,
  terms: AuctionTerms,
  bidders: Schema.Array(Bidder),
  role: AuctionRole,
  presence: Presence,
});
export type AuctionDetails = typeof AuctionDetails.Type;

export const AuctionView = Schema.Struct({ ...AuctionDetails.fields, phase: AuctionPhase });
export type AuctionView = typeof AuctionView.Type;

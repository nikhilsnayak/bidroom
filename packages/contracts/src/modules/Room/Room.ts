import { Duration, Schema } from 'effect';
import { Rpc, RpcGroup } from 'effect/rpc';

import { SessionMiddleware } from '#modules/Session/Session.ts';

const RandomId = Schema.String.check(Schema.isPattern(/^[A-Za-z0-9_-]{22}$/));

export const RoomId = RandomId.pipe(Schema.brand('RoomId'));
export type RoomId = typeof RoomId.Type;

export const RoomTitle = Schema.String.check(
  Schema.isTrimmed(),
  Schema.isNonEmpty(),
  Schema.isMaxLength(80),
);

export const Rupees = Schema.Int.check(Schema.isGreaterThan(0)).pipe(Schema.brand('Rupees'));
export type Rupees = typeof Rupees.Type;

export const AuctionDuration = Schema.DurationFromIsoString.check(
  Schema.makeFilter(
    (duration) => Duration.isPositive(duration) && Number.isInteger(Duration.toSeconds(duration)),
    { expected: 'a positive whole number of seconds' },
  ),
);

export const RoomTerms = Schema.Struct({
  startingPrice: Rupees,
  minimumRaise: Rupees,
  duration: AuctionDuration,
});
export type RoomTerms = typeof RoomTerms.Type;

export const BidderId = Schema.Int.check(Schema.isGreaterThan(0)).pipe(Schema.brand('BidderId'));
export type BidderId = typeof BidderId.Type;

export const BidderName = Schema.String.check(
  Schema.isTrimmed(),
  Schema.isNonEmpty(),
  Schema.isMaxLength(40),
);

export const Bidder = Schema.Struct({ id: BidderId, name: BidderName });
export type Bidder = typeof Bidder.Type;

export const RoomRole = Schema.TaggedUnion({
  Host: {},
  Guest: {},
  Bidder: { bidderId: BidderId },
});
export type RoomRole = typeof RoomRole.Type;

export const BidId = RandomId.pipe(Schema.brand('BidId'));
export type BidId = typeof BidId.Type;

export const AcceptedBid = Schema.Struct({
  id: BidId,
  bidderId: BidderId,
  amount: Rupees,
  at: Schema.DateTimeUtcFromString,
});
export type AcceptedBid = typeof AcceptedBid.Type;

export const Auction = Schema.TaggedUnion({
  Waiting: {},
  Open: { deadline: Schema.DateTimeUtcFromString, bids: Schema.Array(AcceptedBid) },
  Closed: { bids: Schema.Array(AcceptedBid) },
});
export type Auction = typeof Auction.Type;

export const minimumBid = (terms: RoomTerms, bids: ReadonlyArray<AcceptedBid>): Rupees =>
  bids[0] === undefined ? terms.startingPrice : Rupees.make(bids[0].amount + terms.minimumRaise);

export const isLeader = (bids: ReadonlyArray<AcceptedBid>, bidderId: BidderId) =>
  bids[0]?.bidderId === bidderId;

export const RoomView = Schema.Struct({
  roomId: RoomId,
  title: RoomTitle,
  terms: RoomTerms,
  bidders: Schema.Array(Bidder),
  role: RoomRole,
  auction: Auction,
});
export type RoomView = typeof RoomView.Type;

export class RoomNotFound extends Schema.TaggedError<
  RoomNotFound,
  { readonly brand: unique symbol }
>()('RoomNotFound', {}) {}

export class RoomIdTaken extends Schema.TaggedError<
  RoomIdTaken,
  { readonly brand: unique symbol }
>()('RoomIdTaken', {}) {}

export class HostCannotJoin extends Schema.TaggedError<
  HostCannotJoin,
  { readonly brand: unique symbol }
>()('HostCannotJoin', {}) {}

export class BidderNameTaken extends Schema.TaggedError<
  BidderNameTaken,
  { readonly brand: unique symbol }
>()('BidderNameTaken', {}) {}

export class OnlyHostCanStart extends Schema.TaggedError<
  OnlyHostCanStart,
  { readonly brand: unique symbol }
>()('OnlyHostCanStart', {}) {}

export class NotABidder extends Schema.TaggedError<NotABidder, { readonly brand: unique symbol }>()(
  'NotABidder',
  {},
) {}

export class BiddingNotOpen extends Schema.TaggedError<
  BiddingNotOpen,
  { readonly brand: unique symbol }
>()('BiddingNotOpen', {}) {}

export class BidTooLow extends Schema.TaggedError<BidTooLow, { readonly brand: unique symbol }>()(
  'BidTooLow',
  { minimum: Rupees },
) {}

export class AlreadyLeading extends Schema.TaggedError<
  AlreadyLeading,
  { readonly brand: unique symbol }
>()('AlreadyLeading', {}) {}

export class BidIdReused extends Schema.TaggedError<
  BidIdReused,
  { readonly brand: unique symbol }
>()('BidIdReused', {}) {}

export const JoinRoomError = Schema.Union([RoomNotFound, HostCannotJoin, BidderNameTaken]);

export const StartAuctionError = Schema.Union([RoomNotFound, OnlyHostCanStart]);

export const BidRejection = Schema.Union([BidTooLow, AlreadyLeading]);
export type BidRejection = typeof BidRejection.Type;

export const PlaceBidError = Schema.Union([
  RoomNotFound,
  NotABidder,
  BiddingNotOpen,
  BidIdReused,
  ...BidRejection.members,
]);

export const RoomRpcs = RpcGroup.make(
  Rpc.make('Room.Watch', {
    payload: { roomId: RoomId },
    success: RoomView,
    error: RoomNotFound,
    stream: true,
  }),
  Rpc.make('Room.Create', {
    payload: { roomId: RoomId, title: RoomTitle, terms: RoomTerms },
    success: RoomView,
    error: RoomIdTaken,
  }),
  Rpc.make('Room.Join', {
    payload: { roomId: RoomId, name: BidderName },
    success: RoomView,
    error: JoinRoomError,
  }),
  Rpc.make('Room.Start', {
    payload: { roomId: RoomId },
    success: RoomView,
    error: StartAuctionError,
  }),
  Rpc.make('Room.Bid', {
    payload: { roomId: RoomId, bidId: BidId, amount: Rupees },
    success: RoomView,
    error: PlaceBidError,
  }),
).middleware(SessionMiddleware);

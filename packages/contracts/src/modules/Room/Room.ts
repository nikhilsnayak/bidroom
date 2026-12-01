import { Duration, Schema } from 'effect';
import { Rpc, RpcGroup } from 'effect/rpc';

import { SessionMiddleware } from '#modules/Session/Session.ts';

export const RoomId = Schema.String.check(Schema.isPattern(/^[A-Za-z0-9_-]{22}$/)).pipe(
  Schema.brand('RoomId'),
);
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

export const RoomView = Schema.Struct({
  roomId: RoomId,
  status: Schema.Literal('Waiting'),
  title: RoomTitle,
  terms: RoomTerms,
  bidders: Schema.Array(Bidder),
  role: RoomRole,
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

export const JoinRoomError = Schema.Union([RoomNotFound, HostCannotJoin, BidderNameTaken]);

export const RoomRpcs = RpcGroup.make(
  Rpc.make('Room.Get', { payload: { roomId: RoomId }, success: RoomView, error: RoomNotFound }),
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
).middleware(SessionMiddleware);

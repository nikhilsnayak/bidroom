import { Schema } from 'effect';

import { Rupees } from './Schemas.ts';

export class AuctionNotFound extends Schema.TaggedError<
  AuctionNotFound,
  { readonly brand: unique symbol }
>()('AuctionNotFound', {}) {}

export class AuctionIdTaken extends Schema.TaggedError<
  AuctionIdTaken,
  { readonly brand: unique symbol }
>()('AuctionIdTaken', {}) {}

export class AuctionClosed extends Schema.TaggedError<
  AuctionClosed,
  { readonly brand: unique symbol }
>()('AuctionClosed', {}) {}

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

export const JoinAuctionError = Schema.Union([
  AuctionNotFound,
  AuctionClosed,
  HostCannotJoin,
  BidderNameTaken,
]);

export const StartAuctionError = Schema.Union([AuctionNotFound, OnlyHostCanStart]);

export const BidRejection = Schema.Union([BidTooLow, AlreadyLeading]);
export type BidRejection = typeof BidRejection.Type;

export const PlaceBidError = Schema.Union([
  AuctionNotFound,
  NotABidder,
  BiddingNotOpen,
  BidIdReused,
  ...BidRejection.members,
]);

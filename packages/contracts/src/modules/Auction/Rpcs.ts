import { Rpc, RpcGroup } from 'effect/rpc';

import { SessionMiddleware } from '#modules/Session/Middleware.ts';

import {
  AuctionIdTaken,
  AuctionNotFound,
  JoinAuctionError,
  PlaceBidError,
  StartAuctionError,
} from './Errors.ts';
import {
  AuctionId,
  AuctionTerms,
  AuctionTitle,
  AuctionView,
  BidId,
  BidderName,
  Rupees,
} from './Schemas.ts';

export const AuctionRpcs = RpcGroup.make(
  Rpc.make('Auction.Watch', {
    payload: { auctionId: AuctionId },
    success: AuctionView,
    error: AuctionNotFound,
    stream: true,
  }),
  Rpc.make('Auction.Create', {
    payload: { auctionId: AuctionId, title: AuctionTitle, terms: AuctionTerms },
    success: AuctionView,
    error: AuctionIdTaken,
  }),
  Rpc.make('Auction.Join', {
    payload: { auctionId: AuctionId, name: BidderName },
    success: AuctionView,
    error: JoinAuctionError,
  }),
  Rpc.make('Auction.Start', {
    payload: { auctionId: AuctionId },
    success: AuctionView,
    error: StartAuctionError,
  }),
  Rpc.make('Auction.Bid', {
    payload: { auctionId: AuctionId, bidId: BidId, amount: Rupees },
    success: AuctionView,
    error: PlaceBidError,
  }),
).middleware(SessionMiddleware);

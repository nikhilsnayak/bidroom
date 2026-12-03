import {
  type AcceptedBid,
  type AuctionView,
  BidderId,
} from '@sellmylot/contracts/modules/Auction/Schemas';
import { UiSchema } from 'effect/ui';

export const isMe = (view: AuctionView, bidderId: BidderId) =>
  view.role._tag === 'Bidder' && view.role.bidderId === bidderId;

export const nameOf = (view: AuctionView, bidderId: BidderId) =>
  view.bidders.find(({ id }) => id === bidderId)?.name ?? 'Someone';

export const Standing = UiSchema.TaggedEnum({
  NoBids: {},
  Leading: {},
  Outbid: { leader: BidderId },
  Trailing: { leader: BidderId },
});
export type Standing = typeof Standing.Type;

export const standingOf = (
  view: AuctionView,
  [top, ...earlier]: ReadonlyArray<AcceptedBid>,
): Standing => {
  if (top === undefined) {
    return Standing.NoBids();
  }
  if (isMe(view, top.bidderId)) {
    return Standing.Leading();
  }
  return earlier.some(({ bidderId }) => isMe(view, bidderId))
    ? Standing.Outbid({ leader: top.bidderId })
    : Standing.Trailing({ leader: top.bidderId });
};

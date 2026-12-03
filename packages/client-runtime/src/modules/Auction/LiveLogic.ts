import { deadlineOf } from '@sellmylot/contracts/modules/Auction/Rules';
import {
  type AcceptedBid,
  AuctionDetails,
  type AuctionTerms,
  OpenPhase,
} from '@sellmylot/contracts/modules/Auction/Schemas';
import { DateTime, Duration, Option, Schema, Stream } from 'effect';
import { Component, Subscription, UiSchema } from 'effect/ui';

export const LiveMessage = UiSchema.TaggedEnum({
  Ticked: { now: Schema.DateTimeUtcFromMillis },
});
export type LiveMessage = typeof LiveMessage.Type;

export const timeLeft = (terms: AuctionTerms, phase: OpenPhase, now: Option.Option<DateTime.Utc>) =>
  Option.map(now, (now) => {
    const deadline = deadlineOf(terms, phase);
    return DateTime.isLessThan(now, deadline) ? DateTime.distance(now, deadline) : Duration.zero;
  });

export const extendedClock = (terms: AuctionTerms, phase: OpenPhase) =>
  DateTime.isGreaterThan(
    deadlineOf(terms, phase),
    DateTime.addDuration(phase.opened, terms.duration),
  );

export const callOf = (
  left: Option.Option<Duration.Duration>,
  bids: ReadonlyArray<AcceptedBid>,
): Option.Option<'Once' | 'Twice' | 'Closing'> =>
  Option.flatMap(left, (left) => {
    const seconds = Duration.toSeconds(left);
    if (bids.length === 0 || seconds > 6) {
      return Option.none();
    }
    return Option.some(seconds === 0 ? 'Closing' : seconds <= 3 ? 'Twice' : 'Once');
  });

export const LiveLogic = Component.define({
  name: 'Live',
  props: Schema.Struct({ auction: AuctionDetails, phase: OpenPhase }),
  model: Schema.Struct({ now: Schema.OptionFromNullOr(Schema.DateTimeUtcFromMillis) }),
  message: LiveMessage,
}).logic({
  init: () => ({ now: Option.none() }),
  update: {
    Ticked: ($, { now }) => $.evolve({ now: () => Option.some(now) }),
  },
  subscriptions: () => [
    Subscription.make(
      'clock',
      Stream.tick('200 millis').pipe(
        Stream.mapEffect(() => DateTime.now),
        Stream.map((now) => LiveMessage.Ticked({ now })),
      ),
    ),
  ],
});

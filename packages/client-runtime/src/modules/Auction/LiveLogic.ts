import { softClose } from '@bidroom/contracts/modules/Auction/Rules';
import { AuctionPhase, AuctionView } from '@bidroom/contracts/modules/Auction/Schemas';
import { DateTime, Duration, Option, Schema, Stream } from 'effect';
import { Component, Subscription, UiSchema } from 'effect/ui';

export const OpenPhase = AuctionPhase.cases.Open;
export type OpenPhase = typeof OpenPhase.Type;

export const LiveMessage = UiSchema.TaggedEnum({
  Ticked: { now: Schema.DateTimeUtcFromMillis },
});
export type LiveMessage = typeof LiveMessage.Type;

export const timeLeft = (phase: OpenPhase, now: Option.Option<DateTime.Utc>) =>
  Option.map(now, (now) =>
    DateTime.isLessThan(now, phase.deadline)
      ? DateTime.distance(now, phase.deadline)
      : Duration.zero,
  );

export const extendedClock = (phase: OpenPhase) =>
  phase.bids[0] !== undefined &&
  DateTime.toEpochMillis(DateTime.addDuration(phase.bids[0].at, softClose)) ===
    DateTime.toEpochMillis(phase.deadline);

export const LiveLogic = Component.define({
  name: 'Live',
  props: Schema.Struct({ view: AuctionView, phase: OpenPhase }),
  model: Schema.Struct({ now: Schema.OptionFromNullOr(Schema.DateTimeUtcFromMillis) }),
  message: LiveMessage,
}).logic({
  init: () => ({ now: Option.none() }),
  update: {
    Ticked: ($, { now }) => $.evolve({ now: () => Option.some(now) }),
  },
  subscriptions: ({ props }) => [
    Subscription.make('clock', DateTime.toEpochMillis(props.phase.deadline), () =>
      Stream.tick('200 millis').pipe(
        Stream.mapEffect(() => DateTime.now),
        Stream.map((now) => LiveMessage.Ticked({ now })),
      ),
    ),
  ],
});

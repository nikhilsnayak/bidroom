import { AuctionDetails, ClosedPhase } from '@sellmylot/contracts/modules/Auction/Schemas';
import { DateTime, Duration, Schema, Stream } from 'effect';
import { Component, Subscription, UiSchema } from 'effect/ui';

export const ClosedMessage = UiSchema.TaggedEnum({
  ReadClock: { now: Schema.DateTimeUtcFromMillis },
});
export type ClosedMessage = typeof ClosedMessage.Type;

const celebration = Duration.seconds(30);

export const ClosedLogic = Component.define({
  name: 'Closed',
  props: Schema.Struct({ auction: AuctionDetails, phase: ClosedPhase }),
  model: Schema.Struct({ justClosed: Schema.Boolean }),
  message: ClosedMessage,
}).logic({
  init: () => ({ justClosed: false }),
  update: {
    ReadClock: ($, { now }) =>
      $.evolve({
        justClosed: () =>
          DateTime.isLessThan(now, DateTime.addDuration($.props.phase.closedAt, celebration)),
      }),
  },
  subscriptions: () => [
    Subscription.make(
      'clock',
      Stream.fromEffect(DateTime.now).pipe(Stream.map((now) => ClosedMessage.ReadClock({ now }))),
    ),
  ],
});

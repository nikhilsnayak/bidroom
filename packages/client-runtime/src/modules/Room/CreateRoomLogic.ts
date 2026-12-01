import { RoomId, RoomTerms, RoomTitle, Rupees } from '@bidroom/contracts/modules/Room';
import { Command, Component, Head, UiSchema, Validation } from '@effect/ui';
import { Duration, Option, Schema } from 'effect';

import { CreateRoom, CreateRoomError } from './Room.ts';

const TitleInput = Schema.Trim.pipe(Schema.decodeTo(RoomTitle));
const RupeesInput = Schema.FiniteFromString.pipe(Schema.decodeTo(Rupees));
const MinutesInput = Schema.FiniteFromString.check(Schema.isInt(), Schema.isGreaterThan(0));

const TermsInput = Schema.Struct({
  title: TitleInput,
  startingPrice: RupeesInput,
  minimumRaise: RupeesInput,
  minutes: MinutesInput,
});

export const RoomForm = Validation.make({
  title: {
    required: 'Name the item',
    isEmpty: (value) => value.trim() === '',
    rules: [Validation.Rule.fromSchema(TitleInput, 'Use at most 80 characters')],
  },
  startingPrice: {
    required: 'Enter a starting price',
    rules: [Validation.Rule.fromSchema(RupeesInput, 'Enter whole rupees above zero')],
  },
  minimumRaise: {
    required: 'Enter a minimum raise',
    rules: [Validation.Rule.fromSchema(RupeesInput, 'Enter whole rupees above zero')],
  },
  minutes: {
    required: 'Enter how long bidding stays open',
    rules: [Validation.Rule.fromSchema(MinutesInput, 'Enter whole minutes above zero')],
  },
});

const decodeTerms = Schema.decodeOption(TermsInput);

const newRoomFrom = (form: typeof RoomForm.State.Type) =>
  RoomForm.validate(form).value.pipe(
    Option.flatMap(decodeTerms),
    Option.map(({ title, startingPrice, minimumRaise, minutes }) => ({
      title,
      terms: { startingPrice, minimumRaise, duration: Duration.minutes(minutes) },
    })),
  );

export const CreateRoomMessage = UiSchema.TaggedEnum({
  UpdatedField: {
    field: Schema.Literals(['title', 'startingPrice', 'minimumRaise', 'minutes']),
    value: Schema.String,
  },
  SubmittedForm: {},
  SucceededCreateRoom: { roomId: RoomId },
  FailedCreateRoom: { error: CreateRoomError },
});

export const CreateRoomEvents = UiSchema.TaggedEnum({
  CreatedRoom: { roomId: RoomId },
});

const Submission = UiSchema.TaggedEnum({
  Idle: {},
  Saving: {},
  Failed: { error: CreateRoomError },
});
type Submission = typeof Submission.Type;

export const isSubmitting = (submission: Submission) => submission._tag === 'Saving';

const CreateRoomModel = Schema.Struct({ form: RoomForm.State, submission: Submission });

const createRoom = (room: { readonly title: string; readonly terms: RoomTerms }) =>
  CreateRoom.make(room).pipe(
    Command.match({
      onSuccess: ({ roomId }) => CreateRoomMessage.SucceededCreateRoom({ roomId }),
      onFailure: (error) => CreateRoomMessage.FailedCreateRoom({ error }),
    }),
  );

export const CreateRoomLogic = Component.define({
  name: 'CreateRoomPage',
  model: CreateRoomModel,
  message: CreateRoomMessage,
  events: CreateRoomEvents,
  restore: (model) =>
    isSubmitting(model.submission) ? { ...model, submission: Submission.Idle() } : model,
}).logic({
  init: () => ({
    form: RoomForm.init({ title: '', startingPrice: '', minimumRaise: '10', minutes: '5' }),
    submission: Submission.Idle(),
  }),
  update: {
    UpdatedField: ($, { field, value }) =>
      isSubmitting($.model.submission)
        ? $.model
        : $.evolve({
            form: (form) => RoomForm.change(form, field, value),
            submission: () => Submission.Idle(),
          }),
    SubmittedForm: ($) => {
      if (isSubmitting($.model.submission)) {
        return $.model;
      }
      const form = RoomForm.submit($.model.form);
      return Option.match(newRoomFrom(form), {
        onNone: () => $.evolve({ form: () => form }),
        onSome: (room) =>
          $.evolve({ form: () => form, submission: () => Submission.Saving() }).run(
            createRoom(room),
          ),
      });
    },
    SucceededCreateRoom: ($, { roomId }) => $.emit(CreateRoomEvents.CreatedRoom({ roomId })),
    FailedCreateRoom: ($, { error }) =>
      isSubmitting($.model.submission)
        ? $.evolve({ submission: () => Submission.Failed({ error }) })
        : $.model,
  },
  head: () => [Head.title('New room')],
});

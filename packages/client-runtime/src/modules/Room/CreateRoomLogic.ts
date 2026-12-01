import { RoomId } from '@bidroom/contracts/modules/Room';
import { Command, Component, Head, UiSchema } from '@effect/ui';
import { Schema } from 'effect';

import { CreateRoom, CreateRoomError } from './Room.ts';

export const CreateRoomMessage = UiSchema.TaggedEnum({
  UpdatedTitle: { value: Schema.String },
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

const CreateRoomModel = Schema.Struct({ title: Schema.String, submission: Submission });

const createRoom = (title: string) =>
  CreateRoom.make({ title }).pipe(
    Command.match({
      onSuccess: (roomId) => CreateRoomMessage.SucceededCreateRoom({ roomId }),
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
  init: () => ({ title: '', submission: Submission.Idle() }),
  update: {
    UpdatedTitle: ($, { value }) =>
      isSubmitting($.model.submission)
        ? $.model
        : $.evolve({ title: () => value, submission: () => Submission.Idle() }),
    SubmittedForm: ($) => {
      const title = $.model.title.trim();
      if (title === '' || isSubmitting($.model.submission)) {
        return $.model;
      }
      return $.evolve({ submission: () => Submission.Saving() }).run(createRoom(title));
    },
    SucceededCreateRoom: ($, { roomId }) => $.emit(CreateRoomEvents.CreatedRoom({ roomId })),
    FailedCreateRoom: ($, { error }) =>
      isSubmitting($.model.submission)
        ? $.evolve({ submission: () => Submission.Failed({ error }) })
        : $.model,
  },
  head: () => [Head.title('New room')],
});

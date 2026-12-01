import { RoomId } from '@bidroom/contracts/modules/Room';
import { Command, Component, Head, UiSchema } from '@effect/ui';
import { Schema } from 'effect';

import { RequestError } from '#internal/AppRpcClient.ts';

import { CreateRoom } from './Room.ts';

export const CreateRoomMessage = UiSchema.TaggedEnum({
  UpdatedTitle: { value: Schema.String },
  SubmittedForm: {},
  SucceededCreateRoom: { roomId: RoomId },
  FailedCreateRoom: { error: RequestError },
});

export const CreateRoomEvents = UiSchema.TaggedEnum({
  CreatedRoom: { roomId: RoomId },
});

const Submission = UiSchema.TaggedEnum({
  Idle: {},
  Saving: {},
  Failed: { error: RequestError },
});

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
    model.submission._tag === 'Saving' ? { ...model, submission: Submission.Idle() } : model,
}).logic({
  init: () => ({ title: '', submission: Submission.Idle() }),
  update: {
    UpdatedTitle: ($, { value }) =>
      $.model.submission._tag === 'Saving'
        ? $.model
        : $.evolve({ title: () => value, submission: () => Submission.Idle() }),
    SubmittedForm: ($) => {
      const title = $.model.title.trim();
      return title === '' || $.model.submission._tag === 'Saving'
        ? $.model
        : $.evolve({ submission: () => Submission.Saving() }).run(createRoom(title));
    },
    SucceededCreateRoom: ($, { roomId }) => $.emit(CreateRoomEvents.CreatedRoom({ roomId })),
    FailedCreateRoom: ($, { error }) =>
      $.evolve({ submission: () => Submission.Failed({ error }) }),
  },
  head: () => [Head.title('New room')],
});

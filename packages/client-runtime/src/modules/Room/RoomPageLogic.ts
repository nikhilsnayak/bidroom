import { BidderName, RoomId } from '@bidroom/contracts/modules/Room';
import { Command, Component, Head, UiSchema, Validation } from '@effect/ui';
import { Option, Schema } from 'effect';

import { GetRoom, JoinRoom, JoinRoomFailure } from './Room.ts';

const NameInput = Schema.Trim.pipe(Schema.decodeTo(BidderName));

export const JoinForm = Validation.make({
  name: {
    required: 'Enter your name',
    isEmpty: (value) => value.trim() === '',
    rules: [Validation.Rule.fromSchema(NameInput, 'Use at most 40 characters')],
  },
});

const decodeName = Schema.decodeOption(NameInput);

export const RoomPageMessage = UiSchema.TaggedEnum({
  UpdatedName: { value: Schema.String },
  SubmittedJoin: {},
  SucceededJoin: {},
  FailedJoin: { error: JoinRoomFailure },
});

const Joining = UiSchema.TaggedEnum({
  Idle: {},
  Saving: {},
  Failed: { error: JoinRoomFailure },
});
type Joining = typeof Joining.Type;

export const isJoining = (joining: Joining) => joining._tag === 'Saving';

const RoomPageModel = Schema.Struct({ form: JoinForm.State, joining: Joining });

const joinRoom = (roomId: RoomId, name: string) =>
  JoinRoom.make({ roomId, name }).pipe(
    Command.match({
      onSuccess: () => RoomPageMessage.SucceededJoin(),
      onFailure: (error) => RoomPageMessage.FailedJoin({ error }),
    }),
  );

export const RoomPageLogic = Component.define({
  name: 'RoomPage',
  props: Schema.Struct({ roomId: RoomId }),
  model: RoomPageModel,
  message: RoomPageMessage,
  queries: { room: { query: GetRoom, args: ({ props }) => ({ roomId: props.roomId }) } },
  restore: (model) => (isJoining(model.joining) ? { ...model, joining: Joining.Idle() } : model),
}).logic({
  init: () => ({ form: JoinForm.init({ name: '' }), joining: Joining.Idle() }),
  update: {
    UpdatedName: ($, { value }) =>
      isJoining($.model.joining)
        ? $.model
        : $.evolve({
            form: (form) => JoinForm.change(form, 'name', value),
            joining: () => Joining.Idle(),
          }),
    SubmittedJoin: ($) => {
      if (isJoining($.model.joining)) {
        return $.model;
      }
      const form = JoinForm.submit($.model.form);
      return Option.match(
        JoinForm.validate(form).value.pipe(Option.flatMap(({ name }) => decodeName(name))),
        {
          onNone: () => $.evolve({ form: () => form }),
          onSome: (name) =>
            $.evolve({ form: () => form, joining: () => Joining.Saving() }).run(
              joinRoom($.props.roomId, name),
            ),
        },
      );
    },
    SucceededJoin: ($) => $.evolve({ joining: () => Joining.Idle() }),
    FailedJoin: ($, { error }) => {
      if (!isJoining($.model.joining)) {
        return $.model;
      }
      return error._tag === 'BidderNameTaken'
        ? $.evolve({
            form: (form) =>
              JoinForm.reject(form, { name: ['Someone in this room already has that name'] }),
            joining: () => Joining.Idle(),
          })
        : $.evolve({ joining: () => Joining.Failed({ error }) });
    },
  },
  head: () => [Head.title('Room')],
});

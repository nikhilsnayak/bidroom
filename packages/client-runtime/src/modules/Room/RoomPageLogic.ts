import { RoomId } from '@bidroom/contracts/modules/Room';
import { Component, Head } from '@effect/ui';
import { Schema } from 'effect';

import { GetRoom } from './Room.ts';

export const RoomPageLogic = Component.define({
  name: 'RoomPage',
  props: Schema.Struct({ roomId: RoomId }),
  model: Schema.Null,
  message: Schema.Never,
  queries: { room: { query: GetRoom, args: ({ props }) => ({ roomId: props.roomId }) } },
}).logic({
  init: () => null,
  update: {},
  head: () => [Head.title('Room')],
});

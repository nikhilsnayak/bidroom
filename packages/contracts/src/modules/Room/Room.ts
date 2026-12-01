import { Schema } from 'effect';
import { Rpc, RpcGroup } from 'effect/rpc';

import { SessionMiddleware } from '#modules/Session/Session.ts';

export const RoomId = Schema.String.check(Schema.isUUID()).pipe(Schema.brand('RoomId'));
export type RoomId = typeof RoomId.Type;

export const RoomTitle = Schema.String.check(Schema.isTrimmed(), Schema.isNonEmpty());

export class RoomNotFound extends Schema.TaggedError<
  RoomNotFound,
  { readonly brand: unique symbol }
>()('RoomNotFound', {}) {}

export const RoomRpcs = RpcGroup.make(
  Rpc.make('Room.Create', { payload: { title: RoomTitle }, success: RoomId }),
  Rpc.make('Room.Get', { payload: { roomId: RoomId }, success: RoomTitle, error: RoomNotFound }),
).middleware(SessionMiddleware);

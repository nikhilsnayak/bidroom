import { Schema } from 'effect';
import { Rpc, RpcGroup } from 'effect/rpc';

import { SessionMiddleware } from '#modules/Session/Session.ts';

export const RoomId = Schema.String.check(Schema.isPattern(/^[A-Za-z0-9_-]{22}$/)).pipe(
  Schema.brand('RoomId'),
);
export type RoomId = typeof RoomId.Type;

export const RoomTitle = Schema.String.check(Schema.isTrimmed(), Schema.isNonEmpty());

export class RoomNotFound extends Schema.TaggedError<
  RoomNotFound,
  { readonly brand: unique symbol }
>()('RoomNotFound', {}) {}

export class RoomIdTaken extends Schema.TaggedError<
  RoomIdTaken,
  { readonly brand: unique symbol }
>()('RoomIdTaken', {}) {}

export const RoomRpcs = RpcGroup.make(
  Rpc.make('Room.Get', { payload: { roomId: RoomId }, success: RoomTitle, error: RoomNotFound }),
  Rpc.make('Room.Create', { payload: { roomId: RoomId, title: RoomTitle }, error: RoomIdTaken }),
).middleware(SessionMiddleware);

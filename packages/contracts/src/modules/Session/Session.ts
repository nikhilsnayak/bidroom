import { Context, type Effect, type Option, Schema } from 'effect';
import { Rpc, RpcGroup, RpcMiddleware } from 'effect/rpc';

export const SessionId = Schema.String.check(Schema.isPattern(/^[A-Za-z0-9_-]{43}$/)).pipe(
  Schema.brand('SessionId'),
);
export type SessionId = typeof SessionId.Type;

export class UnknownClient extends Schema.TaggedError<
  UnknownClient,
  { readonly brand: unique symbol }
>()('UnknownClient', {}) {}

export class CurrentSession extends Context.Service<CurrentSession, Option.Option<SessionId>>()(
  '@bidroom/contracts/Session/CurrentSession',
) {}

export class CurrentSessionTransport extends Context.Service<
  CurrentSessionTransport,
  { readonly signIn: (sessionId: SessionId) => Effect.Effect<void> }
>()('@bidroom/contracts/Session/CurrentSessionTransport') {}

export class SessionMiddleware extends RpcMiddleware.Service<
  SessionMiddleware,
  { provides: CurrentSession | CurrentSessionTransport }
>()('@bidroom/contracts/Session/SessionMiddleware', { error: UnknownClient }) {}

export const SessionRpcs = RpcGroup.make(Rpc.make('Session.Ensure')).middleware(SessionMiddleware);

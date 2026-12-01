import { Context, Schema } from 'effect';
import { RpcMiddleware } from 'effect/rpc';

export const SessionId = Schema.String.check(Schema.isPattern(/^[A-Za-z0-9_-]{43}$/)).pipe(
  Schema.brand('SessionId'),
);
export type SessionId = typeof SessionId.Type;

export class UnknownClient extends Schema.TaggedError<
  UnknownClient,
  { readonly brand: unique symbol }
>()('UnknownClient', {}) {}

export class CurrentSession extends Context.Service<CurrentSession, SessionId>()(
  '@bidroom/contracts/Session/CurrentSession',
) {}

export class SessionMiddleware extends RpcMiddleware.Service<
  SessionMiddleware,
  { provides: CurrentSession }
>()('@bidroom/contracts/Session/SessionMiddleware', { error: UnknownClient }) {}

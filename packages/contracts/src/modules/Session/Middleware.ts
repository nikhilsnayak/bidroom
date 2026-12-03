import { Context } from 'effect';
import { RpcMiddleware } from 'effect/rpc';

import { UnknownClient } from './Errors.ts';
import { SessionId } from './Schemas.ts';

export class CurrentSession extends Context.Service<CurrentSession, SessionId>()(
  '@sellmylot/contracts/Session/CurrentSession',
) {}

export class SessionMiddleware extends RpcMiddleware.Service<
  SessionMiddleware,
  { provides: CurrentSession }
>()('@sellmylot/contracts/Session/SessionMiddleware', { error: UnknownClient }) {}

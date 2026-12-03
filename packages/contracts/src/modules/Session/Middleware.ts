import { Context } from 'effect';
import { RpcMiddleware } from 'effect/rpc';

import { UnknownClient } from './Errors.ts';
import { SessionDigest } from './Schemas.ts';

export class CurrentSession extends Context.Service<CurrentSession, SessionDigest>()(
  '@sellmylot/contracts/Session/CurrentSession',
) {}

export class SessionMiddleware extends RpcMiddleware.Service<
  SessionMiddleware,
  { provides: CurrentSession }
>()('@sellmylot/contracts/Session/SessionMiddleware', { error: UnknownClient }) {}

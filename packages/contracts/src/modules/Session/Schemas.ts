import { Schema } from 'effect';

export const SessionId = Schema.String.check(Schema.isPattern(/^[A-Za-z0-9_-]{43}$/)).pipe(
  Schema.brand('SessionId'),
);
export type SessionId = typeof SessionId.Type;

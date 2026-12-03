import { Schema } from 'effect';

const Base64Url256 = Schema.String.check(Schema.isPattern(/^[A-Za-z0-9_-]{43}$/));

export const SessionId = Base64Url256.pipe(Schema.brand('SessionId'));
export type SessionId = typeof SessionId.Type;

export const SessionDigest = Base64Url256.pipe(Schema.brand('SessionDigest'));
export type SessionDigest = typeof SessionDigest.Type;

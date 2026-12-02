import { Schema } from 'effect';

export class UnknownClient extends Schema.TaggedError<
  UnknownClient,
  { readonly brand: unique symbol }
>()('UnknownClient', {}) {}

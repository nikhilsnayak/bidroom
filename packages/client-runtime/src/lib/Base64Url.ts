import { Schema } from 'effect';

export const encodeBase64Url = Schema.encodeSync(Schema.Uint8ArrayFromBase64Url);

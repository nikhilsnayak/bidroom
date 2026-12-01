import {
  CurrentSession,
  CurrentSessionTransport,
  SessionId,
  SessionRpcs,
} from '@bidroom/contracts/modules/Session';
import { Effect, Option, Schema } from 'effect';
import { SecureRandom } from 'effect/crypto';

const encodeBase64Url = Schema.encodeSync(Schema.Uint8ArrayFromBase64Url);
const decodeSessionId = Schema.decodeSync(SessionId);

export const SessionHandlersLayer = SessionRpcs.toLayer(
  Effect.gen(function* () {
    const random = yield* SecureRandom.SecureRandom;

    return SessionRpcs.of({
      'Session.Ensure': Effect.fnUntraced(function* () {
        const current = yield* CurrentSession;
        const transport = yield* CurrentSessionTransport;

        if (Option.isSome(current)) {
          return yield* transport.signIn(current.value);
        }

        const bytes = yield* random.randomBytes(32);
        yield* transport.signIn(decodeSessionId(encodeBase64Url(bytes)));
      }),
    });
  }),
);

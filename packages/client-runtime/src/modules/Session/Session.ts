import { Effect, Layer } from 'effect';

import { AppRpcClient, withRequestPolicy } from '#internal/AppRpcClient.ts';

export const SessionLayer = Layer.effectDiscard(
  Effect.gen(function* () {
    const client = yield* AppRpcClient;
    yield* client['Session.Ensure']().pipe(
      withRequestPolicy,
      Effect.catch((error) => Effect.logWarning('Could not establish a session.', error)),
      Effect.forkScoped,
    );
  }),
);

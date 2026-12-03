import { UnknownClient } from '@sellmylot/contracts/modules/Session/Errors';
import { CurrentSession, SessionMiddleware } from '@sellmylot/contracts/modules/Session/Middleware';
import { SessionId } from '@sellmylot/contracts/modules/Session/Schemas';
import { Duration, Effect, Layer, Option, Schema } from 'effect';
import { SecureRandom } from 'effect/crypto';
import { HttpEffect, HttpServerRequest, HttpServerResponse } from 'effect/http';

export const webOrigins: ReadonlyArray<string> = ['http://localhost:5173'];

export const sessionCookieName = '__Host-session';
export const sessionMaxAge = Duration.days(30);

const encodeBase64Url = Schema.encodeSync(Schema.Uint8ArrayFromBase64Url);
const decodeSessionId = Schema.decodeUnknownOption(SessionId);

const setSessionCookie = (sessionId: SessionId) =>
  HttpEffect.appendPreResponseHandler((_request, response) =>
    HttpServerResponse.setCookie(response, sessionCookieName, sessionId, {
      httpOnly: true,
      secure: true,
      sameSite: 'lax',
      path: '/',
      maxAge: sessionMaxAge,
    }).pipe(Effect.orDie),
  );

export const SessionMiddlewareLayer = Layer.effect(
  SessionMiddleware,
  Effect.gen(function* () {
    const random = yield* SecureRandom.SecureRandom;
    const newSessionId = random
      .randomBytes(32)
      .pipe(Effect.map((bytes) => SessionId.make(encodeBase64Url(bytes))));

    return SessionMiddleware.of(
      Effect.fnUntraced(function* (effect) {
        const request = yield* Effect.serviceOption(HttpServerRequest.HttpServerRequest);
        if (Option.isNone(request)) {
          return yield* Effect.die(new Error('SessionMiddleware requires an HTTP request.'));
        }

        const origin = request.value.headers.origin;
        if (origin === undefined || !webOrigins.includes(origin)) {
          return yield* new UnknownClient();
        }

        const sessionId = yield* Option.match(
          decodeSessionId(request.value.cookies[sessionCookieName]),
          { onNone: () => newSessionId, onSome: Effect.succeed },
        );
        yield* setSessionCookie(sessionId).pipe(
          Effect.provideService(HttpServerRequest.HttpServerRequest, request.value),
        );

        return yield* effect.pipe(Effect.provideService(CurrentSession, sessionId));
      }),
    );
  }),
);

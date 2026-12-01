import {
  CurrentSession,
  CurrentSessionTransport,
  SessionId,
  SessionMiddleware,
  UnknownClient,
} from '@bidroom/contracts/modules/Session';
import { Duration, Effect, Layer, Option, Schema } from 'effect';
import { HttpEffect, HttpServerRequest, HttpServerResponse } from 'effect/http';

export const webOrigins: ReadonlyArray<string> = ['http://localhost:5173'];

export const sessionCookieName = '__Host-session';
export const sessionMaxAge = Duration.days(30);

const decodeSessionId = Schema.decodeUnknownOption(SessionId);

const cookieTransport = (request: HttpServerRequest.HttpServerRequest) =>
  CurrentSessionTransport.of({
    signIn: (sessionId) =>
      HttpEffect.appendPreResponseHandler((_request, response) =>
        HttpServerResponse.setCookie(response, sessionCookieName, sessionId, {
          httpOnly: true,
          secure: true,
          sameSite: 'lax',
          path: '/',
          maxAge: sessionMaxAge,
        }).pipe(Effect.orDie),
      ).pipe(Effect.provideService(HttpServerRequest.HttpServerRequest, request)),
  });

export const SessionMiddlewareLayer = Layer.succeed(
  SessionMiddleware,
  SessionMiddleware.of(
    Effect.fnUntraced(function* (effect) {
      const request = yield* Effect.serviceOption(HttpServerRequest.HttpServerRequest);
      if (Option.isNone(request)) {
        return yield* Effect.die(new Error('SessionMiddleware requires an HTTP request.'));
      }

      const origin = request.value.headers.origin;
      if (origin === undefined || !webOrigins.includes(origin)) {
        return yield* new UnknownClient();
      }

      const session = decodeSessionId(request.value.cookies[sessionCookieName]);

      return yield* effect.pipe(
        Effect.provideService(CurrentSessionTransport, cookieTransport(request.value)),
        Effect.provideService(CurrentSession, session),
      );
    }),
  ),
);

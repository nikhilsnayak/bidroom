import { assert, describe, it } from '@effect/vitest';
import { Effect, Layer } from 'effect';
import { TestRunner } from 'effect/cluster';
import { HttpEffect } from 'effect/http';

import { HttpApp } from '#internal/Rpc.ts';
import { sessionCookieName } from '#modules/Session/SessionMiddleware.ts';

const webOrigin = 'http://localhost:5173';

const ensureBody = `${JSON.stringify({
  _tag: 'Request',
  id: '1',
  tag: 'Session.Ensure',
  payload: null,
  headers: [],
})}\n`;

const callEnsure = (headers: Record<string, string>) =>
  Effect.gen(function* () {
    const app = yield* HttpApp;
    const handler = HttpEffect.toWebHandler(app);
    const web = yield* Effect.promise(() =>
      handler(
        new Request('http://localhost:1337/rpc', {
          method: 'POST',
          headers: { 'content-type': 'application/ndjson', ...headers },
          body: ensureBody,
        }),
      ),
    );
    const body = yield* Effect.promise(() => web.text());
    return { setCookie: web.headers.get('set-cookie'), body };
  });

const sessionFrom = (setCookie: string | null) => {
  assert.isNotNull(setCookie);
  const match = new RegExp(`^${sessionCookieName}=([^;]+)`).exec(setCookie ?? '');
  assert.isNotNull(match);
  return match?.[1] ?? '';
};

const TestLayer = HttpApp.layer.pipe(Layer.provide(TestRunner.layer));

describe('Session.Ensure', () => {
  it.effect('issues an HttpOnly session cookie to the web app', () =>
    Effect.gen(function* () {
      const { setCookie } = yield* callEnsure({ origin: webOrigin });
      const sessionId = sessionFrom(setCookie);
      assert.strictEqual(sessionId.length, 43);
      assert.include(setCookie, 'HttpOnly');
      assert.include(setCookie, 'Secure');
      assert.include(setCookie, 'SameSite=Lax');
      assert.include(setCookie, 'Path=/');
    }).pipe(Effect.provide(TestLayer)),
  );

  it.effect('keeps an existing session', () =>
    Effect.gen(function* () {
      const first = yield* callEnsure({ origin: webOrigin });
      const sessionId = sessionFrom(first.setCookie);
      const second = yield* callEnsure({
        origin: webOrigin,
        cookie: `${sessionCookieName}=${sessionId}`,
      });
      assert.strictEqual(sessionFrom(second.setCookie), sessionId);
    }).pipe(Effect.provide(TestLayer)),
  );

  it.effect('replaces a malformed session cookie', () =>
    Effect.gen(function* () {
      const { setCookie } = yield* callEnsure({
        origin: webOrigin,
        cookie: `${sessionCookieName}=forged`,
      });
      assert.notStrictEqual(sessionFrom(setCookie), 'forged');
    }).pipe(Effect.provide(TestLayer)),
  );

  it.effect('rejects an unknown origin without a cookie', () =>
    Effect.gen(function* () {
      const { setCookie, body } = yield* callEnsure({ origin: 'https://evil.example' });
      assert.isNull(setCookie);
      assert.include(body, 'UnknownClient');
    }).pipe(Effect.provide(TestLayer)),
  );
});

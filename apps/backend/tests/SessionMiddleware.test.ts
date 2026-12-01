import * as CloudflareCluster from '@effect/platform-cloudflare/CloudflareCluster';
import { SqliteClient } from '@effect/sql-sqlite-node';
import { assert, describe, it } from '@effect/vitest';
import { Effect, Layer } from 'effect';
import { TestRunner } from 'effect/cluster';
import { HttpEffect } from 'effect/http';
import { SqlClient } from 'effect/sql';

import { HttpApp } from '#internal/Rpc.ts';
import { AuctionRoomLayer } from '#modules/AuctionRoom/AuctionRoom.ts';
import { sessionCookieName } from '#modules/Session/SessionMiddleware.ts';

const webOrigin = 'http://localhost:5173';

const callRpc = (tag: string, payload: unknown, headers: Record<string, string>) =>
  Effect.gen(function* () {
    const app = yield* HttpApp;
    const handler = HttpEffect.toWebHandler(app);
    const web = yield* Effect.promise(() =>
      handler(
        new Request('http://localhost:1337/rpc', {
          method: 'POST',
          headers: { 'content-type': 'application/ndjson', ...headers },
          body: `${JSON.stringify({ _tag: 'Request', id: '1', tag, payload, headers: [] })}\n`,
        }),
      ),
    );
    const body = yield* Effect.promise(() => web.text());
    return { setCookie: web.headers.get('set-cookie'), body };
  });

const callGet = (headers: Record<string, string>) =>
  callRpc('Room.Get', { roomId: 'r'.repeat(22) }, headers);

const sessionFrom = (setCookie: string | null) => {
  assert.isNotNull(setCookie);
  const match = new RegExp(`^${sessionCookieName}=([^;]+)`).exec(setCookie ?? '');
  assert.isNotNull(match);
  return match?.[1] ?? '';
};

const RoomSqlite = Layer.effect(CloudflareCluster.DurableObjectSqlClient, SqlClient.SqlClient).pipe(
  Layer.provide(SqliteClient.layer({ filename: ':memory:' })),
);

const TestLayer = Layer.merge(HttpApp.layer, AuctionRoomLayer).pipe(
  Layer.provide(TestRunner.layer),
  Layer.provide(RoomSqlite),
);

describe('SessionMiddleware', () => {
  it.effect('issues an HttpOnly session cookie on the first request', () =>
    Effect.gen(function* () {
      const { setCookie } = yield* callGet({ origin: webOrigin });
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
      const first = yield* callGet({ origin: webOrigin });
      const sessionId = sessionFrom(first.setCookie);
      const second = yield* callGet({
        origin: webOrigin,
        cookie: `${sessionCookieName}=${sessionId}`,
      });
      assert.strictEqual(sessionFrom(second.setCookie), sessionId);
    }).pipe(Effect.provide(TestLayer)),
  );

  it.effect('replaces a malformed session cookie', () =>
    Effect.gen(function* () {
      const { setCookie } = yield* callGet({
        origin: webOrigin,
        cookie: `${sessionCookieName}=forged`,
      });
      assert.notStrictEqual(sessionFrom(setCookie), 'forged');
    }).pipe(Effect.provide(TestLayer)),
  );

  it.effect('rejects an unknown origin without a cookie', () =>
    Effect.gen(function* () {
      const { setCookie, body } = yield* callGet({ origin: 'https://evil.example' });
      assert.isNull(setCookie);
      assert.include(body, 'UnknownClient');
    }).pipe(Effect.provide(TestLayer)),
  );
});

describe('Room.Create', () => {
  const roomId = 'c'.repeat(22);

  it.effect('makes the caller the host and accepts their retry', () =>
    Effect.gen(function* () {
      const first = yield* callRpc('Room.Create', { roomId, title: 'Lamp' }, { origin: webOrigin });
      const cookie = `${sessionCookieName}=${sessionFrom(first.setCookie)}`;
      const retry = yield* callRpc(
        'Room.Create',
        { roomId, title: 'Lamp' },
        { origin: webOrigin, cookie },
      );
      const read = yield* callRpc('Room.Get', { roomId }, { origin: webOrigin, cookie });

      assert.include(first.body, '"Success"');
      assert.include(retry.body, '"Success"');
      assert.include(read.body, 'Lamp');
    }).pipe(Effect.provide(TestLayer)),
  );

  it.effect('rejects the same room ID from another session', () =>
    Effect.gen(function* () {
      yield* callRpc('Room.Create', { roomId, title: 'Lamp' }, { origin: webOrigin });
      const other = yield* callRpc('Room.Create', { roomId, title: 'Lamp' }, { origin: webOrigin });

      assert.include(other.body, 'RoomIdTaken');
    }).pipe(Effect.provide(TestLayer)),
  );
});

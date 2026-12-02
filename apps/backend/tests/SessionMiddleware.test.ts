import * as CloudflareCluster from '@effect/platform-cloudflare/CloudflareCluster';
import { SqliteClient } from '@effect/sql-sqlite-node';
import { assert, describe, it } from '@effect/vitest';
import { Effect, Layer } from 'effect';
import { TestRunner } from 'effect/cluster';
import { HttpEffect } from 'effect/http';
import { SqlClient } from 'effect/sql';

import { HttpApp } from '#internal/AppLayer.ts';
import { snakeCaseColumns } from '#internal/lib/db/ColumnNames.ts';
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

const callStart = (headers: Record<string, string>) =>
  callRpc('Room.Start', { roomId: 'r'.repeat(22) }, headers);

const sessionFrom = (setCookie: string | null) => {
  assert.isNotNull(setCookie);
  const match = new RegExp(`^${sessionCookieName}=([^;]+)`).exec(setCookie ?? '');
  assert.isNotNull(match);
  return match?.[1] ?? '';
};

const RoomSqlite = Layer.effect(CloudflareCluster.DurableObjectSqlClient, SqlClient.SqlClient).pipe(
  Layer.provide(SqliteClient.layer({ filename: ':memory:', ...snakeCaseColumns })),
);

const TestLayer = Layer.merge(HttpApp.layer, AuctionRoomLayer).pipe(
  Layer.provide(TestRunner.layer),
  Layer.provide(RoomSqlite),
);

describe('SessionMiddleware', () => {
  it.effect('issues an HttpOnly session cookie on the first request', () =>
    Effect.gen(function* () {
      const { setCookie } = yield* callStart({ origin: webOrigin });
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
      const first = yield* callStart({ origin: webOrigin });
      const sessionId = sessionFrom(first.setCookie);
      const second = yield* callStart({
        origin: webOrigin,
        cookie: `${sessionCookieName}=${sessionId}`,
      });
      assert.strictEqual(sessionFrom(second.setCookie), sessionId);
    }).pipe(Effect.provide(TestLayer)),
  );

  it.effect('replaces a malformed session cookie', () =>
    Effect.gen(function* () {
      const { setCookie } = yield* callStart({
        origin: webOrigin,
        cookie: `${sessionCookieName}=forged`,
      });
      assert.notStrictEqual(sessionFrom(setCookie), 'forged');
    }).pipe(Effect.provide(TestLayer)),
  );

  it.effect('rejects an unknown origin without a cookie', () =>
    Effect.gen(function* () {
      const { setCookie, body } = yield* callStart({ origin: 'https://evil.example' });
      assert.isNull(setCookie);
      assert.include(body, 'UnknownClient');
    }).pipe(Effect.provide(TestLayer)),
  );
});

describe('Waiting room over HTTP', () => {
  const roomId = 'c'.repeat(22);
  const room = { title: 'Lamp', terms: { startingPrice: 100, minimumRaise: 10, duration: 'PT5M' } };

  const signIn = Effect.gen(function* () {
    const { setCookie } = yield* callStart({ origin: webOrigin });
    return { origin: webOrigin, cookie: `${sessionCookieName}=${sessionFrom(setCookie)}` };
  });

  const roleIn = (body: string) => /"role":\{"_tag":"(\w+)"/.exec(body)?.[1];

  it.effect('lets the host retry Create and rejects the room ID from anyone else', () =>
    Effect.gen(function* () {
      const host = yield* signIn;
      const first = yield* callRpc('Room.Create', { roomId, ...room }, host);
      const retry = yield* callRpc('Room.Create', { roomId, ...room }, host);
      const stranger = yield* signIn;
      const other = yield* callRpc('Room.Create', { roomId, ...room }, stranger);

      assert.strictEqual(roleIn(first.body), 'Host');
      assert.strictEqual(roleIn(retry.body), 'Host');
      assert.include(other.body, 'RoomIdTaken');
    }).pipe(Effect.provide(TestLayer)),
  );

  it.effect('shows each caller their own role as two guests join and the host starts', () =>
    Effect.gen(function* () {
      const host = yield* signIn;
      const asha = yield* signIn;
      const ravi = yield* signIn;
      yield* callRpc('Room.Create', { roomId, ...room }, host);

      const seenByAsha = yield* callRpc('Room.Join', { roomId, name: 'Asha' }, asha);
      yield* callRpc('Room.Join', { roomId, name: 'Ravi' }, ravi);
      const seenByHost = yield* callRpc('Room.Start', { roomId }, host);

      assert.strictEqual(roleIn(seenByHost.body), 'Host');
      assert.include(seenByHost.body, '"_tag":"Open"');
      assert.strictEqual(roleIn(seenByAsha.body), 'Bidder');
      assert.include(seenByHost.body, '"name":"Asha"');
      assert.include(seenByHost.body, '"name":"Ravi"');
      assert.notInclude(seenByHost.body, asha.cookie.slice(sessionCookieName.length + 1));
    }).pipe(Effect.provide(TestLayer)),
  );
});

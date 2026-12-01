import { RoomIdTaken, RoomNotFound } from '@bidroom/contracts/modules/Room';
import { SessionId } from '@bidroom/contracts/modules/Session';
import * as CloudflareCluster from '@effect/platform-cloudflare/CloudflareCluster';
import { SqliteClient } from '@effect/sql-sqlite-node';
import { assert, describe, it } from '@effect/vitest';
import { Effect, Layer } from 'effect';
import { Entity, ShardingConfig } from 'effect/cluster';
import { SqlClient } from 'effect/sql';

import { AuctionRoom, AuctionRoomLayer } from '#modules/AuctionRoom/AuctionRoom.ts';

const host = SessionId.make('h'.repeat(43));
const otherHost = SessionId.make('o'.repeat(43));

const startRoom = Effect.gen(function* () {
  const roomClient = yield* Entity.makeTestClient(AuctionRoom, AuctionRoomLayer);
  return yield* roomClient('room-a');
});

const RoomSqlite = Layer.effect(CloudflareCluster.DurableObjectSqlClient, SqlClient.SqlClient).pipe(
  Layer.provide(SqliteClient.layer({ filename: ':memory:' })),
);

const TestLayer = Layer.mergeAll(RoomSqlite, ShardingConfig.layer());

describe('AuctionRoom', () => {
  it.effect('has no room before Create', () =>
    Effect.gen(function* () {
      const room = yield* startRoom;
      const error = yield* Effect.flip(room.Get());
      assert.instanceOf(error, RoomNotFound);
    }).pipe(Effect.provide(TestLayer)),
  );

  it.effect('remembers the title after the room restarts', () =>
    Effect.gen(function* () {
      const room = yield* startRoom;
      yield* room.Create({ title: 'Lamp', host });

      const restarted = yield* startRoom;
      const title = yield* restarted.Get();

      assert.strictEqual(title, 'Lamp');
    }).pipe(Effect.provide(TestLayer)),
  );

  it.effect('accepts a repeated Create with the same terms', () =>
    Effect.gen(function* () {
      const room = yield* startRoom;
      yield* room.Create({ title: 'Lamp', host });
      yield* room.Create({ title: 'Lamp', host });

      const title = yield* room.Get();

      assert.strictEqual(title, 'Lamp');
    }).pipe(Effect.provide(TestLayer)),
  );

  it.effect('rejects a repeated Create with a different title', () =>
    Effect.gen(function* () {
      const room = yield* startRoom;
      yield* room.Create({ title: 'Lamp', host });
      const error = yield* Effect.flip(room.Create({ title: 'Chair', host }));

      const title = yield* room.Get();

      assert.instanceOf(error, RoomIdTaken);
      assert.strictEqual(title, 'Lamp');
    }).pipe(Effect.provide(TestLayer)),
  );

  it.effect('rejects a repeated Create from another host', () =>
    Effect.gen(function* () {
      const room = yield* startRoom;
      yield* room.Create({ title: 'Lamp', host });
      const error = yield* Effect.flip(room.Create({ title: 'Lamp', host: otherHost }));

      assert.instanceOf(error, RoomIdTaken);
    }).pipe(Effect.provide(TestLayer)),
  );
});

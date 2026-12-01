import { RoomNotFound } from '@bidroom/contracts/modules/Room';
import * as CloudflareCluster from '@effect/platform-cloudflare/CloudflareCluster';
import { SqliteClient } from '@effect/sql-sqlite-node';
import { assert, describe, it } from '@effect/vitest';
import { Effect, Layer } from 'effect';
import { Entity, ShardingConfig } from 'effect/cluster';
import { SqlClient } from 'effect/sql';

import { AuctionRoom, AuctionRoomLayer } from '#modules/AuctionRoom/AuctionRoom.ts';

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
      yield* room.Create({ title: 'Lamp' });

      const restarted = yield* startRoom;
      const title = yield* restarted.Get();

      assert.strictEqual(title, 'Lamp');
    }).pipe(Effect.provide(TestLayer)),
  );

  it.effect('keeps the first title when Create repeats', () =>
    Effect.gen(function* () {
      const room = yield* startRoom;
      yield* room.Create({ title: 'Lamp' });
      yield* room.Create({ title: 'Chair' });

      const title = yield* room.Get();

      assert.strictEqual(title, 'Lamp');
    }).pipe(Effect.provide(TestLayer)),
  );
});

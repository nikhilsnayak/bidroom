import { RoomNotFound, RoomTitle } from '@bidroom/contracts/modules/Room';
import * as CloudflareCluster from '@effect/platform-cloudflare/CloudflareCluster';
import { Effect, Option, Schema } from 'effect';
import { Entity } from 'effect/cluster';
import { Rpc } from 'effect/rpc';
import { Migrator, SqlClient, SqlSchema } from 'effect/sql';

import { RoomMigrations } from './RoomMigrations.ts';

export const AuctionRoom = Entity.make('AuctionRoom', [
  Rpc.make('Create', { payload: { title: RoomTitle } }),
  Rpc.make('Get', { success: RoomTitle, error: RoomNotFound }),
]);

const migrate = Migrator.make({});

export const AuctionRoomLayer = AuctionRoom.toLayer(
  Effect.gen(function* () {
    const sql = yield* SqlClient.SqlClient;
    yield* migrate({ loader: RoomMigrations }).pipe(Effect.orDie);

    const findTitle = SqlSchema.findOneOption({
      Request: Schema.Void,
      Result: Schema.Struct({ title: RoomTitle }),
      execute: () => sql`SELECT title FROM room LIMIT 1`,
    });

    return AuctionRoom.of({
      Create: Effect.fn('AuctionRoom.Create')(function* ({ payload }) {
        const existing = yield* findTitle();
        if (Option.isNone(existing)) {
          yield* sql`INSERT INTO room (title) VALUES (${payload.title})`;
        }
      }, Effect.orDie),
      Get: Effect.fn('AuctionRoom.Get')(function* () {
        const existing = yield* findTitle().pipe(Effect.orDie);
        return yield* Option.match(existing, {
          onNone: () => new RoomNotFound(),
          onSome: ({ title }) => Effect.succeed(title),
        });
      }),
    });
  }).pipe(
    Effect.provideServiceEffect(
      SqlClient.SqlClient,
      CloudflareCluster.DurableObjectSqlClient.orDie,
    ),
  ),
);

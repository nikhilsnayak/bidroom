import { RoomIdTaken, RoomNotFound, RoomTitle } from '@bidroom/contracts/modules/Room';
import { SessionId } from '@bidroom/contracts/modules/Session';
import * as CloudflareCluster from '@effect/platform-cloudflare/CloudflareCluster';
import { Effect, Option, Schema } from 'effect';
import { Entity } from 'effect/cluster';
import { Rpc } from 'effect/rpc';
import { Migrator, SqlClient, SqlSchema } from 'effect/sql';

import { RoomMigrations } from './RoomMigrations.ts';

export const AuctionRoom = Entity.make('AuctionRoom', [
  Rpc.make('Create', {
    payload: { title: RoomTitle, host: SessionId },
    error: RoomIdTaken,
  }),
  Rpc.make('Get', { success: RoomTitle, error: RoomNotFound }),
]);

const migrate = Migrator.make({});

export const AuctionRoomLayer = AuctionRoom.toLayer(
  Effect.gen(function* () {
    const sql = yield* SqlClient.SqlClient;
    yield* migrate({ loader: RoomMigrations }).pipe(Effect.orDie);

    const findRoom = SqlSchema.findOneOption({
      Request: Schema.Void,
      Result: Schema.Struct({ title: RoomTitle, host_session_id: SessionId }),
      execute: () => sql`SELECT title, host_session_id FROM room LIMIT 1`,
    });

    return AuctionRoom.of({
      Create: Effect.fn('AuctionRoom.Create')(function* ({ payload: { title, host } }) {
        const existing = yield* findRoom().pipe(Effect.orDie);
        if (Option.isNone(existing)) {
          return yield* sql`INSERT INTO room (title, host_session_id) VALUES (${title}, ${host})`.pipe(
            Effect.asVoid,
            Effect.orDie,
          );
        }
        if (existing.value.title !== title || existing.value.host_session_id !== host) {
          return yield* new RoomIdTaken();
        }
      }),
      Get: Effect.fn('AuctionRoom.Get')(function* () {
        const existing = yield* findRoom().pipe(Effect.orDie);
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

import { Effect } from 'effect';
import { Migrator, SqlClient } from 'effect/sql';

export const RoomMigrations = Migrator.fromRecord({
  '0001_create_room': Effect.gen(function* () {
    const sql = yield* SqlClient.SqlClient;
    yield* sql`CREATE TABLE room (title TEXT NOT NULL, host_session_id TEXT NOT NULL)`;
  }),
});

import { Effect } from 'effect';
import { Migrator, SqlClient } from 'effect/sql';

export const Migrations = Migrator.fromRecord({
  '0001_create_auction': Effect.gen(function* () {
    const sql = yield* SqlClient.SqlClient;
    yield* sql`CREATE TABLE auction (
      title TEXT NOT NULL,
      starting_price INTEGER NOT NULL,
      minimum_raise INTEGER NOT NULL,
      duration TEXT NOT NULL,
      host_session_id TEXT NOT NULL
    )`;
    yield* sql`CREATE TABLE bidder (
      id INTEGER PRIMARY KEY,
      session_id TEXT NOT NULL UNIQUE,
      name TEXT NOT NULL
    )`;
  }),
  '0002_add_deadline': Effect.gen(function* () {
    const sql = yield* SqlClient.SqlClient;
    yield* sql`ALTER TABLE auction ADD COLUMN deadline INTEGER`;
  }),
  '0003_add_bids': Effect.gen(function* () {
    const sql = yield* SqlClient.SqlClient;
    yield* sql`CREATE TABLE bid (
      seq INTEGER PRIMARY KEY,
      id TEXT NOT NULL UNIQUE,
      bidder_id INTEGER NOT NULL REFERENCES bidder (id),
      amount INTEGER NOT NULL,
      recorded_at INTEGER NOT NULL,
      rejection TEXT
    )`;
  }),
});

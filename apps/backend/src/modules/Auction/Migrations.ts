import { Effect } from 'effect';
import { Migrator, SqlClient } from 'effect/sql';

export const Migrations = Migrator.fromRecord({
  '0001_initial': Effect.gen(function* () {
    const sql = yield* SqlClient.SqlClient;
    yield* sql`CREATE TABLE auction (
      id INTEGER PRIMARY KEY CHECK (id = 1),
      title TEXT NOT NULL,
      starting_price INTEGER NOT NULL CHECK (starting_price > 0),
      minimum_raise INTEGER NOT NULL CHECK (minimum_raise > 0),
      duration TEXT NOT NULL,
      host TEXT NOT NULL,
      opened INTEGER
    )`;
    yield* sql`CREATE TABLE bidder (
      id INTEGER PRIMARY KEY,
      session TEXT NOT NULL UNIQUE,
      name TEXT NOT NULL
    )`;
    yield* sql`CREATE TABLE bid (
      seq INTEGER PRIMARY KEY,
      id TEXT NOT NULL UNIQUE,
      bidder_id INTEGER NOT NULL REFERENCES bidder (id),
      amount INTEGER NOT NULL CHECK (amount > 0),
      at INTEGER NOT NULL,
      rejection TEXT
    )`;
  }),
});

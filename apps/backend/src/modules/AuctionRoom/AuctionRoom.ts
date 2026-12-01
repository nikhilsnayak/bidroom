import {
  BidderId,
  BidderName,
  BidderNameTaken,
  HostCannotJoin,
  JoinRoomError,
  RoomId,
  RoomIdTaken,
  RoomNotFound,
  RoomRole,
  RoomTerms,
  RoomTitle,
  RoomView,
} from '@bidroom/contracts/modules/Room';
import { SessionId } from '@bidroom/contracts/modules/Session';
import * as CloudflareCluster from '@effect/platform-cloudflare/CloudflareCluster';
import { Effect, Option, Schema } from 'effect';
import { Entity } from 'effect/cluster';
import { Rpc } from 'effect/rpc';
import { Migrator, SqlClient, SqlSchema } from 'effect/sql';

import { RoomMigrations } from './RoomMigrations.ts';

export const AuctionRoom = Entity.make('AuctionRoom', [
  Rpc.make('Create', {
    payload: { title: RoomTitle, terms: RoomTerms, host: SessionId },
    success: RoomView,
    error: RoomIdTaken,
  }),
  Rpc.make('Get', { payload: { session: SessionId }, success: RoomView, error: RoomNotFound }),
  Rpc.make('Join', {
    payload: { session: SessionId, name: BidderName },
    success: RoomView,
    error: JoinRoomError,
  }),
]);

const StoredRoom = Schema.Struct({ title: RoomTitle, ...RoomTerms.fields, host: SessionId });
type StoredRoom = typeof StoredRoom.Type;

const StoredBidder = Schema.Struct({ id: BidderId, name: BidderName, session: SessionId });
type StoredBidder = typeof StoredBidder.Type;

const sameRoom = Schema.toEquivalence(StoredRoom);

const sameName = (a: string, b: string) => a.toLocaleLowerCase() === b.toLocaleLowerCase();

const roleOf = (
  room: StoredRoom,
  bidders: ReadonlyArray<StoredBidder>,
  session: SessionId,
): RoomRole => {
  if (room.host === session) {
    return RoomRole.cases.Host.make({});
  }
  const bidder = bidders.find((bidder) => bidder.session === session);
  return bidder === undefined
    ? RoomRole.cases.Guest.make({})
    : RoomRole.cases.Bidder.make({ bidderId: bidder.id });
};

const migrate = Migrator.make({});

export const AuctionRoomLayer = AuctionRoom.toLayer(
  Effect.gen(function* () {
    const sql = yield* SqlClient.SqlClient;
    const address = yield* Entity.CurrentAddress;
    const roomId = RoomId.make(address.entityId);
    yield* migrate({ loader: RoomMigrations }).pipe(Effect.orDie);

    const findRoom = SqlSchema.findOneOption({
      Request: Schema.Void,
      Result: StoredRoom,
      execute: () =>
        sql`SELECT title, starting_price AS "startingPrice", minimum_raise AS "minimumRaise",
          duration, host_session_id AS host FROM room LIMIT 1`,
    });

    const insertRoom = SqlSchema.void({
      Request: StoredRoom,
      execute: (room) =>
        sql`INSERT INTO room (title, starting_price, minimum_raise, duration, host_session_id)
          VALUES (${room.title}, ${room.startingPrice}, ${room.minimumRaise}, ${room.duration}, ${room.host})`,
    });

    const findBidders = SqlSchema.findAll({
      Request: Schema.Void,
      Result: StoredBidder,
      execute: () => sql`SELECT id, name, session_id AS session FROM bidder ORDER BY id`,
    });

    const insertBidder = SqlSchema.void({
      Request: StoredBidder.mapFields(({ session, name }) => ({ session, name })),
      execute: ({ session, name }) =>
        sql`INSERT INTO bidder (session_id, name) VALUES (${session}, ${name})`,
    });

    const requireRoom = findRoom().pipe(
      Effect.flatMap(Option.match({ onNone: () => new RoomNotFound(), onSome: Effect.succeed })),
    );

    const viewFor = (room: StoredRoom, session: SessionId) =>
      findBidders().pipe(
        Effect.map((bidders): RoomView => ({
          roomId,
          status: 'Waiting',
          title: room.title,
          terms: {
            startingPrice: room.startingPrice,
            minimumRaise: room.minimumRaise,
            duration: room.duration,
          },
          bidders: bidders.map(({ id, name }) => ({ id, name })),
          role: roleOf(room, bidders, session),
        })),
      );

    return AuctionRoom.of({
      Create: Effect.fn('AuctionRoom.Create')(
        function* ({ payload: { title, terms, host } }) {
          const room = { title, ...terms, host };
          const existing = yield* findRoom();
          if (Option.isNone(existing)) {
            yield* insertRoom(room);
          } else if (!sameRoom(existing.value, room)) {
            return yield* new RoomIdTaken();
          }
          return yield* viewFor(room, host);
        },
        Effect.catchTag(['SqlError', 'SchemaError'], Effect.die),
      ),
      Get: Effect.fn('AuctionRoom.Get')(
        function* ({ payload: { session } }) {
          const room = yield* requireRoom;
          return yield* viewFor(room, session);
        },
        Effect.catchTag(['SqlError', 'SchemaError'], Effect.die),
      ),
      Join: Effect.fn('AuctionRoom.Join')(
        function* ({ payload: { session, name } }) {
          const room = yield* requireRoom;
          if (room.host === session) {
            return yield* new HostCannotJoin();
          }
          const bidders = yield* findBidders();
          if (!bidders.some((bidder) => bidder.session === session)) {
            if (bidders.some((bidder) => sameName(bidder.name, name))) {
              return yield* new BidderNameTaken();
            }
            yield* insertBidder({ session, name });
          }
          return yield* viewFor(room, session);
        },
        Effect.catchTag(['SqlError', 'SchemaError'], Effect.die),
      ),
    });
  }).pipe(
    Effect.provideServiceEffect(
      SqlClient.SqlClient,
      CloudflareCluster.DurableObjectSqlClient.orDie,
    ),
  ),
);

import {
  Auction,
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
import { Effect, Option, Schema, Stream, SubscriptionRef } from 'effect';
import { Entity } from 'effect/cluster';
import { Rpc, RpcSchema } from 'effect/rpc';
import { Migrator, SqlClient, SqlSchema } from 'effect/sql';

import { RoomMigrations } from './RoomMigrations.ts';

export const AuctionRoom = Entity.make('AuctionRoom', [
  Rpc.make('Create', {
    payload: { title: RoomTitle, terms: RoomTerms, host: SessionId },
    success: RoomView,
    error: RoomIdTaken,
  }),
  Rpc.make('Watch', {
    payload: { session: SessionId },
    success: RpcSchema.Stream(RoomView, RoomNotFound),
  }),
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

const keepAlive = '25 seconds';

const termsOf = ({ startingPrice, minimumRaise, duration }: StoredRoom): RoomTerms => ({
  startingPrice,
  minimumRaise,
  duration,
});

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

    const load = Effect.all({ room: findRoom(), bidders: findBidders() }).pipe(
      Effect.map(({ room, bidders }) => Option.map(room, (room) => ({ room, bidders }))),
    );

    const initial = yield* Effect.orDie(load);
    const state = yield* SubscriptionRef.make(initial);
    const refresh = Effect.flatMap(load, (next) => SubscriptionRef.set(state, next));
    const currentState = SubscriptionRef.get(state).pipe(
      Effect.flatMap((current) => Effect.fromOption(current, () => new RoomNotFound())),
    );

    const viewFor = (session: SessionId) =>
      Effect.map(currentState, ({ room, bidders }): RoomView => ({
        roomId,
        title: room.title,
        terms: termsOf(room),
        bidders: bidders.map(({ id, name }) => ({ id, name })),
        role: roleOf(room, bidders, session),
        auction: Auction.cases.Waiting.make({}),
      }));

    return AuctionRoom.of({
      Create: Effect.fn('AuctionRoom.Create')(
        function* ({ payload: { title, terms, host } }) {
          const room = { title, ...terms, host };
          const existing = yield* SubscriptionRef.get(state);
          if (Option.isNone(existing)) {
            yield* insertRoom(room);
            yield* refresh;
          } else if (!sameRoom(existing.value.room, room)) {
            return yield* new RoomIdTaken();
          }
          return yield* viewFor(host);
        },
        Effect.catchTag(['SqlError', 'SchemaError', 'RoomNotFound'], Effect.die),
      ),
      Watch: ({ payload: { session } }) =>
        Rpc.fork(
          SubscriptionRef.changes(state).pipe(
            Stream.switchMap(() => Stream.tick(keepAlive)),
            Stream.mapEffect(() => viewFor(session)),
          ),
        ),
      Join: Effect.fn('AuctionRoom.Join')(
        function* ({ payload: { session, name } }) {
          const { room, bidders } = yield* currentState;
          if (room.host === session) {
            return yield* new HostCannotJoin();
          }
          if (!bidders.some((bidder) => bidder.session === session)) {
            if (bidders.some((bidder) => sameName(bidder.name, name))) {
              return yield* new BidderNameTaken();
            }
            yield* insertBidder({ session, name });
            yield* refresh;
          }
          return yield* viewFor(session);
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

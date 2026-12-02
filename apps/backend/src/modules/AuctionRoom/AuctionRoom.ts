import {
  AcceptedBid,
  AlreadyLeading,
  Auction,
  BidId,
  BidRejection,
  BidTooLow,
  BidderId,
  BidderName,
  BidderNameTaken,
  BiddingNotOpen,
  BidIdReused,
  HostCannotJoin,
  isLeader,
  JoinRoomError,
  minimumBid,
  NotABidder,
  OnlyHostCanStart,
  PlaceBidError,
  RoomId,
  RoomIdTaken,
  RoomNotFound,
  RoomRole,
  RoomTerms,
  RoomTitle,
  RoomView,
  Rupees,
  StartAuctionError,
} from '@bidroom/contracts/modules/Room';
import { SessionId } from '@bidroom/contracts/modules/Session';
import * as CloudflareCluster from '@effect/platform-cloudflare/CloudflareCluster';
import { DateTime, Effect, Option, Schema, Stream, SubscriptionRef } from 'effect';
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
  Rpc.make('Start', {
    payload: { session: SessionId },
    success: RoomView,
    error: StartAuctionError,
  }),
  Rpc.make('Bid', {
    payload: { session: SessionId, bidId: BidId, amount: Rupees },
    success: RoomView,
    error: PlaceBidError,
  }),
]);

const StoredRoom = Schema.Struct({ title: RoomTitle, ...RoomTerms.fields, host: SessionId });
type StoredRoom = typeof StoredRoom.Type;

const StoredBidder = Schema.Struct({ id: BidderId, name: BidderName, session: SessionId });
type StoredBidder = typeof StoredBidder.Type;

const RoomRecord = Schema.Struct({
  ...StoredRoom.fields,
  deadline: Schema.OptionFromNullOr(Schema.DateTimeUtcFromMillis),
});
type RoomRecord = typeof RoomRecord.Type;

const StoredAcceptedBid = AcceptedBid.mapFields((fields) => ({
  ...fields,
  at: Schema.DateTimeUtcFromMillis,
}));

const StoredBid = Schema.Struct({
  ...StoredAcceptedBid.fields,
  rejection: Schema.OptionFromNullOr(Schema.fromJsonString(BidRejection)),
});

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

const auctionAt = (
  now: DateTime.Utc,
  deadline: Option.Option<DateTime.Utc>,
  bids: ReadonlyArray<AcceptedBid>,
): Auction =>
  Option.match(deadline, {
    onNone: () => Auction.cases.Waiting.make({}),
    onSome: (deadline) =>
      DateTime.isLessThan(now, deadline)
        ? Auction.cases.Open.make({ deadline, bids })
        : Auction.cases.Closed.make({ bids }),
  });

const rejectionOf = (
  bidderId: BidderId,
  amount: Rupees,
  terms: RoomTerms,
  bids: ReadonlyArray<AcceptedBid>,
): Option.Option<BidRejection> => {
  if (isLeader(bids, bidderId)) {
    return Option.some(new AlreadyLeading());
  }
  const minimum = minimumBid(terms, bids);
  return amount < minimum ? Option.some(new BidTooLow({ minimum })) : Option.none();
};

const untilDeadline = (deadline: DateTime.Utc) =>
  DateTime.now.pipe(Effect.flatMap((now) => Effect.sleep(DateTime.distance(now, deadline))));

const closeOf = (current: Option.Option<{ readonly room: RoomRecord }>): Stream.Stream<void> =>
  Option.match(
    Option.flatMap(current, ({ room }) => room.deadline),
    {
      onNone: () => Stream.empty,
      onSome: (deadline) => Stream.fromEffect(untilDeadline(deadline)),
    },
  );

const migrate = Migrator.make({});

export const AuctionRoomLayer = AuctionRoom.toLayer(
  Effect.gen(function* () {
    const sql = yield* SqlClient.SqlClient;
    const address = yield* Entity.CurrentAddress;
    const roomId = RoomId.make(address.entityId);
    yield* migrate({ loader: RoomMigrations }).pipe(Effect.orDie);

    const findRoom = SqlSchema.findOneOption({
      Request: Schema.Void,
      Result: RoomRecord,
      execute: () =>
        sql`SELECT title, starting_price, minimum_raise, duration, host_session_id AS host, deadline
          FROM room LIMIT 1`,
    });

    const insertRoom = SqlSchema.void({
      Request: StoredRoom,
      execute: (room) =>
        sql`INSERT INTO room (title, starting_price, minimum_raise, duration, host_session_id)
          VALUES (${room.title}, ${room.startingPrice}, ${room.minimumRaise}, ${room.duration}, ${room.host})`,
    });

    const updateDeadline = SqlSchema.void({
      Request: Schema.DateTimeUtcFromMillis,
      execute: (deadline) => sql`UPDATE room SET deadline = ${deadline}`,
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

    const findBid = SqlSchema.findOneOption({
      Request: BidId,
      Result: StoredBid,
      execute: (id) =>
        sql`SELECT id, bidder_id, amount, recorded_at AS at, rejection FROM bid WHERE id = ${id}`,
    });

    const findAcceptedBids = SqlSchema.findAll({
      Request: Schema.Void,
      Result: StoredAcceptedBid,
      execute: () =>
        sql`SELECT id, bidder_id, amount, recorded_at AS at
          FROM bid WHERE rejection IS NULL ORDER BY seq DESC`,
    });

    const insertBid = SqlSchema.void({
      Request: StoredBid,
      execute: (bid) =>
        sql`INSERT INTO bid (id, bidder_id, amount, recorded_at, rejection)
          VALUES (${bid.id}, ${bid.bidderId}, ${bid.amount}, ${bid.at}, ${bid.rejection})`,
    });

    const load = Effect.all({
      room: findRoom(),
      bidders: findBidders(),
      bids: findAcceptedBids(),
    }).pipe(
      Effect.map(({ room, bidders, bids }) =>
        Option.map(room, (room) => ({ room, bidders, bids })),
      ),
    );

    const initial = yield* Effect.orDie(load);
    const state = yield* SubscriptionRef.make(initial);
    const refresh = Effect.flatMap(load, (next) => SubscriptionRef.set(state, next));
    const currentState = SubscriptionRef.get(state).pipe(
      Effect.flatMap((current) => Effect.fromOption(current, () => new RoomNotFound())),
    );

    const viewFor = (session: SessionId) =>
      Effect.zipWith(currentState, DateTime.now, ({ room, bidders, bids }, now): RoomView => ({
        roomId,
        title: room.title,
        terms: termsOf(room),
        bidders: bidders.map(({ id, name }) => ({ id, name })),
        role: roleOf(room, bidders, session),
        auction: auctionAt(now, room.deadline, bids),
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
            Stream.switchMap((current) => Stream.merge(Stream.tick(keepAlive), closeOf(current))),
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
      Start: Effect.fn('AuctionRoom.Start')(
        function* ({ payload: { session } }) {
          const { room } = yield* currentState;
          if (room.host !== session) {
            return yield* new OnlyHostCanStart();
          }
          if (Option.isNone(room.deadline)) {
            const now = yield* DateTime.now;
            yield* updateDeadline(DateTime.addDuration(now, room.duration));
            yield* refresh;
          }
          return yield* viewFor(session);
        },
        Effect.catchTag(['SqlError', 'SchemaError'], Effect.die),
      ),
      Bid: Effect.fn('AuctionRoom.Bid')(
        function* ({ payload: { session, bidId, amount } }) {
          const { room, bidders, bids } = yield* currentState;
          const bidder = bidders.find((bidder) => bidder.session === session);
          if (bidder === undefined) {
            return yield* new NotABidder();
          }
          const recorded = yield* findBid(bidId);
          if (Option.isSome(recorded)) {
            const bid = recorded.value;
            if (bid.bidderId !== bidder.id || bid.amount !== amount) {
              return yield* new BidIdReused();
            }
            if (Option.isSome(bid.rejection)) {
              return yield* bid.rejection.value;
            }
            return yield* viewFor(session);
          }
          const now = yield* DateTime.now;
          const { deadline } = room;
          if (Option.isNone(deadline) || !DateTime.isLessThan(now, deadline.value)) {
            return yield* new BiddingNotOpen();
          }
          const rejection = rejectionOf(bidder.id, amount, termsOf(room), bids);
          yield* insertBid({ id: bidId, bidderId: bidder.id, amount, at: now, rejection });
          if (Option.isSome(rejection)) {
            return yield* rejection.value;
          }
          yield* refresh;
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

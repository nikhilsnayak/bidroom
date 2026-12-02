import {
  AlreadyLeading,
  BidId,
  BidIdReused,
  BidTooLow,
  BidderNameTaken,
  BiddingNotOpen,
  HostCannotJoin,
  NotABidder,
  OnlyHostCanStart,
  RoomIdTaken,
  RoomNotFound,
  RoomTerms,
  RoomView,
  Rupees,
} from '@bidroom/contracts/modules/Room';
import { SessionId } from '@bidroom/contracts/modules/Session';
import * as CloudflareCluster from '@effect/platform-cloudflare/CloudflareCluster';
import { SqliteClient } from '@effect/sql-sqlite-node';
import { assert, describe, it } from '@effect/vitest';
import { DateTime, Duration, Effect, Layer, Option, Queue, Stream } from 'effect';
import { Entity, ShardingConfig } from 'effect/cluster';
import { SqlClient } from 'effect/sql';
import { TestClock } from 'effect/testing';

import { snakeCaseColumns } from '#internal/lib/db/ColumnNames.ts';
import { AuctionRoom, AuctionRoomLayer } from '#modules/AuctionRoom/AuctionRoom.ts';

const host = SessionId.make('h'.repeat(43));
const asha = SessionId.make('a'.repeat(43));
const ravi = SessionId.make('r'.repeat(43));

const title = 'Lamp';

const terms = RoomTerms.make({
  startingPrice: Rupees.make(100),
  minimumRaise: Rupees.make(10),
  duration: Duration.minutes(5),
});

const bidId = (seed: string) => BidId.make(seed.repeat(22));
const rupees = (amount: number) => Rupees.make(amount);

const startRoom = Effect.gen(function* () {
  const roomClient = yield* Entity.makeTestClient(AuctionRoom, AuctionRoomLayer);
  return yield* roomClient('r'.repeat(22));
});

type Room = Effect.Success<typeof startRoom>;

const look = (room: Room, session: SessionId) =>
  room.Watch({ session }).pipe(Stream.runHead, Effect.map(Option.getOrThrow));

const watch = (room: Room, session: SessionId) =>
  Stream.toQueue(room.Watch({ session }), { capacity: 'unbounded' });

const awaitView = <E>(views: Queue.Dequeue<RoomView, E>, predicate: (view: RoomView) => boolean) =>
  Queue.take(views).pipe(Effect.repeat({ until: predicate }));

const openRoom = Effect.gen(function* () {
  const room = yield* startRoom;
  yield* room.Create({ title, terms, host });
  yield* room.Join({ session: asha, name: 'Asha' });
  yield* room.Join({ session: ravi, name: 'Ravi' });
  yield* room.Start({ session: host });
  return room;
});

const bidsOf = (view: RoomView) =>
  view.auction._tag === 'Waiting' ? [] : view.auction.bids.map(({ amount }) => amount);

const deadlineOf = (view: RoomView) =>
  view.auction._tag === 'Open' ? Option.some(view.auction.deadline) : Option.none();

const RoomSqlite = Layer.effect(CloudflareCluster.DurableObjectSqlClient, SqlClient.SqlClient).pipe(
  Layer.provide(SqliteClient.layer({ filename: ':memory:', ...snakeCaseColumns })),
);

const TestLayer = Layer.mergeAll(RoomSqlite, ShardingConfig.layer());

describe('AuctionRoom', () => {
  describe('Create', () => {
    it.effect('has no room before Create', () =>
      Effect.gen(function* () {
        const room = yield* startRoom;
        const error = yield* Effect.flip(look(room, host));
        assert.instanceOf(error, RoomNotFound);
      }).pipe(Effect.provide(TestLayer)),
    );

    it.effect('opens a waiting room with the host as the caller', () =>
      Effect.gen(function* () {
        const room = yield* startRoom;
        const view = yield* room.Create({ title, terms, host });

        assert.strictEqual(view.auction._tag, 'Waiting');
        assert.strictEqual(view.role._tag, 'Host');
        assert.deepStrictEqual(view.bidders, []);
        assert.strictEqual(view.terms.startingPrice, 100);
      }).pipe(Effect.provide(TestLayer)),
    );

    it.effect('remembers the title and terms after the room restarts', () =>
      Effect.gen(function* () {
        const room = yield* startRoom;
        yield* room.Create({ title, terms, host });

        const restarted = yield* startRoom;
        const view = yield* look(restarted, host);

        assert.strictEqual(view.title, 'Lamp');
        assert.isTrue(Duration.equals(view.terms.duration, Duration.minutes(5)));
      }).pipe(Effect.provide(TestLayer)),
    );

    it.effect('accepts a repeated Create with the same title and terms', () =>
      Effect.gen(function* () {
        const room = yield* startRoom;
        yield* room.Create({ title, terms, host });
        const view = yield* room.Create({ title, terms: { ...terms }, host });

        assert.strictEqual(view.role._tag, 'Host');
      }).pipe(Effect.provide(TestLayer)),
    );

    it.effect('returns the live room when Create is repeated after Start', () =>
      Effect.gen(function* () {
        const room = yield* openRoom;
        const view = yield* room.Create({ title, terms, host });

        assert.strictEqual(view.auction._tag, 'Open');
      }).pipe(Effect.provide(TestLayer)),
    );

    it.effect('rejects a repeated Create with a different title', () =>
      Effect.gen(function* () {
        const room = yield* startRoom;
        yield* room.Create({ title, terms, host });
        const error = yield* Effect.flip(room.Create({ title: 'Desk lamp', terms, host }));

        assert.instanceOf(error, RoomIdTaken);
      }).pipe(Effect.provide(TestLayer)),
    );

    it.effect('rejects a repeated Create with different terms', () =>
      Effect.gen(function* () {
        const room = yield* startRoom;
        yield* room.Create({ title, terms, host });
        const error = yield* Effect.flip(
          room.Create({ title, terms: { ...terms, duration: Duration.minutes(10) }, host }),
        );

        assert.instanceOf(error, RoomIdTaken);
      }).pipe(Effect.provide(TestLayer)),
    );

    it.effect('rejects a repeated Create from another session', () =>
      Effect.gen(function* () {
        const room = yield* startRoom;
        yield* room.Create({ title, terms, host });
        const error = yield* Effect.flip(room.Create({ title, terms, host: asha }));

        assert.instanceOf(error, RoomIdTaken);
      }).pipe(Effect.provide(TestLayer)),
    );
  });

  describe('Join', () => {
    it.effect('shows a guest the room until they join', () =>
      Effect.gen(function* () {
        const room = yield* startRoom;
        yield* room.Create({ title, terms, host });

        const guest = yield* look(room, asha);
        const joined = yield* room.Join({ session: asha, name: 'Asha' });

        assert.strictEqual(guest.role._tag, 'Guest');
        assert.deepStrictEqual(joined.role, { _tag: 'Bidder', bidderId: joined.bidders[0]!.id });
        assert.deepStrictEqual(
          joined.bidders.map((bidder) => bidder.name),
          ['Asha'],
        );
      }).pipe(Effect.provide(TestLayer)),
    );

    it.effect('lists bidders in the order they joined', () =>
      Effect.gen(function* () {
        const room = yield* startRoom;
        yield* room.Create({ title, terms, host });
        yield* room.Join({ session: asha, name: 'Asha' });
        yield* room.Join({ session: ravi, name: 'Ravi' });

        const view = yield* look(room, host);

        assert.deepStrictEqual(
          view.bidders.map((bidder) => bidder.name),
          ['Asha', 'Ravi'],
        );
      }).pipe(Effect.provide(TestLayer)),
    );

    it.effect('rejects a name already taken, ignoring case', () =>
      Effect.gen(function* () {
        const room = yield* startRoom;
        yield* room.Create({ title, terms, host });
        yield* room.Join({ session: asha, name: 'Asha' });

        const error = yield* Effect.flip(room.Join({ session: ravi, name: 'ASHA' }));

        assert.instanceOf(error, BidderNameTaken);
      }).pipe(Effect.provide(TestLayer)),
    );

    it.effect('returns the same bidder on a repeated join, even under a taken name', () =>
      Effect.gen(function* () {
        const room = yield* startRoom;
        yield* room.Create({ title, terms, host });
        const first = yield* room.Join({ session: asha, name: 'Asha' });
        yield* room.Join({ session: ravi, name: 'Ravi' });

        const repeat = yield* room.Join({ session: asha, name: 'Ravi' });

        assert.deepStrictEqual(repeat.role, first.role);
        assert.lengthOf(repeat.bidders, 2);
      }).pipe(Effect.provide(TestLayer)),
    );

    it.effect('does not let the host join', () =>
      Effect.gen(function* () {
        const room = yield* startRoom;
        yield* room.Create({ title, terms, host });

        const error = yield* Effect.flip(room.Join({ session: host, name: 'Host' }));

        assert.instanceOf(error, HostCannotJoin);
      }).pipe(Effect.provide(TestLayer)),
    );

    it.effect('cannot join a room that does not exist', () =>
      Effect.gen(function* () {
        const room = yield* startRoom;
        const error = yield* Effect.flip(room.Join({ session: asha, name: 'Asha' }));

        assert.instanceOf(error, RoomNotFound);
      }).pipe(Effect.provide(TestLayer)),
    );
  });

  describe('Start', () => {
    it.effect('opens bidding until now plus the duration', () =>
      Effect.gen(function* () {
        const room = yield* startRoom;
        yield* room.Create({ title, terms, host });
        const view = yield* room.Start({ session: host });

        assert.deepStrictEqual(
          deadlineOf(view),
          Option.some(DateTime.makeUnsafe(Duration.toMillis(Duration.minutes(5)))),
        );
      }).pipe(Effect.provide(TestLayer)),
    );

    it.effect('keeps the first deadline when Start is repeated', () =>
      Effect.gen(function* () {
        const room = yield* startRoom;
        yield* room.Create({ title, terms, host });
        const first = yield* room.Start({ session: host });
        yield* TestClock.adjust('1 minute');
        const repeat = yield* room.Start({ session: host });

        assert.deepStrictEqual(deadlineOf(repeat), deadlineOf(first));
      }).pipe(Effect.provide(TestLayer)),
    );

    it.effect('lets only the host start', () =>
      Effect.gen(function* () {
        const room = yield* startRoom;
        yield* room.Create({ title, terms, host });
        yield* room.Join({ session: asha, name: 'Asha' });

        const error = yield* Effect.flip(room.Start({ session: asha }));

        assert.instanceOf(error, OnlyHostCanStart);
      }).pipe(Effect.provide(TestLayer)),
    );
  });

  describe('Bid', () => {
    it.effect('refuses bids before the auction starts', () =>
      Effect.gen(function* () {
        const room = yield* startRoom;
        yield* room.Create({ title, terms, host });
        yield* room.Join({ session: asha, name: 'Asha' });

        const error = yield* Effect.flip(
          room.Bid({ session: asha, bidId: bidId('a'), amount: rupees(100) }),
        );

        assert.instanceOf(error, BiddingNotOpen);
      }).pipe(Effect.provide(TestLayer)),
    );

    it.effect('refuses bids from anyone who has not joined', () =>
      Effect.gen(function* () {
        const room = yield* openRoom;

        const error = yield* Effect.flip(
          room.Bid({ session: host, bidId: bidId('h'), amount: rupees(100) }),
        );

        assert.instanceOf(error, NotABidder);
      }).pipe(Effect.provide(TestLayer)),
    );

    it.effect('needs the starting price, then the leading bid plus the raise', () =>
      Effect.gen(function* () {
        const room = yield* openRoom;

        const opening = yield* Effect.flip(
          room.Bid({ session: asha, bidId: bidId('a'), amount: rupees(99) }),
        );
        yield* room.Bid({ session: asha, bidId: bidId('b'), amount: rupees(100) });
        const raise = yield* Effect.flip(
          room.Bid({ session: ravi, bidId: bidId('c'), amount: rupees(109) }),
        );
        const view = yield* room.Bid({ session: ravi, bidId: bidId('d'), amount: rupees(115) });

        assert.deepStrictEqual(opening, new BidTooLow({ minimum: rupees(100) }));
        assert.deepStrictEqual(raise, new BidTooLow({ minimum: rupees(110) }));
        assert.deepStrictEqual(bidsOf(view), [115, 100]);
      }).pipe(Effect.provide(TestLayer)),
    );

    it.effect('refuses a new bid from the leader', () =>
      Effect.gen(function* () {
        const room = yield* openRoom;
        yield* room.Bid({ session: asha, bidId: bidId('a'), amount: rupees(100) });

        const error = yield* Effect.flip(
          room.Bid({ session: asha, bidId: bidId('b'), amount: rupees(110) }),
        );

        assert.instanceOf(error, AlreadyLeading);
      }).pipe(Effect.provide(TestLayer)),
    );

    it.effect('answers a retried bid with its recorded decision', () =>
      Effect.gen(function* () {
        const room = yield* openRoom;
        const low = { session: ravi, bidId: bidId('c'), amount: rupees(50) };
        yield* room.Bid({ session: asha, bidId: bidId('a'), amount: rupees(100) });
        yield* Effect.flip(room.Bid(low));
        yield* room.Bid({ session: ravi, bidId: bidId('b'), amount: rupees(110) });

        const accepted = yield* room.Bid({
          session: asha,
          bidId: bidId('a'),
          amount: rupees(100),
        });
        const rejected = yield* Effect.flip(room.Bid(low));

        assert.deepStrictEqual(bidsOf(accepted), [110, 100]);
        assert.deepStrictEqual(rejected, new BidTooLow({ minimum: rupees(100) }));
      }).pipe(Effect.provide(TestLayer)),
    );

    it.effect('refuses a bid ID reused for another amount', () =>
      Effect.gen(function* () {
        const room = yield* openRoom;
        yield* room.Bid({ session: asha, bidId: bidId('a'), amount: rupees(100) });

        const error = yield* Effect.flip(
          room.Bid({ session: asha, bidId: bidId('a'), amount: rupees(120) }),
        );

        assert.instanceOf(error, BidIdReused);
      }).pipe(Effect.provide(TestLayer)),
    );

    it.effect('refuses bids at the deadline and keeps the accepted ones', () =>
      Effect.gen(function* () {
        const room = yield* openRoom;
        yield* room.Bid({ session: asha, bidId: bidId('a'), amount: rupees(100) });
        yield* TestClock.adjust('5 minutes');

        const error = yield* Effect.flip(
          room.Bid({ session: ravi, bidId: bidId('b'), amount: rupees(110) }),
        );
        const view = yield* look(room, ravi);

        assert.instanceOf(error, BiddingNotOpen);
        assert.strictEqual(view.auction._tag, 'Closed');
        assert.deepStrictEqual(bidsOf(view), [100]);
      }).pipe(Effect.provide(TestLayer)),
    );
  });

  describe('Watch', () => {
    it.effect('sends each join to watchers', () =>
      Effect.gen(function* () {
        const room = yield* startRoom;
        yield* room.Create({ title, terms, host });
        const views = yield* watch(room, host);
        yield* awaitView(views, (view) => view.bidders.length === 0);

        yield* room.Join({ session: asha, name: 'Asha' });
        const view = yield* awaitView(views, (view) => view.bidders.length === 1);

        assert.deepStrictEqual(
          view.bidders.map((bidder) => bidder.name),
          ['Asha'],
        );
      }).pipe(Effect.provide(TestLayer)),
    );

    it.effect('sends each accepted bid to watchers', () =>
      Effect.gen(function* () {
        const room = yield* openRoom;
        const views = yield* watch(room, ravi);
        yield* awaitView(views, (view) => view.auction._tag === 'Open');

        yield* room.Bid({ session: asha, bidId: bidId('a'), amount: rupees(100) });
        const view = yield* awaitView(views, (view) => bidsOf(view).length === 1);

        assert.deepStrictEqual(bidsOf(view), [100]);
      }).pipe(Effect.provide(TestLayer)),
    );

    it.effect('announces the close at the deadline', () =>
      Effect.gen(function* () {
        const room = yield* openRoom;
        yield* TestClock.adjust('10 seconds');
        const views = yield* watch(room, ravi);
        yield* awaitView(views, (view) => view.auction._tag === 'Open');

        yield* TestClock.adjust('290 seconds');
        const view = yield* awaitView(views, (view) => view.auction._tag === 'Closed');

        assert.strictEqual(view.auction._tag, 'Closed');
      }).pipe(Effect.provide(TestLayer)),
    );

    it.effect('announces the close after the room restarts mid-auction', () =>
      Effect.gen(function* () {
        yield* openRoom;
        yield* TestClock.adjust('10 seconds');
        const restarted = yield* startRoom;
        const views = yield* watch(restarted, ravi);
        yield* awaitView(views, (view) => view.auction._tag === 'Open');

        yield* TestClock.adjust('290 seconds');
        const view = yield* awaitView(views, (view) => view.auction._tag === 'Closed');

        assert.strictEqual(view.auction._tag, 'Closed');
      }).pipe(Effect.provide(TestLayer)),
    );
  });
});

import * as CloudflareCluster from '@effect/platform-cloudflare/CloudflareCluster';
import { SqliteClient } from '@effect/sql-sqlite-node';
import { assert, describe, it } from '@effect/vitest';
import {
  AlreadyLeading,
  AuctionClosed,
  AuctionIdTaken,
  AuctionNotFound,
  BidIdReused,
  BidTooLow,
  BidderNameTaken,
  BiddingNotOpen,
  HostCannotJoin,
  NotABidder,
  OnlyHostCanStart,
} from '@sellmylot/contracts/modules/Auction/Errors';
import { deadlineOf } from '@sellmylot/contracts/modules/Auction/Rules';
import {
  AuctionTerms,
  AuctionView,
  ClosedPhase,
  BidId,
  Rupees,
} from '@sellmylot/contracts/modules/Auction/Schemas';
import { SessionDigest } from '@sellmylot/contracts/modules/Session/Schemas';
import { DateTime, Duration, Effect, Layer, Option, Queue, Result, Stream } from 'effect';
import { Entity, ShardingConfig } from 'effect/cluster';
import { SqlClient } from 'effect/sql';
import { TestClock } from 'effect/testing';

import { snakeCaseColumns } from '#lib/db/ColumnNames.ts';

import { Auction, AuctionLayer } from './Auction.ts';

const host = SessionDigest.make('h'.repeat(43));
const asha = SessionDigest.make('a'.repeat(43));
const ravi = SessionDigest.make('r'.repeat(43));
const gita = SessionDigest.make('g'.repeat(43));

const title = 'Lamp';

const terms = AuctionTerms.make({
  startingPrice: Rupees.make(100),
  minimumRaise: Rupees.make(10),
  duration: Duration.minutes(5),
});

const bidId = (seed: string) => BidId.make(seed.repeat(22));
const rupees = (amount: number) => Rupees.make(amount);

const connectAuction = Effect.gen(function* () {
  const auctionClient = yield* Entity.makeTestClient(Auction, AuctionLayer);
  return yield* auctionClient('r'.repeat(22));
});

type AuctionClient = Effect.Success<typeof connectAuction>;

const look = (auction: AuctionClient, session: SessionDigest) =>
  auction.Watch({ session }).pipe(Stream.runHead, Effect.map(Option.getOrThrow));

const watch = (auction: AuctionClient, session: SessionDigest) =>
  Stream.toQueue(auction.Watch({ session }), { capacity: 'unbounded' });

const awaitView = <E>(
  views: Queue.Dequeue<AuctionView, E>,
  predicate: (view: AuctionView) => boolean,
) => Queue.take(views).pipe(Effect.repeat({ until: predicate }));

const openAuction = Effect.gen(function* () {
  const auction = yield* connectAuction;
  yield* auction.Create({ session: host, title, terms });
  yield* auction.Join({ session: asha, name: 'Asha' });
  yield* auction.Join({ session: ravi, name: 'Ravi' });
  yield* auction.Start({ session: host });
  return auction;
});

const presentNames = (view: AuctionView) =>
  view.bidders.filter(({ id }) => view.presence.bidders.includes(id)).map(({ name }) => name);

const bidsOf = (view: AuctionView) =>
  view.phase._tag === 'Waiting' ? [] : view.phase.bids.map(({ amount }) => amount);

const scheduleOf = (view: AuctionView) =>
  view.phase._tag === 'Open'
    ? Option.some({ opened: view.phase.opened, deadline: deadlineOf(view.terms, view.phase) })
    : Option.none();

const at = (duration: Duration.Input) => DateTime.makeUnsafe(Duration.toMillis(duration));

const AuctionSqlite = Layer.effect(
  CloudflareCluster.DurableObjectSqlClient,
  SqlClient.SqlClient,
).pipe(Layer.provide(SqliteClient.layer({ filename: ':memory:', ...snakeCaseColumns })));

const TestLayer = Layer.mergeAll(AuctionSqlite, ShardingConfig.layer());

describe('Auction', () => {
  describe('Create', () => {
    it.effect('has no auction before Create', () =>
      Effect.gen(function* () {
        const auction = yield* connectAuction;
        const error = yield* Effect.flip(look(auction, host));
        assert.instanceOf(error, AuctionNotFound);
      }).pipe(Effect.provide(TestLayer)),
    );

    it.effect('opens a waiting auction with the host as the caller', () =>
      Effect.gen(function* () {
        const auction = yield* connectAuction;
        const view = yield* auction.Create({ session: host, title, terms });

        assert.strictEqual(view.phase._tag, 'Waiting');
        assert.strictEqual(view.role._tag, 'Host');
        assert.deepStrictEqual(view.bidders, []);
        assert.strictEqual(view.terms.startingPrice, 100);
      }).pipe(Effect.provide(TestLayer)),
    );

    it.effect('remembers the title and terms after the entity restarts', () =>
      Effect.gen(function* () {
        const auction = yield* connectAuction;
        yield* auction.Create({ session: host, title, terms });

        const restarted = yield* connectAuction;
        const view = yield* look(restarted, host);

        assert.strictEqual(view.title, 'Lamp');
        assert.isTrue(Duration.equals(view.terms.duration, Duration.minutes(5)));
      }).pipe(Effect.provide(TestLayer)),
    );

    it.effect('accepts a repeated Create with the same title and terms', () =>
      Effect.gen(function* () {
        const auction = yield* connectAuction;
        yield* auction.Create({ session: host, title, terms });
        const view = yield* auction.Create({ session: host, title, terms: { ...terms } });

        assert.strictEqual(view.role._tag, 'Host');
      }).pipe(Effect.provide(TestLayer)),
    );

    it.effect('returns the live auction when Create is repeated after Start', () =>
      Effect.gen(function* () {
        const auction = yield* openAuction;
        const view = yield* auction.Create({ session: host, title, terms });

        assert.strictEqual(view.phase._tag, 'Open');
      }).pipe(Effect.provide(TestLayer)),
    );

    it.effect('rejects a repeated Create with a different title', () =>
      Effect.gen(function* () {
        const auction = yield* connectAuction;
        yield* auction.Create({ session: host, title, terms });
        const error = yield* Effect.flip(
          auction.Create({ session: host, title: 'Desk lamp', terms }),
        );

        assert.instanceOf(error, AuctionIdTaken);
      }).pipe(Effect.provide(TestLayer)),
    );

    it.effect('rejects a repeated Create with different terms', () =>
      Effect.gen(function* () {
        const auction = yield* connectAuction;
        yield* auction.Create({ session: host, title, terms });
        const error = yield* Effect.flip(
          auction.Create({
            session: host,
            title,
            terms: { ...terms, duration: Duration.minutes(10) },
          }),
        );

        assert.instanceOf(error, AuctionIdTaken);
      }).pipe(Effect.provide(TestLayer)),
    );

    it.effect('rejects a repeated Create from another session', () =>
      Effect.gen(function* () {
        const auction = yield* connectAuction;
        yield* auction.Create({ session: host, title, terms });
        const error = yield* Effect.flip(auction.Create({ session: asha, title, terms }));

        assert.instanceOf(error, AuctionIdTaken);
      }).pipe(Effect.provide(TestLayer)),
    );
  });

  describe('Join', () => {
    it.effect('shows a guest the auction until they join', () =>
      Effect.gen(function* () {
        const auction = yield* connectAuction;
        yield* auction.Create({ session: host, title, terms });

        const guest = yield* look(auction, asha);
        const joined = yield* auction.Join({ session: asha, name: 'Asha' });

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
        const auction = yield* connectAuction;
        yield* auction.Create({ session: host, title, terms });
        yield* auction.Join({ session: asha, name: 'Asha' });
        yield* auction.Join({ session: ravi, name: 'Ravi' });

        const view = yield* look(auction, host);

        assert.deepStrictEqual(
          view.bidders.map((bidder) => bidder.name),
          ['Asha', 'Ravi'],
        );
      }).pipe(Effect.provide(TestLayer)),
    );

    it.effect('rejects a name already taken, ignoring case', () =>
      Effect.gen(function* () {
        const auction = yield* connectAuction;
        yield* auction.Create({ session: host, title, terms });
        yield* auction.Join({ session: asha, name: 'Asha' });

        const error = yield* Effect.flip(auction.Join({ session: ravi, name: 'ASHA' }));

        assert.instanceOf(error, BidderNameTaken);
      }).pipe(Effect.provide(TestLayer)),
    );

    it.effect('returns the same bidder on a repeated join, even under a taken name', () =>
      Effect.gen(function* () {
        const auction = yield* connectAuction;
        yield* auction.Create({ session: host, title, terms });
        const first = yield* auction.Join({ session: asha, name: 'Asha' });
        yield* auction.Join({ session: ravi, name: 'Ravi' });

        const repeat = yield* auction.Join({ session: asha, name: 'Ravi' });

        assert.deepStrictEqual(repeat.role, first.role);
        assert.lengthOf(repeat.bidders, 2);
      }).pipe(Effect.provide(TestLayer)),
    );

    it.effect('does not let the host join', () =>
      Effect.gen(function* () {
        const auction = yield* connectAuction;
        yield* auction.Create({ session: host, title, terms });

        const error = yield* Effect.flip(auction.Join({ session: host, name: 'Host' }));

        assert.instanceOf(error, HostCannotJoin);
      }).pipe(Effect.provide(TestLayer)),
    );

    it.effect('refuses new bidders once the auction has closed', () =>
      Effect.gen(function* () {
        const auction = yield* openAuction;
        yield* TestClock.adjust('5 minutes');

        const error = yield* Effect.flip(auction.Join({ session: gita, name: 'Gita' }));
        const rejoined = yield* auction.Join({ session: asha, name: 'Asha' });

        assert.instanceOf(error, AuctionClosed);
        assert.strictEqual(rejoined.role._tag, 'Bidder');
        assert.deepStrictEqual(
          rejoined.bidders.map(({ name }) => name),
          ['Asha', 'Ravi'],
        );
      }).pipe(Effect.provide(TestLayer)),
    );

    it.effect('cannot join an auction that does not exist', () =>
      Effect.gen(function* () {
        const auction = yield* connectAuction;
        const error = yield* Effect.flip(auction.Join({ session: asha, name: 'Asha' }));

        assert.instanceOf(error, AuctionNotFound);
      }).pipe(Effect.provide(TestLayer)),
    );
  });

  describe('Start', () => {
    it.effect('opens bidding until now plus the duration', () =>
      Effect.gen(function* () {
        const auction = yield* connectAuction;
        yield* auction.Create({ session: host, title, terms });
        const view = yield* auction.Start({ session: host });

        assert.deepStrictEqual(
          scheduleOf(view),
          Option.some({ opened: at(0), deadline: at(Duration.minutes(5)) }),
        );
      }).pipe(Effect.provide(TestLayer)),
    );

    it.effect('keeps the first deadline when Start is repeated', () =>
      Effect.gen(function* () {
        const auction = yield* connectAuction;
        yield* auction.Create({ session: host, title, terms });
        const first = yield* auction.Start({ session: host });
        yield* TestClock.adjust('1 minute');
        const repeat = yield* auction.Start({ session: host });

        assert.deepStrictEqual(scheduleOf(repeat), scheduleOf(first));
      }).pipe(Effect.provide(TestLayer)),
    );

    it.effect('lets only the host start', () =>
      Effect.gen(function* () {
        const auction = yield* connectAuction;
        yield* auction.Create({ session: host, title, terms });
        yield* auction.Join({ session: asha, name: 'Asha' });

        const error = yield* Effect.flip(auction.Start({ session: asha }));

        assert.instanceOf(error, OnlyHostCanStart);
      }).pipe(Effect.provide(TestLayer)),
    );
  });

  describe('Bid', () => {
    it.effect('refuses bids before the auction starts', () =>
      Effect.gen(function* () {
        const auction = yield* connectAuction;
        yield* auction.Create({ session: host, title, terms });
        yield* auction.Join({ session: asha, name: 'Asha' });

        const error = yield* Effect.flip(
          auction.Bid({ session: asha, bidId: bidId('a'), amount: rupees(100) }),
        );

        assert.instanceOf(error, BiddingNotOpen);
      }).pipe(Effect.provide(TestLayer)),
    );

    it.effect('refuses bids from anyone who has not joined', () =>
      Effect.gen(function* () {
        const auction = yield* openAuction;

        const error = yield* Effect.flip(
          auction.Bid({ session: host, bidId: bidId('h'), amount: rupees(100) }),
        );

        assert.instanceOf(error, NotABidder);
      }).pipe(Effect.provide(TestLayer)),
    );

    it.effect('needs the starting price, then the leading bid plus the raise', () =>
      Effect.gen(function* () {
        const auction = yield* openAuction;

        const opening = yield* Effect.flip(
          auction.Bid({ session: asha, bidId: bidId('a'), amount: rupees(99) }),
        );
        yield* auction.Bid({ session: asha, bidId: bidId('b'), amount: rupees(100) });
        const raise = yield* Effect.flip(
          auction.Bid({ session: ravi, bidId: bidId('c'), amount: rupees(109) }),
        );
        const view = yield* auction.Bid({ session: ravi, bidId: bidId('d'), amount: rupees(115) });

        assert.deepStrictEqual(opening, new BidTooLow({ minimum: rupees(100) }));
        assert.deepStrictEqual(raise, new BidTooLow({ minimum: rupees(110) }));
        assert.deepStrictEqual(bidsOf(view), [115, 100]);
      }).pipe(Effect.provide(TestLayer)),
    );

    it.effect('refuses a new bid from the leader', () =>
      Effect.gen(function* () {
        const auction = yield* openAuction;
        yield* auction.Bid({ session: asha, bidId: bidId('a'), amount: rupees(100) });

        const error = yield* Effect.flip(
          auction.Bid({ session: asha, bidId: bidId('b'), amount: rupees(110) }),
        );

        assert.instanceOf(error, AlreadyLeading);
      }).pipe(Effect.provide(TestLayer)),
    );

    it.effect('answers a retried bid with its recorded decision', () =>
      Effect.gen(function* () {
        const auction = yield* openAuction;
        const low = { session: ravi, bidId: bidId('c'), amount: rupees(50) };
        yield* auction.Bid({ session: asha, bidId: bidId('a'), amount: rupees(100) });
        yield* Effect.flip(auction.Bid(low));
        yield* auction.Bid({ session: ravi, bidId: bidId('b'), amount: rupees(110) });

        const accepted = yield* auction.Bid({
          session: asha,
          bidId: bidId('a'),
          amount: rupees(100),
        });
        const rejected = yield* Effect.flip(auction.Bid(low));

        assert.deepStrictEqual(bidsOf(accepted), [110, 100]);
        assert.deepStrictEqual(rejected, new BidTooLow({ minimum: rupees(100) }));
      }).pipe(Effect.provide(TestLayer)),
    );

    it.effect('accepts only the first of two bids for the same amount', () =>
      Effect.gen(function* () {
        const auction = yield* openAuction;

        const [first, second] = yield* Effect.all(
          [
            Effect.result(auction.Bid({ session: asha, bidId: bidId('a'), amount: rupees(100) })),
            Effect.result(auction.Bid({ session: ravi, bidId: bidId('b'), amount: rupees(100) })),
          ],
          { concurrency: 'unbounded' },
        );
        const view = yield* look(auction, host);

        assert.deepStrictEqual(
          [first, second].filter(Result.isFailure).map(({ failure }) => failure),
          [new BidTooLow({ minimum: rupees(110) })],
        );
        assert.deepStrictEqual(bidsOf(view), [100]);
      }).pipe(Effect.provide(TestLayer)),
    );

    it.effect('refuses a bid ID reused for another amount', () =>
      Effect.gen(function* () {
        const auction = yield* openAuction;
        yield* auction.Bid({ session: asha, bidId: bidId('a'), amount: rupees(100) });

        const error = yield* Effect.flip(
          auction.Bid({ session: asha, bidId: bidId('a'), amount: rupees(120) }),
        );

        assert.instanceOf(error, BidIdReused);
      }).pipe(Effect.provide(TestLayer)),
    );

    it.effect('gives the auction ten more seconds after a late bid', () =>
      Effect.gen(function* () {
        const auction = yield* openAuction;
        yield* TestClock.adjust(Duration.seconds(5 * 60 - 4));

        const view = yield* auction.Bid({ session: asha, bidId: bidId('a'), amount: rupees(100) });

        assert.deepStrictEqual(
          scheduleOf(view),
          Option.some({ opened: at(0), deadline: at(Duration.seconds(5 * 60 + 6)) }),
        );
      }).pipe(Effect.provide(TestLayer)),
    );

    it.effect('refuses bids at the deadline and keeps the accepted ones', () =>
      Effect.gen(function* () {
        const auction = yield* openAuction;
        yield* auction.Bid({ session: asha, bidId: bidId('a'), amount: rupees(100) });
        yield* TestClock.adjust('5 minutes');

        const error = yield* Effect.flip(
          auction.Bid({ session: ravi, bidId: bidId('b'), amount: rupees(110) }),
        );
        const view = yield* look(auction, ravi);

        assert.instanceOf(error, BiddingNotOpen);
        assert.strictEqual(view.phase._tag, 'Closed');
        assert.deepStrictEqual(bidsOf(view), [100]);
      }).pipe(Effect.provide(TestLayer)),
    );
  });

  describe('Watch', () => {
    it.effect('sends each join to watchers', () =>
      Effect.gen(function* () {
        const auction = yield* connectAuction;
        yield* auction.Create({ session: host, title, terms });
        const views = yield* watch(auction, host);
        yield* awaitView(views, (view) => view.bidders.length === 0);

        yield* auction.Join({ session: asha, name: 'Asha' });
        const view = yield* awaitView(views, (view) => view.bidders.length === 1);

        assert.deepStrictEqual(
          view.bidders.map((bidder) => bidder.name),
          ['Asha'],
        );
      }).pipe(Effect.provide(TestLayer)),
    );

    it.effect('sends each accepted bid to watchers', () =>
      Effect.gen(function* () {
        const auction = yield* openAuction;
        const views = yield* watch(auction, ravi);
        yield* awaitView(views, (view) => view.phase._tag === 'Open');

        yield* auction.Bid({ session: asha, bidId: bidId('a'), amount: rupees(100) });
        const view = yield* awaitView(views, (view) => bidsOf(view).length === 1);

        assert.deepStrictEqual(bidsOf(view), [100]);
      }).pipe(Effect.provide(TestLayer)),
    );

    it.effect('announces the close at the deadline', () =>
      Effect.gen(function* () {
        const auction = yield* openAuction;
        yield* TestClock.adjust('10 seconds');
        const views = yield* watch(auction, ravi);
        yield* awaitView(views, (view) => view.phase._tag === 'Open');

        yield* TestClock.adjust('290 seconds');
        const view = yield* awaitView(views, (view) => view.phase._tag === 'Closed');

        assert.deepStrictEqual(
          view.phase,
          ClosedPhase.make({ closedAt: at('5 minutes'), bids: [] }),
        );
      }).pipe(Effect.provide(TestLayer)),
    );

    it.effect('announces the close after the entity restarts mid-auction', () =>
      Effect.gen(function* () {
        yield* openAuction;
        yield* TestClock.adjust('10 seconds');
        const restarted = yield* connectAuction;
        const views = yield* watch(restarted, ravi);
        yield* awaitView(views, (view) => view.phase._tag === 'Open');

        yield* TestClock.adjust('290 seconds');
        const view = yield* awaitView(views, (view) => view.phase._tag === 'Closed');

        assert.strictEqual(view.phase._tag, 'Closed');
      }).pipe(Effect.provide(TestLayer)),
    );

    it.effect('shows which bidders are watching', () =>
      Effect.gen(function* () {
        const auction = yield* openAuction;
        const hostViews = yield* watch(auction, host);
        yield* watch(auction, asha);

        const view = yield* awaitView(hostViews, (view) => view.presence.bidders.length === 1);

        assert.deepStrictEqual([presentNames(view), view.presence.spectators], [['Asha'], 0]);
      }).pipe(Effect.provide(TestLayer)),
    );

    it.effect('counts everyone else watching as spectators', () =>
      Effect.gen(function* () {
        const auction = yield* openAuction;
        const hostViews = yield* watch(auction, host);
        const gitaViews = yield* watch(auction, gita);

        const forHost = yield* awaitView(hostViews, (view) => view.presence.spectators === 1);
        const forGita = yield* awaitView(gitaViews, (view) => view.presence.spectators === 1);

        assert.deepStrictEqual([forHost.presence.bidders, forGita.presence.bidders], [[], []]);
      }).pipe(Effect.provide(TestLayer)),
    );

    it.effect('stops counting a watcher who leaves', () =>
      Effect.gen(function* () {
        const auction = yield* openAuction;
        const hostViews = yield* watch(auction, host);
        yield* Effect.scoped(
          Effect.andThen(
            watch(auction, asha),
            awaitView(hostViews, (view) => view.presence.bidders.length === 1),
          ),
        );

        const view = yield* awaitView(hostViews, (view) => view.presence.bidders.length === 0);

        assert.strictEqual(view.presence.spectators, 0);
      }).pipe(Effect.provide(TestLayer)),
    );

    it.effect('keeps a bidder here while another of their tabs is open', () =>
      Effect.gen(function* () {
        const auction = yield* openAuction;
        const hostViews = yield* watch(auction, host);
        yield* watch(auction, asha);
        yield* Effect.scoped(
          Effect.andThen(
            watch(auction, asha),
            awaitView(hostViews, (view) => view.presence.bidders.length === 1),
          ),
        );
        yield* watch(auction, ravi);

        const view = yield* awaitView(hostViews, (view) => presentNames(view).includes('Ravi'));

        assert.deepStrictEqual(presentNames(view), ['Asha', 'Ravi']);
      }).pipe(Effect.provide(TestLayer)),
    );

    it.effect('keeps watchers open past the old deadline after a late bid', () =>
      Effect.gen(function* () {
        const auction = yield* openAuction;
        const views = yield* watch(auction, ravi);
        yield* awaitView(views, (view) => view.phase._tag === 'Open');
        yield* TestClock.adjust(Duration.seconds(5 * 60 - 4));
        yield* auction.Bid({ session: asha, bidId: bidId('a'), amount: rupees(100) });

        yield* TestClock.adjust('5 seconds');
        const beforeExtendedDeadline = yield* Queue.clear(views);
        yield* TestClock.adjust('5 seconds');
        const atExtendedDeadline = yield* awaitView(views, (view) => view.phase._tag === 'Closed');

        assert.isTrue(beforeExtendedDeadline.every((view) => view.phase._tag === 'Open'));
        assert.deepStrictEqual(bidsOf(atExtendedDeadline), [100]);
        assert.deepStrictEqual(
          atExtendedDeadline.phase._tag === 'Closed' && atExtendedDeadline.phase.closedAt,
          at('306 seconds'),
        );
      }).pipe(Effect.provide(TestLayer)),
    );
  });
});

import * as CloudflareCluster from '@effect/platform-cloudflare/CloudflareCluster';
import {
  AlreadyLeading,
  AuctionClosed,
  AuctionIdTaken,
  AuctionNotFound,
  BidIdReused,
  BidRejection,
  BidTooLow,
  BidderNameTaken,
  BiddingNotOpen,
  HostCannotJoin,
  JoinAuctionError,
  NotABidder,
  OnlyHostCanStart,
  PlaceBidError,
  StartAuctionError,
} from '@sellmylot/contracts/modules/Auction/Errors';
import { deadlineOf, isLeader, minimumBid } from '@sellmylot/contracts/modules/Auction/Rules';
import {
  AcceptedBid,
  AuctionId,
  AuctionPhase,
  AuctionRole,
  AuctionTerms,
  AuctionTitle,
  AuctionView,
  BidId,
  BidderId,
  BidderName,
  Presence,
  Rupees,
} from '@sellmylot/contracts/modules/Auction/Schemas';
import { SessionDigest } from '@sellmylot/contracts/modules/Session/Schemas';
import { Array, DateTime, Effect, Option, Schema, Stream, SubscriptionRef } from 'effect';
import { Entity } from 'effect/cluster';
import { Rpc, RpcSchema } from 'effect/rpc';
import { Migrator, SqlClient, SqlSchema } from 'effect/sql';

import { Migrations } from './Migrations.ts';

export const Auction = Entity.make('Auction', [
  Rpc.make('Create', {
    payload: { session: SessionDigest, title: AuctionTitle, terms: AuctionTerms },
    success: AuctionView,
    error: AuctionIdTaken,
  }),
  Rpc.make('Watch', {
    payload: { session: SessionDigest },
    success: RpcSchema.Stream(AuctionView, AuctionNotFound),
  }),
  Rpc.make('Join', {
    payload: { session: SessionDigest, name: BidderName },
    success: AuctionView,
    error: JoinAuctionError,
  }),
  Rpc.make('Start', {
    payload: { session: SessionDigest },
    success: AuctionView,
    error: StartAuctionError,
  }),
  Rpc.make('Bid', {
    payload: { session: SessionDigest, bidId: BidId, amount: Rupees },
    success: AuctionView,
    error: PlaceBidError,
  }),
]);

const StoredAuction = Schema.Struct({
  title: AuctionTitle,
  ...AuctionTerms.fields,
  host: SessionDigest,
});
type StoredAuction = typeof StoredAuction.Type;

const sameAuction = Schema.toEquivalence(StoredAuction);

const StoredBidder = Schema.Struct({ id: BidderId, name: BidderName, session: SessionDigest });
type StoredBidder = typeof StoredBidder.Type;

const AuctionRecord = Schema.Struct({
  ...StoredAuction.fields,
  opened: Schema.OptionFromNullOr(Schema.DateTimeUtcFromMillis),
});
type AuctionRecord = typeof AuctionRecord.Type;

const StoredAcceptedBid = AcceptedBid.mapFields((fields) => ({
  ...fields,
  at: Schema.DateTimeUtcFromMillis,
}));

const StoredBid = Schema.Struct({
  ...StoredAcceptedBid.fields,
  rejection: Schema.OptionFromNullOr(Schema.fromJsonString(BidRejection)),
});

const keepAlive = '25 seconds';

const termsOf = ({ startingPrice, minimumRaise, duration }: StoredAuction): AuctionTerms => ({
  startingPrice,
  minimumRaise,
  duration,
});

const roleOf = (
  auction: StoredAuction,
  bidders: ReadonlyArray<StoredBidder>,
  session: SessionDigest,
): AuctionRole => {
  if (auction.host === session) {
    return AuctionRole.cases.Host.make({});
  }
  const bidder = bidders.find((bidder) => bidder.session === session);
  return bidder === undefined
    ? AuctionRole.cases.Guest.make({})
    : AuctionRole.cases.Bidder.make({ bidderId: bidder.id });
};

interface AuctionState {
  readonly auction: AuctionRecord;
  readonly bids: ReadonlyArray<AcceptedBid>;
}

const scheduleOf = ({ auction, bids }: AuctionState) =>
  Option.map(auction.opened, (opened) => ({
    opened,
    deadline: deadlineOf(auction, { opened, bids }),
  }));

const phaseAt = (now: DateTime.Utc, state: AuctionState): AuctionPhase =>
  Option.match(scheduleOf(state), {
    onNone: () => AuctionPhase.cases.Waiting.make({}),
    onSome: ({ opened, deadline }) =>
      DateTime.isLessThan(now, deadline)
        ? AuctionPhase.cases.Open.make({ opened, bids: state.bids })
        : AuctionPhase.cases.Closed.make({ closedAt: deadline, bids: state.bids }),
  });

const presenceOf = (
  bidders: ReadonlyArray<StoredBidder>,
  watchers: ReadonlyArray<SessionDigest>,
  caller: SessionDigest,
): Presence => ({
  bidders: bidders.filter((bidder) => watchers.includes(bidder.session)).map(({ id }) => id),
  spectators: Array.dedupe(watchers).filter(
    (session) => session !== caller && !bidders.some((bidder) => bidder.session === session),
  ).length,
});

const rejectionOf = (
  bidderId: BidderId,
  amount: Rupees,
  terms: AuctionTerms,
  bids: ReadonlyArray<AcceptedBid>,
): Option.Option<BidRejection> => {
  if (isLeader(bids, bidderId)) {
    return Option.some(new AlreadyLeading());
  }
  const minimum = minimumBid(terms, bids);
  return amount < minimum ? Option.some(new BidTooLow({ minimum })) : Option.none();
};

const closeOf = (current: Option.Option<AuctionState>): Stream.Stream<void> =>
  Option.match(Option.flatMap(current, scheduleOf), {
    onNone: () => Stream.empty,
    onSome: ({ deadline }) =>
      Stream.fromEffect(
        DateTime.now.pipe(Effect.flatMap((now) => Effect.sleep(DateTime.distance(now, deadline)))),
      ),
  });

const migrate = Migrator.make({});

export const AuctionLayer = Auction.toLayer(
  Effect.gen(function* () {
    const sql = yield* SqlClient.SqlClient;
    const address = yield* Entity.CurrentAddress;
    const auctionId = AuctionId.make(address.entityId);
    yield* migrate({ loader: Migrations }).pipe(Effect.orDie);

    const findAuction = SqlSchema.findOneOption({
      Request: Schema.Void,
      Result: AuctionRecord,
      execute: () =>
        sql`SELECT title, starting_price, minimum_raise, duration, host, opened FROM auction`,
    });

    const insertAuction = SqlSchema.void({
      Request: StoredAuction,
      execute: (auction) =>
        sql`INSERT INTO auction (id, title, starting_price, minimum_raise, duration, host)
          VALUES (1, ${auction.title}, ${auction.startingPrice}, ${auction.minimumRaise}, ${auction.duration}, ${auction.host})`,
    });

    const recordOpening = SqlSchema.void({
      Request: Schema.DateTimeUtcFromMillis,
      execute: (opened) => sql`UPDATE auction SET opened = ${opened}`,
    });

    const findBidders = SqlSchema.findAll({
      Request: Schema.Void,
      Result: StoredBidder,
      execute: () => sql`SELECT id, name, session FROM bidder ORDER BY id`,
    });

    const insertBidder = SqlSchema.void({
      Request: StoredBidder.mapFields(({ session, name }) => ({ session, name })),
      execute: ({ session, name }) =>
        sql`INSERT INTO bidder (session, name) VALUES (${session}, ${name})`,
    });

    const findBid = SqlSchema.findOneOption({
      Request: BidId,
      Result: StoredBid,
      execute: (id) => sql`SELECT id, bidder_id, amount, at, rejection FROM bid WHERE id = ${id}`,
    });

    const findAcceptedBids = SqlSchema.findAll({
      Request: Schema.Void,
      Result: StoredAcceptedBid,
      execute: () =>
        sql`SELECT id, bidder_id, amount, at FROM bid WHERE rejection IS NULL ORDER BY seq DESC`,
    });

    const insertBid = SqlSchema.void({
      Request: StoredBid,
      execute: (bid) =>
        sql`INSERT INTO bid (id, bidder_id, amount, at, rejection)
          VALUES (${bid.id}, ${bid.bidderId}, ${bid.amount}, ${bid.at}, ${bid.rejection})`,
    });

    const load = Effect.all({
      auction: findAuction(),
      bidders: findBidders(),
      bids: findAcceptedBids(),
    }).pipe(
      Effect.map(({ auction, bidders, bids }) =>
        Option.map(auction, (auction) => ({ auction, bidders, bids })),
      ),
    );

    const initial = yield* Effect.orDie(load);
    const state = yield* SubscriptionRef.make(initial);
    const watchers = yield* SubscriptionRef.make<ReadonlyArray<SessionDigest>>([]);
    const refresh = Effect.flatMap(load, (next) => SubscriptionRef.set(state, next));
    const currentState = SubscriptionRef.get(state).pipe(
      Effect.flatMap((current) => Effect.fromOption(current, () => new AuctionNotFound())),
    );

    const viewFor = (session: SessionDigest) =>
      Effect.all([currentState, SubscriptionRef.get(watchers), DateTime.now]).pipe(
        Effect.map(([current, sessions, now]): AuctionView => {
          const { auction, bidders } = current;
          return {
            auctionId,
            title: auction.title,
            terms: termsOf(auction),
            bidders: bidders.map(({ id, name }) => ({ id, name })),
            role: roleOf(auction, bidders, session),
            phase: phaseAt(now, current),
            presence: presenceOf(bidders, sessions, session),
          };
        }),
      );

    return Auction.of({
      Create: Effect.fn('Auction.Create')(
        function* ({ payload: { session, title, terms } }) {
          const auction = { title, ...terms, host: session };
          const existing = yield* SubscriptionRef.get(state);
          if (Option.isNone(existing)) {
            yield* insertAuction(auction);
            yield* refresh;
          } else if (!sameAuction(existing.value.auction, auction)) {
            return yield* new AuctionIdTaken();
          }
          return yield* viewFor(session);
        },
        Effect.catchTag(['SqlError', 'SchemaError', 'AuctionNotFound'], Effect.die),
      ),
      Watch: ({ payload: { session } }) =>
        Rpc.fork(
          Stream.unwrap(
            Effect.acquireRelease(SubscriptionRef.update(watchers, Array.append(session)), () =>
              SubscriptionRef.update(watchers, (all) => Array.remove(all, all.indexOf(session))),
            ).pipe(
              Effect.as(
                Stream.zipLatest(
                  SubscriptionRef.changes(state),
                  SubscriptionRef.changes(watchers),
                ).pipe(
                  Stream.switchMap(([current]) =>
                    Stream.merge(Stream.tick(keepAlive), closeOf(current)),
                  ),
                  Stream.mapEffect(() => viewFor(session)),
                ),
              ),
            ),
          ),
        ),
      Join: Effect.fn('Auction.Join')(
        function* ({ payload: { session, name } }) {
          const current = yield* currentState;
          const { auction, bidders } = current;
          if (auction.host === session) {
            return yield* new HostCannotJoin();
          }
          if (!bidders.some((bidder) => bidder.session === session)) {
            const now = yield* DateTime.now;
            if (phaseAt(now, current)._tag === 'Closed') {
              return yield* new AuctionClosed();
            }
            if (
              bidders.some((bidder) => bidder.name.toLocaleLowerCase() === name.toLocaleLowerCase())
            ) {
              return yield* new BidderNameTaken();
            }
            yield* insertBidder({ session, name });
            yield* refresh;
          }
          return yield* viewFor(session);
        },
        Effect.catchTag(['SqlError', 'SchemaError'], Effect.die),
      ),
      Start: Effect.fn('Auction.Start')(
        function* ({ payload: { session } }) {
          const { auction } = yield* currentState;
          if (auction.host !== session) {
            return yield* new OnlyHostCanStart();
          }
          if (Option.isNone(auction.opened)) {
            const now = yield* DateTime.now;
            yield* recordOpening(now);
            yield* refresh;
          }
          return yield* viewFor(session);
        },
        Effect.catchTag(['SqlError', 'SchemaError'], Effect.die),
      ),
      Bid: Effect.fn('Auction.Bid')(
        function* ({ payload: { session, bidId, amount } }) {
          const current = yield* currentState;
          const { auction, bidders, bids } = current;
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
          const schedule = scheduleOf(current);
          if (Option.isNone(schedule) || !DateTime.isLessThan(now, schedule.value.deadline)) {
            return yield* new BiddingNotOpen();
          }
          const rejection = rejectionOf(bidder.id, amount, termsOf(auction), bids);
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

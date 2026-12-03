import { assert, describe, it } from '@effect/vitest';
import { AppRpcs } from '@sellmylot/contracts/AppRpcs';
import { InternalServerError } from '@sellmylot/contracts/lib/Errors';
import { RpcDefectBoundaryMiddleware } from '@sellmylot/contracts/lib/Middleware';
import { AuctionIdTaken } from '@sellmylot/contracts/modules/Auction/Errors';
import { AuctionRpcs } from '@sellmylot/contracts/modules/Auction/Rpcs';
import { AuctionId, AuctionView } from '@sellmylot/contracts/modules/Auction/Schemas';
import { CurrentSession, SessionMiddleware } from '@sellmylot/contracts/modules/Session/Middleware';
import { SessionDigest } from '@sellmylot/contracts/modules/Session/Schemas';
import { Effect, Fiber, Layer, Stream } from 'effect';
import { SecureRandom } from 'effect/crypto';
import { RpcTest } from 'effect/rpc';
import { TestClock } from 'effect/testing';
import { Renderer } from 'effect/ui';
import { Story, TestQuery } from 'effect/ui/testing';

import { AppRpcClient } from '../../AppRpcClient.ts';
import {
  AuctionForm,
  CreateAuction,
  CreateAuctionPageEvents,
  CreateAuctionPageLogic,
  CreateAuctionPageMessage,
} from './CreateAuctionPageLogic.ts';
import { auctionId, waitingAuction } from './Fixtures.ts';

const errorId = '0193a1b2-0000-7000-8000-0000000000ff';

const filledIn = Effect.map(Story.make(CreateAuctionPageLogic, {}), (s) =>
  s
    .send(CreateAuctionPageMessage.UpdatedField({ field: 'title', value: '  Vintage lamp ' }))
    .send(CreateAuctionPageMessage.UpdatedField({ field: 'startingPrice', value: '500' })),
);

describe('CreateAuctionPageLogic', () => {
  it.effect('refuses a form with missing or invalid fields', () =>
    Effect.gen(function* () {
      const s = yield* Story.make(CreateAuctionPageLogic, {});
      s.send(CreateAuctionPageMessage.UpdatedField({ field: 'title', value: '   ' }))
        .send(CreateAuctionPageMessage.UpdatedField({ field: 'minimumRaise', value: '0.5' }))
        .send(CreateAuctionPageMessage.SubmittedForm())
        .expectNone();

      const fields = AuctionForm.validate(s.model.form).fields;
      assert.strictEqual(s.model.submission._tag, 'Idle');
      assert.strictEqual(fields.title._tag, 'Invalid');
      assert.strictEqual(fields.startingPrice._tag, 'Invalid');
      assert.strictEqual(fields.minimumRaise._tag, 'Invalid');
      assert.strictEqual(fields.minutes._tag, 'Valid');
    }),
  );

  it.effect('holds the terms to ₹1 crore and 24 hours', () =>
    Effect.gen(function* () {
      const s = yield* filledIn;
      s.send(CreateAuctionPageMessage.UpdatedField({ field: 'startingPrice', value: '10000001' }))
        .send(CreateAuctionPageMessage.UpdatedField({ field: 'minutes', value: '1441' }))
        .send(CreateAuctionPageMessage.SubmittedForm())
        .expectNone();

      const { startingPrice, minutes } = AuctionForm.validate(s.model.form).fields;
      assert.deepStrictEqual(startingPrice._tag === 'Invalid' ? startingPrice.errors : [], [
        'Enter whole rupees from ₹1 to ₹1,00,00,000',
      ]);
      assert.deepStrictEqual(minutes._tag === 'Invalid' ? minutes.errors : [], [
        'Enter whole minutes, up to 24 hours',
      ]);
    }),
  );

  it.effect('creates an auction from the decoded terms and announces it', () =>
    Effect.gen(function* () {
      const s = yield* filledIn;
      s.send(CreateAuctionPageMessage.SubmittedForm()).expectExact(CreateAuction);

      assert.deepStrictEqual(s.pending[0]?.command.args, {
        title: 'Vintage lamp',
        terms: waitingAuction().terms,
      });
      s.resolve(
        CreateAuction,
        CreateAuctionPageMessage.SucceededCreateAuction({ auctionId }),
      ).emitted(CreateAuctionPageEvents.CreatedAuction({ auctionId }));
    }),
  );

  it.effect('ignores a second submit while saving', () =>
    Effect.gen(function* () {
      const s = yield* filledIn;
      s.send(CreateAuctionPageMessage.SubmittedForm())
        .expectExact(CreateAuction)
        .keepPending(CreateAuction)
        .send(CreateAuctionPageMessage.SubmittedForm());
      assert.strictEqual(s.pending.length, 1);
      s.resolve(
        CreateAuction,
        CreateAuctionPageMessage.SucceededCreateAuction({ auctionId }),
      ).emitted(CreateAuctionPageEvents.CreatedAuction({ auctionId }));
    }),
  );

  it.effect('keeps the form when the server fails and lets the user try again', () =>
    Effect.gen(function* () {
      const s = yield* filledIn;
      s.send(CreateAuctionPageMessage.SubmittedForm()).resolve(
        CreateAuction,
        CreateAuctionPageMessage.FailedCreateAuction({
          error: new InternalServerError({ errorId }),
        }),
      );
      assert.strictEqual(s.model.form.values.title, '  Vintage lamp ');
      assert.strictEqual(s.model.submission._tag, 'Failed');
      s.send(CreateAuctionPageMessage.SubmittedForm()).expectExact(CreateAuction);
      s.resolve(
        CreateAuction,
        CreateAuctionPageMessage.SucceededCreateAuction({ auctionId }),
      ).emitted(CreateAuctionPageEvents.CreatedAuction({ auctionId }));
    }),
  );
});

const session = SessionDigest.make('s'.repeat(43));

const serverLayer = (
  create: (auctionId: AuctionId) => Effect.Effect<AuctionView, AuctionIdTaken>,
) =>
  Layer.mergeAll(
    AuctionRpcs.toLayer({
      'Auction.Create': ({ auctionId }) => create(auctionId),
      'Auction.Watch': () => Stream.die('unused'),
      'Auction.Join': () => Effect.die('unused'),
      'Auction.Start': () => Effect.die('unused'),
      'Auction.Bid': () => Effect.die('unused'),
    }),
    Layer.succeed(
      SessionMiddleware,
      SessionMiddleware.of((effect) => effect.pipe(Effect.provideService(CurrentSession, session))),
    ),
    Layer.succeed(
      RpcDefectBoundaryMiddleware,
      RpcDefectBoundaryMiddleware.of((effect) =>
        effect.pipe(Effect.catchDefect(() => Effect.fail(new InternalServerError({ errorId })))),
      ),
    ),
  );

const createAuction = (
  create: (auctionId: AuctionId) => Effect.Effect<AuctionView, AuctionIdTaken>,
) =>
  Effect.gen(function* () {
    const run = yield* CreateAuction;
    return yield* run({ title: 'Vintage lamp', terms: waitingAuction().terms });
  }).pipe(
    Effect.provide(
      Layer.mergeAll(
        CreateAuction.layer.pipe(
          Layer.provide(Layer.effect(AppRpcClient, RpcTest.makeClient(AppRpcs))),
          Layer.provide([serverLayer(create), SecureRandom.layerWebCrypto]),
        ),
        TestQuery.layer(),
        Layer.succeed(Renderer.Refs, { lookup: () => Effect.succeedNone }),
      ),
    ),
  );

describe('CreateAuction', () => {
  it.effect('retries a server failure with the same auction ID', () =>
    Effect.gen(function* () {
      const attempts: Array<AuctionId> = [];
      const fiber = yield* Effect.forkChild(
        createAuction((auctionId) =>
          Effect.suspend(() => {
            attempts.push(auctionId);
            return attempts.length === 1
              ? Effect.die('storage unavailable')
              : Effect.succeed({ ...waitingAuction(), auctionId });
          }),
        ),
      );
      yield* TestClock.adjust('1 second');
      const message = yield* Fiber.join(fiber);
      assert(message._tag === 'SucceededCreateAuction');
      const { auctionId } = message;

      assert.strictEqual(attempts.length, 2);
      assert.strictEqual(attempts[0], auctionId);
      assert.strictEqual(attempts[1], auctionId);
    }),
  );

  it.effect('does not retry a taken auction ID', () =>
    Effect.gen(function* () {
      let attempts = 0;
      const message = yield* createAuction(() =>
        Effect.suspend(() => {
          attempts += 1;
          return Effect.fail(new AuctionIdTaken());
        }),
      );

      assert(message._tag === 'FailedCreateAuction');
      assert.instanceOf(message.error, AuctionIdTaken);
      assert.strictEqual(attempts, 1);
    }),
  );
});

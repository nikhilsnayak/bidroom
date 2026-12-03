import { assert, describe, it } from '@effect/vitest';
import { auctionId } from '@sellmylot/client-runtime/modules/Auction/Fixtures';
import { ShareAuction } from '@sellmylot/client-runtime/modules/Auction/HostControlsLogic';
import { Effect, Layer, Stream } from 'effect';
import { Renderer } from 'effect/ui';
import { TestHtmlHost } from 'effect/ui/html/testing';
import { Toaster } from 'effect/ui/kit';
import { TestQuery } from 'effect/ui/testing';
import { afterEach, vi } from 'vite-plus/test';

import { ShareAuctionLayer } from './ShareAuction.ts';

const share = (writeText: (text: string) => Promise<void>) => {
  vi.stubGlobal('navigator', { clipboard: { writeText } });
  vi.stubGlobal('location', { origin: 'https://sellmylot.example' });
  return Effect.gen(function* () {
    const run = yield* ShareAuction;
    yield* run({ auctionId });
    const toaster = yield* Toaster;
    return yield* toaster.requests.pipe(Stream.take(1), Stream.runCollect);
  }).pipe(
    Effect.provide(
      Layer.mergeAll(
        ShareAuctionLayer.pipe(Layer.provideMerge(Toaster.layer)),
        TestQuery.layer(),
        TestHtmlHost.layer(),
        Layer.succeed(Renderer.Refs, { lookup: () => Effect.succeedNone }),
      ),
    ),
  );
};

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('ShareAuction', () => {
  it.effect('copies the auction link and says so', () =>
    Effect.gen(function* () {
      const copied: Array<string> = [];
      const requests = yield* share(async (text) => {
        copied.push(text);
      });
      assert.deepStrictEqual(copied, [`https://sellmylot.example/auctions/${auctionId}`]);
      assert.deepStrictEqual(
        requests.map((request) =>
          request._tag === 'RequestedAdd'
            ? { title: request.toast.title, type: request.toast.type }
            : request,
        ),
        [{ title: 'Link copied', type: undefined }],
      );
    }),
  );

  it.effect('says when the browser refuses to copy', () =>
    Effect.gen(function* () {
      const requests = yield* share(() => Promise.reject(new Error('denied')));
      assert.deepStrictEqual(
        requests.map((request) =>
          request._tag === 'RequestedAdd'
            ? { title: request.toast.title, type: request.toast.type }
            : request,
        ),
        [{ title: "Couldn't copy the link", type: 'error' }],
      );
    }),
  );
});

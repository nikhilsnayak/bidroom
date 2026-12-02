import * as Cloudflare from '@alchemy.run/cloudflare';
import * as AlchemyCloudflareCluster from '@effect/platform-cloudflare/AlchemyCloudflareCluster';
import { Effect, Layer } from 'effect';

import { HttpApp } from '#internal/AppLayer.ts';
import { AuctionRoom, AuctionRoomLayer } from '#modules/AuctionRoom/AuctionRoom.ts';

export default class Backend extends Cloudflare.Worker<Backend>()(
  'Backend',
  {
    main: import.meta.url,
    compatibility: { date: '2026-10-26', flags: ['new_module_registry'] },
    dev: { port: 1337, strictPort: true },
  },
  Effect.gen(function* () {
    const cluster = yield* AlchemyCloudflareCluster.make({
      entities: [AuctionRoom],
      layer: Layer.merge(AuctionRoomLayer, HttpApp.layer),
    });
    return { fetch: cluster.provide(Effect.flatten(HttpApp)) };
  }),
) {}

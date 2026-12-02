import * as Cloudflare from '@alchemy.run/cloudflare';
import * as AlchemyCloudflareCluster from '@effect/platform-cloudflare/AlchemyCloudflareCluster';
import { Config, Effect, Layer, Logger } from 'effect';

import { HttpApp } from '#internal/AppLayer.ts';
import { snakeCaseColumns } from '#internal/lib/db/ColumnNames.ts';
import { AuctionRoom, AuctionRoomLayer } from '#modules/AuctionRoom/AuctionRoom.ts';

const LogFormat = Config.Literals(['json', 'pretty'], 'LOG_FORMAT').pipe(
  Config.withDefault('json'),
);

export default class Backend extends Cloudflare.Worker<Backend>()(
  'Backend',
  {
    main: import.meta.url,
    compatibility: { date: '2026-10-26', flags: ['new_module_registry'] },
    dev: { port: 1337, strictPort: true },
  },
  Effect.gen(function* () {
    const logFormat = yield* LogFormat;
    const loggers = new Set([logFormat === 'pretty' ? Logger.consolePretty() : Logger.consoleJson]);
    const cluster = yield* AlchemyCloudflareCluster.make({
      entities: [AuctionRoom],
      layer: Layer.merge(AuctionRoomLayer, HttpApp.layer),
      durableObjectSqlClient: snakeCaseColumns,
    });
    return {
      fetch: cluster
        .provide(Effect.flatten(HttpApp))
        .pipe(Effect.provideService(Logger.CurrentLoggers, loggers)),
    };
  }).pipe(Effect.provide(Cloudflare.Telemetry())),
) {}

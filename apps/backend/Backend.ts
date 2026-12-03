import * as Cloudflare from '@alchemy.run/cloudflare';
import * as AlchemyCloudflareCluster from '@effect/platform-cloudflare/AlchemyCloudflareCluster';
import { Config, Effect, Layer, Logger } from 'effect';

import { snakeCaseColumns } from '#lib/db/ColumnNames.ts';
import { WebOrigin } from '#lib/http/WebOrigin.ts';
import { Auction, AuctionLayer } from '#modules/Auction/Auction.ts';

import { HttpApp } from './src/AppLayer.ts';

const LogFormat = Config.Literals(['json', 'pretty'], 'LOG_FORMAT').pipe(
  Config.withDefault('json'),
);

const WebOriginUrl = Config.URL('WEB_ORIGIN');

export default class Backend extends Cloudflare.Worker<Backend>()(
  'Backend',
  {
    name: 'sellmylot-backend',
    main: import.meta.url,
    compatibility: { date: '2026-11-17' },
    dev: { port: 1337, strictPort: true },
  },
  Effect.gen(function* () {
    const logFormat = yield* LogFormat;
    const webOrigin = yield* WebOriginUrl;
    const loggers = new Set([logFormat === 'pretty' ? Logger.consolePretty() : Logger.consoleJson]);
    const cluster = yield* AlchemyCloudflareCluster.make({
      entities: [Auction],
      layer: Layer.merge(AuctionLayer, HttpApp.layer).pipe(
        Layer.provide(Layer.succeed(WebOrigin, webOrigin.origin)),
      ),
      durableObjectSqlClient: snakeCaseColumns,
    });
    return {
      fetch: cluster
        .provide(Effect.flatten(HttpApp))
        .pipe(Effect.provideService(Logger.CurrentLoggers, loggers)),
    };
  }).pipe(Effect.provide(Cloudflare.Telemetry())),
) {}

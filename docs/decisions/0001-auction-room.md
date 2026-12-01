# Host one Effect Cluster entity per auction room on Cloudflare

**Status** Accepted

Bid validation, the deadline, and winner selection all depend on the same room history. Each room needs one authority that survives any participant disconnecting.

Use an Effect Cluster entity addressed by room ID for the full auction lifecycle. Run it directly on Cloudflare with `@effect/platform-cloudflare`. The adapter maps each entity instance to a Durable Object and exposes its SQLite storage to entity handlers. The Worker serves as the entry point. Use the same room identity for commands, reconnects, and the final result.

The adapter supplies persisted messaging and alarm-backed scheduled delivery. Bidroom owns the auction data and rules. In particular, a retried bid must have one durable outcome, and closing must account for every on-time submission even if validation is still pending. A browser countdown is display state. The room determines eligibility and publishes the winner.

During implementation, verify where durable receipt time and order are captured and how closing observes pending submissions. Handler start time alone cannot implement the agreed cutoff. Live delivery must also let a reconnecting browser recover the committed view after a missed update.

The auction uses room-local Durable Object SQLite; Bidroom has no shared database. The vendored adapter is reference material. See the [adapter capability table](../../vendor/effect/packages/platform/cloudflare/README.md) and [auction rules](../auction.md).

## Live delivery spike

Verified locally under `pnpm dev` on branch `spike/live-room`. A volatile entity stream RPC, re-exposed as a streaming browser RPC over HTTP NDJSON, delivered each write to an open watcher within tens of milliseconds, survived 75 seconds of silence, and kept the room responsive after 30 watchers connected and dropped.

- The browser RPC server is built inside the cluster layer, because its handlers need the cluster's `Sharding`.
- An open watch is a running handler, so the room entity needs handler concurrency above 1. Writes then need their own serialization.
- A watcher keeps the room's Durable Object from hibernating.
- Not yet verified when deployed: the Cloudflare edge likely closes responses idle for about 100 seconds, so plan a keep-alive and a client that re-subscribes and reloads the room view.

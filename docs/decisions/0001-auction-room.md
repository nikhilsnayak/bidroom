# Host one Effect Cluster entity per auction room on Cloudflare

**Status** Accepted

Bid validation, the deadline, and winner selection all depend on the same room history. Each room needs one authority that survives any participant disconnecting.

Use an Effect Cluster entity addressed by room ID for the full auction lifecycle. Run it directly on Cloudflare with `@effect/platform-cloudflare`. The adapter maps each entity instance to a Durable Object and exposes its SQLite storage to entity handlers. The Worker serves as the entry point. Use the same room identity for commands, reconnects, and the final result.

The adapter supplies persisted messaging and alarm-backed scheduled delivery. Bidroom owns the auction data and rules. In particular, a retried bid must have one durable outcome, and closing must account for every on-time submission even if validation is still pending. A browser countdown is display state. The room determines eligibility and publishes the winner.

During implementation, verify where durable receipt time and order are captured and how closing observes pending submissions. Handler start time alone cannot implement the agreed cutoff. Live delivery must also let a reconnecting browser recover the committed view after a missed update.

The auction uses room-local Durable Object SQLite; Bidroom has no shared database. The vendored adapter is reference material. See the [adapter capability table](../../vendor/effect/packages/platform/cloudflare/README.md) and [auction rules](../auction.md).

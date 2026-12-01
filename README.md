# Bidroom

A real-time auction platform built with Cloudflare, Alchemy, Vite+, and Effect.

## The stack

| Tool                                      | Used for                                                                         |
| ----------------------------------------- | -------------------------------------------------------------------------------- |
| [Cloudflare](https://www.cloudflare.com/) | Workers for hosting, D1 for storage                                              |
| [Alchemy](https://alchemy.run/)           | Local development and deployment from [alchemy.run.ts](alchemy.run.ts)           |
| [Vite+](https://viteplus.dev/)            | Formatting, linting, tests, and builds                                           |
| [Effect](https://effect.website/)         | [Effect UI](https://ui.effect.website/) for the frontend, Effect RPC for the API |
| [Drizzle](https://orm.drizzle.team/)      | Database schema, migrations, and queries                                         |

The [web app](apps/web) and [backend](apps/backend) share the [API contracts](packages/contracts). The RPC client, queries, commands, and component logic live in [client-runtime](packages/client-runtime), so the web app only adds its views.

## Local setup

Use the Node.js version in [.node-version](.node-version) and the pnpm version in [package.json](package.json).

```sh
pnpm install
pnpm dev
```

The pinned Effect and Effect UI sources under `vendor/` are reference material. Run `pnpm vendor:sync all` from a clean checkout to update them.

Open [localhost:5173](http://localhost:5173). The backend listens on port `1337`.

## Deployment

Run `pnpm run ready` to check formatting and types, lint the code, run tests, and build the app. Before your first deployment, connect your Cloudflare account to the default Alchemy profile.

```sh
pnpm exec alchemy profile
pnpm deploy
```

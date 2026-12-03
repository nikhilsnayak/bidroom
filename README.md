# SellMyLot

[![CI](https://github.com/nikhilsnayak/sellmylot/actions/workflows/ci.yml/badge.svg)](https://github.com/nikhilsnayak/sellmylot/actions/workflows/ci.yml)

Create an auction, share the link, and everyone bids live. The highest bid wins when the clock runs out, and a bid in the last 10 seconds sets the clock back to 10 seconds.

Try it at [sellmylot-web.nikhilsnayak.workers.dev](https://sellmylot-web.nikhilsnayak.workers.dev).

https://github.com/user-attachments/assets/1eda9c56-6ba6-47b2-818f-cdb1e7d4bf3d

## How it works

- Each auction is an Effect Cluster entity on its own Durable Object, with its own SQLite database. It handles one write at a time, in arrival order, and is the only authority on bids, the deadline, and the winner.
- The browser and the backend share Effect Schema contracts. Every RPC declares its typed errors, and the browser and the backend compute the deadline with the same function.
- Every viewer watches the auction through a streaming Effect RPC over HTTP, with a heartbeat and automatic reconnects.
- Every request is safe to retry: each bid has its own ID and one durable outcome.

See [the auction rules](docs/auction.md) for the full contract.

## The stack

| Tool                                      | Used for                                                                         |
| ----------------------------------------- | -------------------------------------------------------------------------------- |
| [Cloudflare](https://www.cloudflare.com/) | Workers for hosting                                                              |
| [Alchemy](https://alchemy.run/)           | Local development and deployment from [alchemy.run.ts](alchemy.run.ts)           |
| [Vite+](https://viteplus.dev/)            | Formatting, linting, tests, and builds                                           |
| [Effect](https://effect.website/)         | [Effect UI](https://ui.effect.website/) for the frontend, Effect RPC for the API |

The [web app](apps/web) and [backend](apps/backend) share the [API contracts](packages/contracts). The RPC client and shared client logic live in [client-runtime](packages/client-runtime).

## Local setup

Use the Node.js version in [.node-version](.node-version) and the pnpm version in [package.json](package.json).

```sh
pnpm install
pnpm dev
```

The pinned Effect sources under `vendor/` are reference material. Run `pnpm vendor:sync all` from a clean checkout to update them.

Open [localhost:5173](http://localhost:5173). The backend listens on port `1337`.

## Deployment

Run `pnpm run ready` to check formatting and types, lint the code, run tests, and build the app. Before your first deployment, connect your Cloudflare account to the default Alchemy profile.

```sh
pnpm exec alchemy profile
WEB_ORIGIN=https://sellmylot-web.<account>.workers.dev pnpm deploy
```

`WEB_ORIGIN` is the web app's origin, the only one the backend accepts requests from. The Workers are named `sellmylot-web` and `sellmylot-backend`, so the web app's URL is known before the first deploy; `<account>` is your `workers.dev` subdomain. Deploying without `WEB_ORIGIN` stops with a configuration error. Pass it on every deploy, and change it when the web app moves to a custom domain.

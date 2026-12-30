---
description: >-
  Work on Funkloch: run it locally, the architecture, the checks and test layers, screenshots and releases.
---

# Development

Requires Bun 1.4 or newer.

```sh
git clone https://github.com/firsttris/funkloch && cd funkloch
bun install
bun run demo          # http://localhost:8090 with the demo network, no login
```

With your own network: `ZIGBEE2MQTT_MQTT_URL=… OTBR_URL=… bun run dev`.

## Stack

Bun, TanStack Start (React, rendered by TanStack Redact) with Router, Query and Table, Zod, SQLite
(`bun:sqlite`) with Drizzle, mqtt.js, Tailwind 4 with Radix and lucide, uPlot, Paraglide (German
and English), Biome, Vitest, Playwright.

`bun run build` bundles everything into `dist/`, which `serve.ts` serves with `Bun.serve`, so the
image needs no `node_modules`. On SIGTERM or SIGINT it logs
`shutting down`, closes the server, stops adapters and jobs,
writes what is buffered and exits with 0.

## Architecture

```
src/adapters/   zigbee2mqtt (MQTT), otbr (REST), matter (WebSocket to matterjs-server: Thread and
                Wi-Fi): protocol → observations, score formula per protocol
src/core/       pure functions: score, reachability, rollups, trend, events, patterns, notify, layout
src/db/         Drizzle schema, migrations, storing observations, queries, jobs' database side
src/jobs/       the scheduler: reachability and signal every minute, rollup and trend hourly,
                retention and patterns at 3 a.m.
src/server/     runtime (adapters → ingest → database), auth, live updates (SSE), notifications,
                views (shape the pages' data), server functions
src/routes/     the pages and /healthz, /readyz, /api/live, /api/events.csv, /api/backup
src/demo/       the demo network
```

The core knows no protocols:

- Each adapter delivers devices, readings, availability, topologies and channel scans as
  `Observation`s.
- A new network is a new adapter with its own `ProtocolMeta` (labels, raw unit, score formula).
- One adapter can deliver several protocols (Matter: Thread and Wi-Fi).
- Two can describe the same devices (OTBR and Matter for Thread): their device lists carry a
  `source`, and the ingest merges them field by field (`mergeDescribed` in `src/core/devices.ts`).

The rules for code changes are in [CLAUDE.md](https://github.com/firsttris/funkloch/blob/main/CLAUDE.md).

## Checks

```sh
bun run typecheck                    # Paraglide compile + tsc --noEmit
bunx biome ci .
bun run test                         # unit, database, API and contract tests
bun run build
bun run e2e                          # Playwright against the demo and a server with login
MQTT_TEST_URL=mqtt://localhost:1883 bun run test:integration   # needs a broker
cd website && bun install --frozen-lockfile && bun run build && bun run typecheck && bun run check:dist  # docs/ or website/
```

| Layer | Where | What |
|---|---|---|
| Unit | next to the code in `src/core`, `src/adapters` | formulas, parsing, decisions; property tests with fast-check |
| Database | `src/db/*.test.ts` | real SQLite files |
| API | `tests/api` | the pages' data from the seeded demo at a fixed time |
| Contract | `tests/contract` | every recorded Zigbee2MQTT message, OTBR answer and matterjs-server message passes the schemas |
| Integration | `tests/integration` | the Zigbee adapter and MQTT notifications against Mosquitto |
| E2E | `tests/e2e` | Chromium, Firefox and WebKit against the demo; login and settings; in CI in two halves at once |
| Container | CI, when `docker/`, `serve.ts`, the package files, `vite.config.ts` or the migrations change | the image starts on amd64 and arm64, each on its own runner, and `/healthz` turns green |

## Fixtures

Recordings from real networks keep the schemas honest: see [Recording fixtures](recording.md).

## Releases

**Actions → Bump version → Run workflow** raises the version and pushes the tag. The tag starts
**Release**:

1. all checks, unless main's CI already ran them for the code,
2. the image `tristanteu/funkloch` for amd64 and arm64 on Docker Hub,
3. the GitHub release.

## Screenshots

**Update screenshots** renews `docs/screenshots` from the demo after every push to main that touches
the app (`src/`, `public/`, texts, screenshot test or packages), and by hand under **Actions**. Its
commit starts no other workflow.

`bun run screenshots` runs the demo standing still at one moment (`FUNKLOCH_DEMO_NOW`), so a picture
changes only when the look does. The pictures show the English interface.

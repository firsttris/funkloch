<div align="center">

<h1>Funkloch finds the weak spots in your smart home network.</h1>

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/screenshots/hero-dark.png">
  <img src="docs/screenshots/hero.png" alt="Funkloch network map: the coordinator on top, each router with the devices that connect through it, signal bars on every link, a weak link that many devices hang on marked as a bottleneck" width="900">
</picture>

**Signal history for every Zigbee2MQTT, Thread and Matter device, self-hosted: for anyone whose sensor in the cellar keeps dropping out.**

Funkloch records the signal quality of every device over time and shows which ones get worse over days, which drop
out and how they are connected, instead of one snapshot. One Docker container next to Zigbee2MQTT, your OpenThread
Border Router or your Matter server; read-only, no cloud, open source.

[![CI](https://github.com/firsttris/funkloch/actions/workflows/ci.yml/badge.svg)](https://github.com/firsttris/funkloch/actions/workflows/ci.yml)
[![Release](https://img.shields.io/github/v/release/firsttris/funkloch?logo=github&label=release)](https://github.com/firsttris/funkloch/releases/latest)
[![License: AGPL-3.0](https://img.shields.io/badge/license-AGPL--3.0-blue)](LICENSE)
[![Docs](https://img.shields.io/badge/docs-firsttris.github.io%2Ffunkloch-4f46e5?logo=astro&logoColor=white)](https://firsttris.github.io/funkloch/)
[![Docker pulls](https://img.shields.io/docker/pulls/tristanteu/funkloch?logo=docker&logoColor=white)](https://hub.docker.com/r/tristanteu/funkloch)

[Why?](#why-funkloch) •
[Features](#features) •
[Quick start](#quick-start) •
[FAQ](#faq) •
[Documentation](https://firsttris.github.io/funkloch/) •
[Development](#development)

🖼️ **[Tour in pictures](https://firsttris.github.io/funkloch/)**: device list, history, network map and heatmap, without installing anything

🤖 **Let an agent set it up**: give Claude Code or another coding agent this repository and SSH access to your server, see [Quick start](#quick-start)

<sub>Deutsch: Funkloch zeichnet die Signalqualität jedes Zigbee2MQTT-, Thread- und Matter-Geräts über die Zeit auf, selbst gehostet und nur lesend. Die Oberfläche gibt es auf Deutsch und Englisch, die [Dokumentation](https://firsttris.github.io/funkloch/) auf Englisch.</sub>

</div>

> [!WARNING]
> **Set the password right after the first start:** until the admin password is set, anyone who reaches port 8090
> can set it (or start with `FUNKLOCH_ADMIN_PASSWORD`). Don't open the port itself to the internet; put Funkloch behind a reverse proxy on its own sub-domain
> (see [Behind a reverse proxy](https://firsttris.github.io/funkloch/installation.html#behind-a-reverse-proxy)).

## Why Funkloch?

**A dead spot shows up in the history long before the device is gone.**

Zigbee2MQTT shows the LQI of each device and a network map on request, the OpenThread Border Router its neighbor
table. Both are snapshots: they don't tell you that the sensor in the cellar has been getting worse since Friday, or
that the socket on the terrace drops every evening. Funkloch keeps every reading and points out what changes.

**For whom?** Anyone running Zigbee2MQTT, an OpenThread Border Router or matterjs-server (the server behind Home
Assistant's Matter integration) on a Linux server, NAS or Raspberry Pi with Docker or Podman, amd64 or arm64. One
network is enough; each one is on when its variable is set.

- **History instead of a snapshot**: every message is kept, condensed to hourly medians for a year
- **Early warning**: falling trends, devices that go silent, evenings that are always weak and parent changes stand
  out before a device is gone, with a message by ntfy, webhook or MQTT
- **Every network in one list**: Zigbee, Thread and Wi-Fi on one 0–100 % scale, each chart in its own raw unit
  (LQI, RSSI), see [Signal, trend and reachability](https://firsttris.github.io/funkloch/signal.html)
- **Read-only**: Funkloch never switches, pairs or reconfigures anything, see [Does Funkloch change anything?](#faq)

## Features

Briefly per area; the details are on the linked page of the [documentation](https://firsttris.github.io/funkloch/).

| Area | What Funkloch does |
|---|---|
| 📶 [Device list](https://firsttris.github.io/funkloch/signal.html#traffic-light) | Traffic light per device from the median of the last hour, sparkline of 24 hours or 7 days, 72-hour trend, last seen and the parent it is connected through; battery level; worst devices first, sortable by column, search, filter by protocol and room; 2.4 GHz energy scan per channel 11–26 |
| 📈 [Device history](https://firsttris.github.io/funkloch/signal.html) | Raw value chart (LQI or RSSI) with every message for 24 hours, hourly median with min–max band for 7 and 30 days, offline stretches and the weak threshold; messages per hour, parent changes, connections, events; a name and rules of your own per device (muted, ignored, other limits) |
| 🕸️ [Network map](https://firsttris.github.io/funkloch/repeaters.html#how-the-way-to-the-root-is-drawn) | Zigbee mesh, Thread network and Wi-Fi access points as a tree with signal bars on every link; search, "problems only", a device's way to the coordinator lit up, older snapshots to compare; bottlenecks drawn thick, with where a router in between would help |
| 📡 [Repeaters](https://firsttris.github.io/funkloch/repeaters.html) | Which devices connect through a new Zigbee or Thread router, since when, and whether their signal got better; a router check on each router's page: how many devices use it, how strong its way to the coordinator is, whether others already cover its area |
| 🗓️ [Heatmap](https://firsttris.github.io/funkloch/signal.html#recurring-patterns) | Every device by hour over 7 or 30 days, with recurring weak hours (the socket that drops every evening) and slow declines pointed out |
| 🧵 [Thread](https://firsttris.github.io/funkloch/thread.html) | Topology and RSSI from the OTBR REST API, router names from their diagnostics, transmit errors from the MAC counters with a warning from 5 % a day; a device under a new extended address keeps its history when the border router reports its EUI-64, otherwise **Settings → Device names** merges the old entry into the new one or removes it; children of a router that does not answer the diagnostics show *Status unknown* instead of going offline |
| 🔔 [Events and notifications](https://firsttris.github.io/funkloch/notifications.html) | Offline and back, status unknown, below threshold, falling trend, recurring pattern, transmit errors, low battery, parent or role change, new or removed device, new network address, bridge offline, noisy channel; CSV export; notes on what you changed with a before and after comparison; ntfy, webhook (JSON) or MQTT with a wait time, one message when many devices fail at once that names the router they are behind, a weekly report, in German or English |

Also: one admin password ([argon2](https://firsttris.github.io/funkloch/installation.html#first-start)) with
sessions in the database, [one SQLite file](https://firsttris.github.io/funkloch/installation.html#backup-and-data)
(raw readings for 14 days, hourly values for a year, both adjustable), German and English interface in light and
dark, a [health check](https://firsttris.github.io/funkloch/installation.html#health-check) at `/healthz`, a
[demo network](#faq) without devices of your own, and a [recorder](https://firsttris.github.io/funkloch/recording.html)
for fixtures from your own network.

### Thread behind any border router

Not every Thread network has an OpenThread Border Router with a REST API: Apple TV, HomePod, Google Nest and Aqara
hubs keep theirs closed. Through [matterjs-server](https://firsttris.github.io/funkloch/matter.html) the Matter
devices report their own neighbor tables, so the mesh shows up behind any border router, Matter devices on Wi-Fi get
their RSSI, and every Matter device its name, maker, battery and reachability. Next to the OTBR, Matter names the
Thread devices the border router only knows by address.

## Screenshots

<table>
  <tr>
    <td colspan="2"><a href="docs/screenshots/devices.png?raw=true"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/screenshots/devices-dark.png"><img src="docs/screenshots/devices.png" alt="Funkloch device list: Zigbee and Thread devices with signal bar, 24-hour sparkline, trend, last seen and parent device, worst first"></picture></a><br><sub><b>Devices</b>: every device with traffic light, sparkline and trend, worst first</sub></td>
  </tr>
  <tr>
    <td width="50%"><a href="docs/screenshots/device.png?raw=true"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/screenshots/device-dark.png"><img src="docs/screenshots/device.png" alt="Funkloch device detail: LQI history of a Zigbee temperature sensor over 7 days with min–max band, offline stretch and weak threshold"></picture></a><br><sub><b>Device history</b>: 7 days of LQI with offline stretch and weak threshold</sub></td>
    <td width="50%"><a href="docs/screenshots/network.png?raw=true"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/screenshots/network-dark.png"><img src="docs/screenshots/network.png" alt="Funkloch network map of a Zigbee mesh: the coordinator on top, routers below with their devices, signal bars on every link"></picture></a><br><sub><b>Network map</b>: the mesh as a tree, signal bars on every link</sub></td>
  </tr>
  <tr>
    <td width="50%"><a href="docs/screenshots/heatmap.png?raw=true"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/screenshots/heatmap-dark.png"><img src="docs/screenshots/heatmap.png" alt="Funkloch heatmap: signal quality of every Zigbee and Thread device by hour over 7 days, with a recurring evening dropout"></picture></a><br><sub><b>Heatmap</b>: the socket that drops every evening</sub></td>
    <td width="50%"><a href="docs/screenshots/events.png?raw=true"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/screenshots/events-dark.png"><img src="docs/screenshots/events.png" alt="Funkloch events: offline, weak signal, falling trend and parent changes by day, with notification rules for ntfy, webhook and MQTT"></picture></a><br><sub><b>Events</b>: what changed, with notifications by ntfy, webhook or MQTT</sub></td>
  </tr>
  <tr>
    <td width="50%"><a href="docs/screenshots/router.png?raw=true"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/screenshots/router-dark.png"><img src="docs/screenshots/router.png" alt="Funkloch router check of an ESP32-C6 Zigbee router in the cellar: no device uses it, its neighbors cover the area, its way to the coordinator is weak"></picture></a><br><sub><b>Router check</b>: does this repeater do its job?</sub></td>
    <td width="50%"><a href="docs/screenshots/thread-router.png?raw=true"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/screenshots/thread-router-dark.png"><img src="docs/screenshots/thread-router.png" alt="Funkloch Thread router: transmit errors per hour over 7 days from the MAC counters, about 10 % against a threshold of 5 %"></picture></a><br><sub><b>Thread router</b>: transmit errors per hour from the MAC counters</sub></td>
  </tr>
</table>

## Funkloch and the alternatives

Funkloch is made for watching signal quality over time, not for controlling devices; it runs next to the tools you
already have and changes nothing in them.

| | What it is | Where Funkloch differs |
|---|---|---|
| [Zigbee2MQTT frontend](https://www.zigbee2mqtt.io/guide/usage/frontend.html) | Controls devices, shows the current LQI and a network map | Keeps the history and trend of every device and older network maps to compare |
| [Home Assistant](https://www.home-assistant.io/) | Home automation with entity history | Linkquality history only per entity, no mesh history, nothing for Thread links |
| [OTBR web UI](https://openthread.io/guides/border-router) | The border router's own pages | Thread topology and RSSI over time, next to Zigbee |
| Prometheus + Grafana with an exporter | General monitoring | No exporters and dashboards to set up, Thread and Matter included |

## Quick start

Funkloch is one container, `tristanteu/funkloch` for amd64 and arm64, that keeps everything in one SQLite file in
`/data` and listens on port 8090. You need a Linux server, NAS or Raspberry Pi with Docker or Podman that reaches
the MQTT broker of Zigbee2MQTT, the REST API of your OpenThread Border Router or the WebSocket of matterjs-server.

Pick the way that suits your server:

- **Docker Compose:** the `compose.yml` below, then `docker compose up -d`. Without host networking, see
  [Docker Compose](https://firsttris.github.io/funkloch/installation.html#docker-compose).
- **Podman Quadlet:** `funkloch.container` with auto-update under
  [Podman Quadlet](https://firsttris.github.io/funkloch/installation.html#podman-quadlet).
- **Just try it:** `docker run --rm -p 8090:8090 -e FUNKLOCH_DEMO=1 tristanteu/funkloch` starts a demo network
  of 21 devices with 30 days of history, no login.
- **From an agent:** Give Claude Code or another coding agent this repository and SSH access to your server and
  say: "Set up Funkloch on my server next to Zigbee2MQTT, following the
  [installation guide](https://firsttris.github.io/funkloch/installation.html)."

```yaml
services:
  funkloch:
    image: tristanteu/funkloch:latest
    network_mode: host
    volumes:
      - funkloch-data:/data
    environment:
      ZIGBEE2MQTT_MQTT_URL: mqtt://localhost:1883   # empty: Zigbee off
      OTBR_URL: http://localhost:8081               # empty: Thread off
      MATTER_SERVER_URL: ws://localhost:5580/ws     # empty: Matter off
      TZ: Europe/Berlin
    restart: unless-stopped
volumes:
  funkloch-data:
```

Then open **http://&lt;host&gt;:8090** and set the admin password. Broker login, base topic, intervals and every
other variable are under [Environment variables](https://firsttris.github.io/funkloch/installation.html#environment-variables),
reverse proxies under [Behind a reverse proxy](https://firsttris.github.io/funkloch/installation.html#behind-a-reverse-proxy),
updates under [Update](https://firsttris.github.io/funkloch/installation.html#update).

> [!IMPORTANT]
> The whole history is in one file, `/data/funkloch.db` in the `funkloch-data` volume. Keep the volume when you
> update or recreate the container, and back it up: stop the container and copy `funkloch.db` with its `-wal` and
> `-shm` files, see [Backup and data](https://firsttris.github.io/funkloch/installation.html#backup-and-data).

## FAQ

<details>
<summary><b>What does Funkloch cost?</b></summary>

The software is free (AGPL-3.0). It runs on the server that already runs Zigbee2MQTT or your border router. A
commercial license without the AGPL's obligations is available via [teufel-it.de](https://teufel-it.de).
</details>

<details>
<summary><b>Does Funkloch change anything in my Zigbee or Thread network?</b></summary>

No. It only listens to Zigbee2MQTT over MQTT, reads the OTBR REST API and matterjs-server's WebSocket. The only
requests it sends are the Zigbee2MQTT network map (at most hourly, every 6 hours by default), OTBR diagnostics and
Matter attribute reads (neighbor tables and Wi-Fi signal, every 15 minutes by default); it never writes an attribute
or commissions a device.
</details>

<details>
<summary><b>Does it work without Thread or without Zigbee?</b></summary>

Yes. Each network is on when its variable is set; with one network the protocol filter disappears.
</details>

<details>
<summary><b>Which Thread border routers work?</b></summary>

- **Through the REST API:** those running the OpenThread Border Router (ot-br-posix), including the Home Assistant
  add-on. Newer images give RSSI per device; older ones only the topology. Details:
  [Thread](https://firsttris.github.io/funkloch/thread.html).
- **Through Matter:** any border router (Apple, Google, Aqara, …), since the Matter devices report their own
  neighbor tables to matterjs-server. Details: [Matter](https://firsttris.github.io/funkloch/matter.html).
</details>

<details>
<summary><b>How do I get notified when a Zigbee device goes offline?</b></summary>

Set up ntfy, a webhook or MQTT under **Events → Notifications**. Funkloch waits 60 minutes by default, so a short
dropout sends nothing. See [Events and notifications](https://firsttris.github.io/funkloch/notifications.html).
</details>

<details>
<summary><b>Does a new repeater actually help?</b></summary>

The repeater's page counts the devices that connect through it and since when, the device pages mark the parent
change in the chart, and the heatmap turns from red to green from that day. See
[Repeaters](https://firsttris.github.io/funkloch/repeaters.html).
</details>

<details>
<summary><b>Can I try it without my own network?</b></summary>

Yes: `docker run --rm -p 8090:8090 -e FUNKLOCH_DEMO=1 tristanteu/funkloch` starts with a demo network of 21 devices
and 30 days of history.
</details>

<details>
<summary><b>I forgot the admin password.</b></summary>

Start once with `FUNKLOCH_RESET_PASSWORD=1`: it removes the password and every session, and the next visit sets a
new one. Remove the variable again afterwards. See
[First start](https://firsttris.github.io/funkloch/installation.html#first-start).
</details>

## Documentation

Everything in detail, with search: **https://firsttris.github.io/funkloch/**. To get going
[Installation](https://firsttris.github.io/funkloch/installation.html), for each network
[Zigbee2MQTT](https://firsttris.github.io/funkloch/zigbee2mqtt.html), [Thread](https://firsttris.github.io/funkloch/thread.html)
and [Matter](https://firsttris.github.io/funkloch/matter.html), for the numbers behind the pages
[Signal, trend and reachability](https://firsttris.github.io/funkloch/signal.html), and
[Events and notifications](https://firsttris.github.io/funkloch/notifications.html) with the payload of each channel.

## Development

[![TypeScript](https://img.shields.io/badge/TypeScript-3178c6?logo=typescript&logoColor=white)](https://www.typescriptlang.org)
[![Bun](https://img.shields.io/badge/Bun-000000?logo=bun&logoColor=white)](https://bun.sh)
[![TanStack](https://img.shields.io/badge/TanStack-Start%20%7C%20Router-ff4154?logo=reactquery&logoColor=white)](https://tanstack.com/start)
[![React](https://img.shields.io/badge/React-149eca?logo=react&logoColor=white)](https://react.dev)
[![Vite](https://img.shields.io/badge/Vite-646cff?logo=vite&logoColor=white)](https://vite.dev)
[![SQLite](https://img.shields.io/badge/SQLite-Drizzle-003b57?logo=sqlite&logoColor=white)](https://orm.drizzle.team)

Requires Bun 1.4 or newer and Git. Bun is runtime and package manager at once.

```bash
git clone https://github.com/firsttris/funkloch && cd funkloch
bun install
bun run demo          # http://localhost:8090 with the demo network, no login
```

With your own network: `ZIGBEE2MQTT_MQTT_URL=… OTBR_URL=… bun run dev`. Stack, architecture, test layers and
releases are under [Development](https://firsttris.github.io/funkloch/development.html), fixtures from your own
network under [Recording fixtures](https://firsttris.github.io/funkloch/recording.html).

| Folder | Content |
|---|---|
| `src/adapters` | Zigbee2MQTT (MQTT), OTBR (REST), Matter (WebSocket to matterjs-server: Thread and Wi-Fi): protocol to observations, score formula per protocol |
| `src/core` | Pure functions: score, reachability, rollups, trend, events, patterns, notifications, layout |
| `src/db` | Drizzle schema, migrations, storing observations, queries |
| `src/jobs` | The scheduler: reachability and signal every minute, rollup and trend hourly, retention and patterns at 3 a.m. |
| `src/server` | Runtime (adapters to ingest to database), login, live updates (SSE), notifications, the pages' data |
| `src/routes` | The pages and `/healthz`, `/readyz`, `/api/backup`, `/api/live`, `/api/events.csv` |
| `src/demo` | The demo network |
| `docs` | The documentation |
| `website` | Builds `docs` into the website, with Astro Starlight |

## Contributing

Issues and pull requests are welcome. A good bug report names the Zigbee2MQTT version, OTBR image or matterjs-server
version and, for parsing problems, includes a short recording from `bun run record`
([Recording fixtures](https://firsttris.github.io/funkloch/recording.html)). Please run
`bun run typecheck && bunx biome ci . && bun run test` before opening a pull request; the other checks are under
[Development](https://firsttris.github.io/funkloch/development.html#checks).

---

<div align="center">

⭐ **Like Funkloch?** A [star on GitHub](https://github.com/firsttris/funkloch) helps others find it.

[Report a bug](https://github.com/firsttris/funkloch/issues/new) &nbsp;·&nbsp; [Request a feature](https://github.com/firsttris/funkloch/issues/new) &nbsp;·&nbsp; [Documentation](https://firsttris.github.io/funkloch/) &nbsp;·&nbsp; [Docker Hub](https://hub.docker.com/r/tristanteu/funkloch)

<sub>License: <a href="LICENSE">AGPL-3.0</a> · © Tristan Teufel and contributors<br>
Changed versions you pass on or run for others must offer their source code under the AGPL; a commercial license without these obligations is available via <a href="https://teufel-it.de">teufel-it.de</a>.<br>
Funkloch is not affiliated with Zigbee2MQTT, the Connectivity Standards Alliance, the Thread Group, OpenThread, matter.js or the Open Home Foundation.</sub>

</div>

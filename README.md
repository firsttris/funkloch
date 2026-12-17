<div align="center">

<img src="public/favicon.svg" alt="Funkloch logo" width="72">

<h1>Funkloch: signal history for Zigbee2MQTT, Thread and Matter devices</h1>

**A self-hosted dashboard that records the signal quality of every Zigbee2MQTT, Thread (OpenThread Border Router) and Matter (matterjs-server, Thread and Wi-Fi) device over time.**<br>
It shows which devices get worse over days, which drop out and how they are connected, instead of one snapshot.<br>
One Docker container next to Zigbee2MQTT, your OTBR or your Matter server, read-only, no cloud, open source.

[![CI](https://github.com/firsttris/funkloch/actions/workflows/ci.yml/badge.svg)](https://github.com/firsttris/funkloch/actions/workflows/ci.yml)
[![Release](https://img.shields.io/github/v/release/firsttris/funkloch?logo=github&label=release)](https://github.com/firsttris/funkloch/releases/latest)
[![Docker pulls](https://img.shields.io/docker/pulls/tristanteu/funkloch?logo=docker&logoColor=white)](https://hub.docker.com/r/tristanteu/funkloch)
[![Image Size](https://img.shields.io/docker/image-size/tristanteu/funkloch/latest?logo=docker&logoColor=white&label=image)](https://hub.docker.com/r/tristanteu/funkloch)
[![Docs](https://img.shields.io/badge/docs-firsttris.github.io%2Ffunkloch-4f46e5?logo=materialformkdocs&logoColor=white)](https://firsttris.github.io/funkloch/)
[![License: AGPL-3.0](https://img.shields.io/badge/license-AGPL--3.0-blue)](LICENSE)
<br>
[![Zigbee2MQTT 1.x | 2.x](https://img.shields.io/badge/Zigbee2MQTT-1.x%20%7C%202.x-ffc135?logo=zigbee&logoColor=black)](https://firsttris.github.io/funkloch/zigbee2mqtt.html)
[![Thread: OpenThread Border Router](https://img.shields.io/badge/Thread-OpenThread%20Border%20Router-3b4fb5)](https://firsttris.github.io/funkloch/thread.html)
[![Matter: matterjs-server](https://img.shields.io/badge/Matter-matterjs--server-0f766e)](https://firsttris.github.io/funkloch/matter.html)
[![amd64 | arm64](https://img.shields.io/badge/image-amd64%20%7C%20arm64-2496ed?logo=docker&logoColor=white)](https://firsttris.github.io/funkloch/installation.html)
[![Bun](https://img.shields.io/badge/Bun-1.4-000000?logo=bun&logoColor=white)](https://bun.sh/)
[![TanStack Start](https://img.shields.io/badge/TanStack%20Start-React%2019-20232a?logo=react&logoColor=61dafb)](https://tanstack.com/start)
[![SQLite](https://img.shields.io/badge/SQLite-one%20file-003b57?logo=sqlite&logoColor=white)](https://firsttris.github.io/funkloch/installation.html#backup-and-data)
[![TypeScript](https://img.shields.io/badge/TypeScript-strict-3178c6?logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Deutsch | English](https://img.shields.io/badge/UI-Deutsch%20%7C%20English-1d4ed8)](https://firsttris.github.io/funkloch/)

```bash
docker run -d --name funkloch --network host -v funkloch-data:/data \
  -e ZIGBEE2MQTT_MQTT_URL=mqtt://localhost:1883 tristanteu/funkloch
```

[Install](#-install) •
[Features](#-features) •
[Screenshots](#-screenshots) •
[Alternatives](#-funkloch-and-the-alternatives) •
[FAQ](#-faq) •
[Documentation](https://firsttris.github.io/funkloch/)

<img src="docs/screenshots/hero.png" alt="Funkloch network map: the coordinator on top, each router with the devices that connect through it, signal bars on every link, a weak link that many devices hang on marked as a bottleneck" width="900">

</div>

## 💡 Why Funkloch?

Zigbee2MQTT shows the LQI of each device and a network map on request, the OpenThread Border Router
its neighbor table. Both are snapshots: they don't tell you that the sensor in the cellar has been
getting worse since Friday, or that the socket on the terrace drops every evening.

- **History instead of a snapshot**: every message is kept, condensed to hourly medians for a year.
- **Early warning**: falling trends, devices that go silent, evenings that are always weak and
  parent changes stand out before a device is gone, with a message by ntfy, webhook or MQTT.
- **Every network in one list**: Zigbee, Thread and Wi-Fi on one 0–100 % scale, each chart in its
  own raw unit (LQI, RSSI).
- **Thread behind any border router**: through matterjs-server, Matter devices report their own
  neighbor tables, so the mesh shows up behind an Apple TV, a HomePod, a Nest hub or an Aqara hub
  too, and Matter devices on Wi-Fi get their RSSI.
- **Read-only**: Funkloch never switches, pairs or reconfigures anything.

Runs on any Linux server, NAS or Raspberry Pi that runs Docker or Podman (amd64 and arm64).

## 🚀 Install

With Podman Quadlet (`~/.config/containers/systemd/funkloch.container`):

```ini
[Container]
Image=docker.io/tristanteu/funkloch:latest
Network=host
Volume=funkloch-data:/data
Environment=ZIGBEE2MQTT_MQTT_URL=mqtt://localhost:1883
Environment=OTBR_URL=http://localhost:8081
Environment=MATTER_SERVER_URL=ws://localhost:5580/ws
Environment=TZ=Europe/Berlin
AutoUpdate=registry

[Install]
WantedBy=default.target
```

Or with Docker Compose:

```yaml
services:
  funkloch:
    image: tristanteu/funkloch:latest
    network_mode: host
    volumes:
      - funkloch-data:/data
    environment:
      ZIGBEE2MQTT_MQTT_URL: mqtt://localhost:1883
      OTBR_URL: http://localhost:8081
      MATTER_SERVER_URL: ws://localhost:5580/ws
      TZ: Europe/Berlin
    restart: unless-stopped
volumes:
  funkloch-data:
```

Then open `http://<host>:8090` and set the admin password. Each network is on when its variable is
set:

| Variable | Meaning | Default |
|---|---|---|
| `ZIGBEE2MQTT_MQTT_URL` | MQTT broker of Zigbee2MQTT, e.g. `mqtt://localhost:1883`; empty: Zigbee off | |
| `ZIGBEE2MQTT_MQTT_USER`, `ZIGBEE2MQTT_MQTT_PASSWORD` | broker login | |
| `ZIGBEE2MQTT_BASE_TOPIC` | Zigbee2MQTT base topic | `zigbee2mqtt` |
| `OTBR_URL` | REST API of the OpenThread Border Router, e.g. `http://localhost:8081`; empty: Thread off | |
| `MATTER_SERVER_URL` | WebSocket of matterjs-server, e.g. `ws://localhost:5580/ws`; empty: Matter off | |
| `PORT` | port of the web UI | `8090` |
| `TZ` | time zone for day boundaries | `UTC` |
| `FUNKLOCH_DEMO` | `1` starts with a demo network instead | |

Reverse proxy, backups, password reset and every variable: [installation guide](https://firsttris.github.io/funkloch/installation.html).

## ✨ Features

### 📶 Device list

- **Traffic light** per device from the median of the last hour: good, fair, weak, offline.
- **Sparkline** of the last 24 hours or 7 days, **trend** over 72 hours, last seen and the
  **parent** it is connected through; worst devices first, filter by protocol.
- **2.4 GHz energy scan**: interference per channel 11–26, the Zigbee and Thread channels marked.
- **Matter**: names, makers, battery and reachability of every Matter device from matterjs-server;
  next to the OTBR it names the Thread devices the border router only knows by address.

### 📈 Device history

- **Raw value chart** (LQI or RSSI): every message for 24 hours, hourly median with min–max band
  for 7 and 30 days, offline stretches and the weak threshold drawn in.
- **Messages per hour**, **parent changes**, **connections** and the device's **events**.
- **Names**: Thread routers named after the model their diagnostics report, and a name of your own
  set right on the device's page.
- **New addresses**: a Thread device that comes back under a new extended address keeps its history
  and name when the border router reports its EUI-64; otherwise merge the old entry into the new one
  (or remove it) under Settings → Device names.
- **Transmit errors** of Thread routers from their MAC counters: how often the channel was busy,
  per hour over 7 days, with a warning from 5 % a day.

### 🕸️ Network map and heatmap

- **Network map** of the Zigbee mesh, the Thread network and the Wi-Fi access points as a tree: the coordinator on top,
  each router with the devices that talk through it, signal bars on every link, problems in red.
  The routers wrap into rows to fit the screen, so the map shows at full size on a phone too.
  Drag and zoom, search, "problems only", a device's way to the coordinator lit up on hover, older
  snapshots to compare.
- **Repeaters**: see which devices connect through a new Zigbee or Thread router, since when, and
  whether their signal got better; repeaters without sensors get a history from the network map.
- **Router check**: each router's page says whether it does its job: how many devices go through
  it, how strong its way to the coordinator is, whether other routers already cover its area, and
  where it would do more.
- **Bottlenecks**: a weak link that many devices hang on is named on the overview and drawn thick
  on the map, with where a router in between would help.
- **Heatmap** of every device by hour over 7 or 30 days, with **recurring weak hours** (the socket
  that drops every evening) and **slow declines** pointed out.

### 🔔 Events and notifications

- **Events**: offline and back, below threshold, falling trend, recurring pattern, many transmit
  errors, parent or role change, new or removed device, bridge offline, noisy channel; CSV export.
- **Notifications** by **ntfy**, **webhook** (JSON) or **MQTT**, with a wait time for offline and
  weak signal, one message per device and hour, in German or English.

### 🔒 Self-hosted

- **Login** with one admin password (argon2), sessions in the database.
- **One SQLite file**: raw readings for 14 days, hourly values for a year, both adjustable.
- **German and English** interface, light and dark: as the system is set or chosen in the header,
  which also shows the version that runs.

## 📸 Screenshots

<table>
  <tr>
    <td><img src="docs/screenshots/devices.png" alt="Funkloch device list: Zigbee and Thread devices with signal bar, 24-hour sparkline, trend, last seen and parent device, worst first"></td>
    <td><img src="docs/screenshots/device.png" alt="Funkloch device detail: LQI history of a Zigbee temperature sensor over 7 days with min–max band, offline stretch and weak threshold"></td>
  </tr>
  <tr>
    <td><img src="docs/screenshots/network.png" alt="Funkloch network map of a Zigbee mesh: the coordinator on top, routers below with their devices, signal bars on every link"></td>
    <td><img src="docs/screenshots/heatmap-dark.png" alt="Funkloch heatmap in dark mode: signal quality of every Zigbee and Thread device by hour over 7 days, with a recurring evening dropout"></td>
  </tr>
  <tr>
    <td><img src="docs/screenshots/events.png" alt="Funkloch events: offline, weak signal, falling trend and parent changes by day, with notification rules for ntfy, webhook and MQTT"></td>
    <td><img src="docs/screenshots/router.png" alt="Funkloch router check of an ESP32-C6 Zigbee router in the cellar: no device uses it, its neighbors cover the area, its way to the coordinator is weak"></td>
  </tr>
  <tr>
    <td><img src="docs/screenshots/thread-router-dark.png" alt="Funkloch Thread router in dark mode: transmit errors per hour over 7 days from the MAC counters, about 10 % against a threshold of 5 %"></td>
  </tr>
</table>

## 🔀 Funkloch and the alternatives

Funkloch is made for watching signal quality over time, not for controlling devices.

| | What it is | Where Funkloch differs |
|---|---|---|
| [Zigbee2MQTT frontend](https://www.zigbee2mqtt.io/guide/usage/frontend.html) | controls devices, shows current LQI and a network map | keeps the history and trends of every device |
| [Home Assistant](https://www.home-assistant.io/) | home automation with entity history | linkquality history only per entity, no mesh history, nothing for Thread links |
| [OTBR web UI](https://openthread.io/guides/border-router) | the border router's own pages | Thread topology and RSSI over time, next to Zigbee |
| Prometheus + Grafana with an exporter | general monitoring | no setup of exporters and dashboards, Thread included |

## ❓ FAQ

### Does Funkloch change anything in my Zigbee or Thread network?

No. It only listens to Zigbee2MQTT over MQTT, reads the OTBR REST API and matterjs-server's
WebSocket. The only requests it sends are the Zigbee2MQTT network map (at most hourly, every 6 hours
by default), OTBR diagnostics and Matter attribute reads (neighbor tables and Wi-Fi signal, every 15
minutes by default); it never writes an attribute or commissions a device.

### Does it work without Thread or without Zigbee?

Yes. Each network is on when its variable is set; with one network the protocol filter disappears.

### Which Thread border routers work?

Through the REST API: those running the OpenThread Border Router (ot-br-posix), including the
Home Assistant add-on. Newer images give RSSI per device; older ones only the topology. Details:
[Thread](https://firsttris.github.io/funkloch/thread.html).

Through Matter: any border router (Apple, Google, Aqara, …), since the Matter devices report their
own neighbor tables to matterjs-server, the server behind Home Assistant's Matter integration.
Details: [Matter](https://firsttris.github.io/funkloch/matter.html).

### How do I get notified when a Zigbee device goes offline?

Set up ntfy, a webhook or MQTT under **Events → Notifications**. Funkloch waits 60 minutes by
default, so a short dropout sends nothing. See [notifications](https://firsttris.github.io/funkloch/notifications.html).

### Can I try it without my own network?

Yes: `docker run --rm -p 8090:8090 -e FUNKLOCH_DEMO=1 tristanteu/funkloch` starts with a demo
network of 21 devices and 30 days of history.

## 📚 Documentation

The full documentation, with search, is at **[firsttris.github.io/funkloch](https://firsttris.github.io/funkloch/)**.

| | |
|---|---|
| [Installation](https://firsttris.github.io/funkloch/installation.html) | Quadlet, Compose, variables, reverse proxy, backup, password reset |
| [Zigbee2MQTT](https://firsttris.github.io/funkloch/zigbee2mqtt.html) | what Funkloch reads and the one request it sends |
| [Thread (OTBR)](https://firsttris.github.io/funkloch/thread.html) | REST API, older images, names |
| [Matter](https://firsttris.github.io/funkloch/matter.html) | matterjs-server: Thread behind any border router, Wi-Fi devices, together with the OTBR |
| [Signal, trend and reachability](https://firsttris.github.io/funkloch/signal.html) | score formulas, traffic light, trend, offline rule, patterns |
| [Repeaters](https://firsttris.github.io/funkloch/repeaters.html) | which devices use a repeater, Zigbee2MQTT settings for silent routers |
| [Events and notifications](https://firsttris.github.io/funkloch/notifications.html) | rules, ntfy, webhook and MQTT payload |
| [Development](https://firsttris.github.io/funkloch/development.html) | building, checks, architecture, releases |

## 🛠️ Development

Requires Bun 1.4 or newer.

```bash
git clone https://github.com/firsttris/funkloch && cd funkloch
bun install
bun run demo          # http://localhost:8090 with the demo network
```

Bun, TanStack Start (React, rendered by TanStack Redact), TanStack Router, Query and Table, Zod,
SQLite with Drizzle, mqtt.js, Tailwind 4, uPlot, Paraglide (German and English). Architecture, tests and releases:
[Development](https://firsttris.github.io/funkloch/development.html); fixtures from your own network:
[Recording fixtures](https://firsttris.github.io/funkloch/recording.html).

## 🤝 Contributing

Issues and pull requests are welcome. A good bug report names the Zigbee2MQTT version, OTBR image or matterjs-server version
and, for parsing problems, includes a short recording from `bun run record`. Please run
`bun run typecheck && bunx biome ci . && bun run test` before opening a pull request.

---

<div align="center">

⭐ Like Funkloch? A [star on GitHub](https://github.com/firsttris/funkloch) helps others find it.<br>
🐛 [Report a bug](https://github.com/firsttris/funkloch/issues/new) · 💡 [Request a feature](https://github.com/firsttris/funkloch/issues/new)

<sub>License: <a href="LICENSE">AGPL-3.0</a> · © Tristan Teufel and contributors<br>
Changed versions you pass on or run for others must offer their source code under the AGPL; a commercial license without these obligations is available via <a href="https://teufel-it.de">teufel-it.de</a>.<br>
Funkloch is not affiliated with Zigbee2MQTT, the Connectivity Standards Alliance, the Thread Group, OpenThread, matter.js or the Open Home Foundation.</sub>

</div>

---
description: >-
  Install Funkloch with Podman Quadlet or Docker Compose: environment variables, first password, reverse proxy, health checks, backup and updates.
---

# Installation

Funkloch is one container image for amd64 and arm64, `tristanteu/funkloch` on Docker Hub. It keeps
everything in one SQLite file in `/data` and listens on port 8090. Start it with
[Podman](#podman-quadlet) or [Docker Compose](#docker-compose), then
[set your password](#first-start).

Set only the variables of the networks you have, see [Environment variables](#environment-variables).

## Podman Quadlet

Save as `~/.config/containers/systemd/funkloch.container` (rootless) or
`/etc/containers/systemd/funkloch.container`:

```ini
[Unit]
Description=Funkloch

[Container]
Image=docker.io/tristanteu/funkloch:latest
ContainerName=funkloch
Network=host
Volume=funkloch-data:/data
Environment=ZIGBEE2MQTT_MQTT_URL=mqtt://localhost:1883
Environment=ZIGBEE2MQTT_MQTT_USER=funkloch
Environment=ZIGBEE2MQTT_MQTT_PASSWORD=secret
Environment=OTBR_URL=http://localhost:8081
Environment=MATTER_SERVER_URL=ws://localhost:5580/ws
Environment=TZ=Europe/Berlin
AutoUpdate=registry

[Service]
Restart=always

[Install]
WantedBy=default.target
```

```sh
systemctl --user daemon-reload
systemctl --user start funkloch
```

`podman auto-update` pulls new releases; to run it on a timer,
`systemctl --user enable --now podman-auto-update.timer`.

## Docker Compose

```yaml
services:
  funkloch:
    image: tristanteu/funkloch:latest
    container_name: funkloch
    network_mode: host
    volumes:
      - funkloch-data:/data
    environment:
      ZIGBEE2MQTT_MQTT_URL: mqtt://localhost:1883
      ZIGBEE2MQTT_MQTT_USER: funkloch
      ZIGBEE2MQTT_MQTT_PASSWORD: secret
      OTBR_URL: http://localhost:8081
      MATTER_SERVER_URL: ws://localhost:5580/ws
      TZ: Europe/Berlin
    restart: unless-stopped

volumes:
  funkloch-data:
```

With `network_mode: host`, `localhost` is the server itself. Without it, publish the port
(`ports: ["8090:8090"]`) and use addresses the container can reach, such as the broker's container
name in the same Compose network.

> [!NOTE]
> **Using a host folder instead of a volume?** The container runs as user `bun` (uid 1000), so run
> `chown 1000:1000 ./data`, or with Podman use `Volume=./data:/data:U` (`:U,Z` under SELinux).
> Otherwise Funkloch stops at start with
> `Funkloch (uid 1000) cannot write to /data (owned by …)` and names the fix.

## First start

Open `http://<host>:8090` and set the admin password (at least 10 characters).

> [!WARNING]
> Do this right after the start: until then anyone who reaches the port can set it. Or set
> `FUNKLOCH_ADMIN_PASSWORD` as the first password, so `/setup` is never open.

You stay signed in for 30 days per browser.

### Forgot the password?

1. Start once with `FUNKLOCH_RESET_PASSWORD=1`. It removes the password and all sessions.
2. Set a new one on the next visit, or with `FUNKLOCH_ADMIN_PASSWORD`.
3. Remove `FUNKLOCH_RESET_PASSWORD` again.

## Environment variables

A network is on when its variable is set. Everything else has a default.

| Variable | Meaning | Default |
|---|---|---|
| `ZIGBEE2MQTT_MQTT_URL` | MQTT broker of Zigbee2MQTT, e.g. `mqtt://localhost:1883` or `mqtts://…`; empty: Zigbee off | |
| `ZIGBEE2MQTT_MQTT_USER`, `ZIGBEE2MQTT_MQTT_PASSWORD` | broker login | |
| `ZIGBEE2MQTT_BASE_TOPIC` | Zigbee2MQTT base topic | `zigbee2mqtt` |
| `ZIGBEE2MQTT_NETWORKMAP_HOURS` | hours between network maps until changed in the settings, at least 1 | `6` |
| `OTBR_URL` | REST API of the OpenThread Border Router, e.g. `http://localhost:8081`; empty: Thread off | |
| `MATTER_SERVER_URL` | WebSocket of [matterjs-server](matter.md), e.g. `ws://localhost:5580/ws`; empty: Matter off | |
| `MATTER_POLL_MINUTES` | minutes between reads of Matter neighbor tables and Wi-Fi signals, 5 to 1440 | `15` |
| `PORT` | port of the web interface | `8090` |
| `DATA_DIR` | folder of the database | `/data` |
| `TZ` | time zone for day boundaries, heatmap, the 3 a.m. jobs and all times on the pages, whatever the browser says | `UTC` |
| `LOG_LEVEL` | `trace` to `fatal` | `info` |
| `FUNKLOCH_ADMIN_PASSWORD` | first admin password, 10 to 200 characters; ignored once a password is set | |
| `FUNKLOCH_RESET_PASSWORD` | `1`: forget the admin password at start | |
| `FUNKLOCH_DEMO` | `1`: a demo network instead of yours, no login | |
| `FUNKLOCH_DEMO_NOW` | with the demo: an ISO time it stands still at, without live readings (for screenshots) | |

Thresholds, network map interval, retention and notifications are set in the web interface under
**Settings** and **Events**.

## Behind a reverse proxy

- Use a sub-domain; a sub-path does not work.
- Pass `Host` (or `X-Forwarded-Host`) and `X-Forwarded-Proto`. With `https` the session cookie is
  marked `Secure`.
- Open Funkloch under the address the proxy forwards: form posts from another origin are refused.
- Set that address under **Events → Notifications**, so messages link to the device.
- Compression and live updates (`/api/live`) need no extra settings.

> [!WARNING]
> Do not open port 8090 to the internet. After five wrong passwords within 15 minutes an address has
> to wait, but a client that reaches the port directly can fake its address with `X-Forwarded-For`.

### Caddy

```
funkloch.example.com {
    reverse_proxy localhost:8090
}
```

### nginx

```nginx
server {
    server_name funkloch.example.com;
    location / {
        proxy_pass http://127.0.0.1:8090;
        proxy_set_header Host $host;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_read_timeout 1h;
    }
}
```

## Health check

| Address | Answers `200` when | Otherwise |
|---|---|---|
| `GET /healthz` | Funkloch and its database work (`{"ok":true,…}`) | `503` |
| `GET /readyz` | every network is connected too | `503` with the one that is not |

The image checks `/healthz` every 30 seconds; a missing network does not make the container
unhealthy. Point your monitor at `/readyz` to hear about that.

## Backup and data

**Settings → Download backup** (`/api/backup`, signed in) saves a consistent copy while Funkloch
runs. It needs free space in the data folder for one more copy and keeps Funkloch busy for a moment.

> [!WARNING]
> The backup holds everything, including the access data of your notification channels and the
> password hash. Keep it somewhere safe.

To restore:

1. Stop the container.
2. Put the file in place of `/data/funkloch.db`.
3. Delete `funkloch.db-wal` and `funkloch.db-shm`.
4. Start again.

Raw readings are kept 14 days, hourly values a year (both in **Settings**). With 100 devices the
file stays at a few hundred MB.

## Update

`podman auto-update`, or `docker compose pull && docker compose up -d`. The database is migrated at
start; back it up before a major release.

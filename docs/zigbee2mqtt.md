---
description: >-
  How Funkloch reads Zigbee2MQTT over MQTT: what to set, the one request it sends and how to get better readings.
---

# Zigbee2MQTT

Funkloch reads your Zigbee network through the MQTT broker of Zigbee2MQTT (1.x or 2.x). Set
`ZIGBEE2MQTT_MQTT_URL`, and `ZIGBEE2MQTT_MQTT_USER` and `ZIGBEE2MQTT_MQTT_PASSWORD` if the broker
has a login: see [Installation](installation.md#environment-variables).

## What Funkloch reads

Your devices, their signal (LQI 0–255, from `linkquality`), whether they are online and how the mesh
is connected. Any message of a device counts as a sign of life.

<details>
<summary>Topics it uses (below <code>&lt;base topic&gt;/#</code>)</summary>

| Topic | For |
|---|---|
| `bridge/devices` | the device list; a device missing from it is reported as removed |
| `bridge/state` | whether Zigbee2MQTT runs |
| `bridge/info` | the channel, for the energy scan card |
| `<device>` | `linkquality` readings |
| `<device>/availability` | online or offline |
| `bridge/response/networkmap` | the mesh, and readings for routers that send nothing |

</details>

## What Funkloch sends

One request: `bridge/request/networkmap` with `{"type":"raw","routes":false}`, five minutes after
the start and then every 6 hours. Funkloch never switches, pairs, renames or reconfigures devices.

The scan loads your network for a while, so keep the interval generous:

- change it under **Settings → Zigbee network map every … hours** (at least 1),
- or get one now with **Network map → Request a map now**.

## Tips

- **Turn on `availability`** in Zigbee2MQTT: a dead device then shows offline at once. Without it
  Funkloch notices from the silence (three times the usual interval, at least 30 minutes).
- **Battery devices** report rarely; their traffic light then uses the latest hourly median.
- **Repeaters** without sensors send nothing. See
  [how to get readings for them](repeaters.md#zigbee-a-router-that-sends-nothing-itself).
- **Notifications by MQTT** use the same broker (topic `funkloch/events` by default).

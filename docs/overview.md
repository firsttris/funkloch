---
description: >-
  What Funkloch records and shows: every page of the app at a glance, and where to start with installation, your networks, notifications and repeaters.
---

# Overview

Funkloch records the signal of every Zigbee2MQTT, Thread and Matter device over time, so you see
which devices get worse, which drop out and how they are connected. It only reads: no cloud, and
nothing on your network is switched or changed.

<div class="grid cards" markdown>

- [Install Funkloch](installation.md): one container with Podman or Docker.
- [Zigbee2MQTT](zigbee2mqtt.md): connect your MQTT broker.
- [Thread](thread.md): connect your OpenThread Border Router.
- [Matter](matter.md): connect matterjs-server, also for Wi-Fi devices.
- [Signal, trend and reachability](signal.md): what the traffic light means.
- [Events and notifications](notifications.md): get told by ntfy, webhook or MQTT.
- [Repeaters](repeaters.md): check whether a router helps.
- [Development](development.md): run it from source and contribute.

</div>

Try it without a network of your own, on <http://localhost:8090>:

```bash
docker run --rm -p 8090:8090 -e FUNKLOCH_DEMO=1 tristanteu/funkloch
```

## What it shows

![Funkloch device list: Zigbee and Thread devices with traffic light, signal bar, 24-hour sparkline, trend and parent device, worst first](screenshots/devices.png)

| Page | What you find there |
|---|---|
| **Devices** | every device, worst first: traffic light, signal, battery, sparkline, 72 h trend, last seen, parent; search, room filter, sortable columns, key figures and the 2.4 GHz energy scan |
| **Device** | the signal over 24 hours, 7 or 30 days, messages per hour, parent changes, connections, events, [rules for this device](notifications.md#rules-for-a-single-device) |
| **Network map** | the mesh as a tree, Wi-Fi devices below their access point; search, problems only, a device's way to the root, older snapshots |
| **Heatmap** | every device by hour over 7 or 30 days, recurring weak hours and slow declines |
| **Events** | what changed, CSV export, notification rules and [notes on your changes](notifications.md#notes-did-it-help) |
| **Settings** | thresholds, intervals, retention, device names, password |

## Next steps

After [installing](installation.md), set up [notifications](notifications.md) and give your
devices rooms.

## Rooms

Give a device a room or floor with the pencil next to its name, or for all devices under
**Settings → Device names**. Then filter the device list and the heatmap by room, or search for it.
Funkloch cannot read rooms from your networks.

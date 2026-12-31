---
description: >-
  See whether a Zigbee or Thread repeater does its job, where the network is narrow and where a new router would help.
---

# Repeaters

A repeater is a router you add where reception is poor: a mains-powered Zigbee router, a Thread
router (a full Thread device), or an ESP32-C6 flashed with
[esp32c6-zigbee-router](https://github.com/firsttris/esp32c6-zigbee-router) or
[esp32c6-thread-router](https://github.com/firsttris/esp32c6-thread-router). Funkloch shows whether
devices use it and whether their signal got better.

## Where to look

- **The repeater's page**: [*Is this router doing its job?*](#is-this-router-doing-its-job), and under
  **Connections**, *Connected through this device* lists the devices that use it, each with its
  traffic light and since when.
- **A device behind it**: the parent change is marked in the signal chart, so before and after sit
  side by side.
- **Network map**: the repeater's way to the coordinator or border router, and the devices hanging
  on it.
- **Heatmap**: hours turning from red to green from the day it went in.
- **Events**: *parent changed* for each device that moves to it (switch on the topology rule to be
  notified).

## Is this router doing its job?

Every router's page answers this from the latest network map:

![Router check of an ESP32-C6 Zigbee router in the cellar: no device uses it, its neighbors cover the area, its way to the coordinator is weak](screenshots/router.png)

| | What it counts |
|---|---|
| **Connected directly** | devices whose parent it is |
| **Go through it** | every device whose way to the coordinator or border router leads through it |
| **Uplink** | its link to the next device towards the root: first how it hears that device, then how it is heard; the weaker counts, weak below score 25 (e.g. LQI 64) |
| **Covered** | every neighbor (not root, not uplink) is heard at least as well by another router |

| Situation | What to do |
|---|---|
| no device uses it, its way is weak | Move it half way to the coordinator (one floor up, near the stairs), where it hears the area well and the coordinator better than the devices do. |
| devices use it, its way is weak | Leave it and add a router between it and the coordinator. |
| no device uses it, neighbors covered, way fine | Nothing: it stands by for when a neighbor goes. |
| devices use it, way fine | Nothing: it does its job. |

A Thread router with many [transmit errors](signal.md#transmit-errors-thread-routers) often finds
the channel busy: move it away from Wi-Fi access points and other transmitters, or put Thread on a
channel away from your Wi-Fi.

> [!TIP]
> Give a new router a day: end devices change their parent only when the old link gets bad or they
> rejoin. To force it, restart a device (re-insert the battery).

## Where the network is narrow

A router helps most where many devices share one weak link. A link with at least 3 devices behind it
and a weak direction is a **bottleneck**:

> 23 devices hang on Steckdose Keller Kleiner Raum ↔ Coordinator (LQI 55/35). A router between
> these two would strengthen the way.

The overview names it, and the map draws it thick and red with *Bottleneck · 23 devices*; **Show on
the map** selects the device.

Put the router between the two ends, where it hears both better than they hear each other, often the
floor in between near the stairs. Look again after a day.

The map shows neighbor tables, not the routes the network actually takes.

## Zigbee: a router that sends nothing itself

A pure repeater sends no state messages. Funkloch then reads its signal from the network map, every
6 hours by default.

For a reading every 10 minutes, set this in Zigbee2MQTT's `configuration.yaml` (or its frontend
settings) and restart it:

```yaml
advanced:
  # publish the device state, linkquality included, on every message, not only on changes
  last_seen: ISO_8601
availability:
  # ping routers that stay silent; 10 minutes is the default for mains-powered devices
  enabled: true
  active:
    timeout: 10
```

Availability also shows at once when the repeater is unplugged. The repeater itself and its ESPHome
configuration stay as they are.

## Thread: router-eligible and router

A Thread repeater joins as a child first (*router-eligible (REED)*). Thread makes it a router only
when the mesh needs one, which can take minutes or never happen in a small network; you get *role
changed*. Its signal is measured by its parent or best neighbor, with
[`/api` images](thread.md#newer-images-api). Nothing to change on repeater or border router.

## How the way to the root is drawn

Routers have no parent. Funkloch gives each the best link to a neighbor one hop closer to the root:
that is the line on the map and the device under *Connected through*. It is Funkloch's reading, not
a route the network reports.

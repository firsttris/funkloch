---
title: Signal history for Zigbee2MQTT, Thread and Matter devices
description: >-
  Funkloch records the signal quality of every Zigbee2MQTT, Thread and Matter device over time and
  shows which ones get worse, which drop out and how they are connected. Self-hosted, read-only.
hide:
  - navigation
  - toc
---

<!-- The page to pass on: what Funkloch does, in pictures. Running it and the details are on the
     linked pages; the pictures come from the demo with bun run screenshots (development.md). -->

<div class="showcase-hero" markdown>

<p class="showcase-kicker">Signal history, self-hosted</p>

# Funkloch finds the weak spots in your smart home network.

<p class="showcase-claim">Every Zigbee2MQTT, Thread and Matter device, its signal over days and weeks,
and the moment it starts to drop out. One container next to the network you already run.</p>

[Get started](installation.md){ .md-button .md-button--primary } [Source on GitHub](https://github.com/firsttris/funkloch){ .md-button }

<p class="showcase-hinweis" markdown>Read-only, no cloud, open source. [All pages at a glance](overview.md)</p>

</div>

<div class="showcase-shot showcase-shot--hero" markdown>
![Funkloch network map: the coordinator on top, each router with the devices that connect through it, signal bars on every link, a weak link that many devices hang on marked as a bottleneck](screenshots/hero.png#only-light){ width="1440" height="1060" }
![Funkloch network map: the coordinator on top, each router with the devices that connect through it, signal bars on every link, a weak link that many devices hang on marked as a bottleneck](screenshots/hero-dark.png#only-dark){ width="1440" height="1060" }
</div>

<div class="showcase-feature" markdown>
<div markdown>
<span class="showcase-kicker">Devices</span>

## The worst device comes first

A traffic light per device from the median of the last hour, a sparkline of 24 hours or 7 days,
the trend over 72 hours, last seen and the parent it is connected through. Zigbee, Thread and Wi-Fi
on one 0–100 % scale, with the 2.4 GHz energy scan per channel.

[Signal, trend and reachability](signal.md)
</div>
<div class="showcase-shot" markdown>
![Funkloch device list: Zigbee and Thread devices with signal bar, 24-hour sparkline, trend, last seen and parent device, worst first](screenshots/devices.png#only-light){ width="1440" height="1967" loading="lazy" }
![Funkloch device list: Zigbee and Thread devices with signal bar, 24-hour sparkline, trend, last seen and parent device, worst first](screenshots/devices-dark.png#only-dark){ width="1440" height="1967" loading="lazy" }
</div>
</div>

<div class="showcase-feature showcase-feature--flip" markdown>
<div markdown>
<span class="showcase-kicker">Device history</span>

## Getting worse since Friday

Every message for 24 hours, the hourly median with its min–max band for 7 and 30 days, offline
stretches and the weak threshold drawn in. Parent changes are marked in the chart, so the history
before and after a new repeater sits side by side.

[Signal, trend and reachability](signal.md)
</div>
<div class="showcase-shot" markdown>
![Funkloch device detail: LQI history of a Zigbee temperature sensor over 7 days with min–max band, offline stretch and weak threshold](screenshots/device.png#only-light){ width="1440" height="1503" loading="lazy" }
![Funkloch device detail: LQI history of a Zigbee temperature sensor over 7 days with min–max band, offline stretch and weak threshold](screenshots/device-dark.png#only-dark){ width="1440" height="1503" loading="lazy" }
</div>
</div>

<div class="showcase-feature" markdown>
<div markdown>
<span class="showcase-kicker">Network map</span>

## Who hangs on whom

The Zigbee mesh, the Thread network and the Wi-Fi access points as a tree: the coordinator on top,
each router with the devices that talk through it, signal bars on every link. A weak link that many
devices hang on is drawn thick, with where a router in between would help.

[Repeaters and the network map](repeaters.md)
</div>
<div class="showcase-shot" markdown>
![Funkloch network map of a Zigbee mesh: the coordinator on top, routers below with their devices, signal bars on every link](screenshots/network.png#only-light){ width="1440" height="1545" loading="lazy" }
![Funkloch network map of a Zigbee mesh: the coordinator on top, routers below with their devices, signal bars on every link](screenshots/network-dark.png#only-dark){ width="1440" height="1545" loading="lazy" }
</div>
</div>

<div class="showcase-feature showcase-feature--flip" markdown>
<div markdown>
<span class="showcase-kicker">Heatmap</span>

## The socket that drops every evening

Every device by hour over 7 or 30 days. Recurring weak hours and slow declines are pointed out, so
a pattern stands out that no single snapshot shows.

[Recurring patterns](signal.md#recurring-patterns)
</div>
<div class="showcase-shot" markdown>
![Funkloch heatmap: signal quality of every Zigbee and Thread device by hour over 7 days, with a recurring evening dropout](screenshots/heatmap.png#only-light){ width="1440" height="1122" loading="lazy" }
![Funkloch heatmap: signal quality of every Zigbee and Thread device by hour over 7 days, with a recurring evening dropout](screenshots/heatmap-dark.png#only-dark){ width="1440" height="1122" loading="lazy" }
</div>
</div>

<div class="showcase-feature" markdown>
<div markdown>
<span class="showcase-kicker">Repeaters</span>

## Does the new router do its job?

Each router's page says how many devices go through it, how strong its way to the coordinator is,
whether other routers already cover its area, and where it would do more. The devices behind it
show whether their signal got better.

[Repeaters](repeaters.md)
</div>
<div class="showcase-shot" markdown>
![Funkloch router check of an ESP32-C6 Zigbee router in the cellar: no device uses it, its neighbors cover the area, its way to the coordinator is weak](screenshots/router.png#only-light){ width="1440" height="1475" loading="lazy" }
![Funkloch router check of an ESP32-C6 Zigbee router in the cellar: no device uses it, its neighbors cover the area, its way to the coordinator is weak](screenshots/router-dark.png#only-dark){ width="1440" height="1475" loading="lazy" }
</div>
</div>

<div class="showcase-feature showcase-feature--flip" markdown>
<div markdown>
<span class="showcase-kicker">Events</span>

## A message before the device is gone

Offline and back, below threshold, falling trend, recurring pattern, parent or role change, new or
removed device, new network address, noisy channel; *Status unknown* instead of offline when a Thread
router does not answer for its children. Notifications by ntfy, webhook or MQTT, with a wait time, so a short
dropout sends nothing.

[Events and notifications](notifications.md)
</div>
<div class="showcase-shot" markdown>
![Funkloch events: offline, weak signal, falling trend and parent changes by day, with notification rules for ntfy, webhook and MQTT](screenshots/events.png#only-light){ width="1440" height="1242" loading="lazy" }
![Funkloch events: offline, weak signal, falling trend and parent changes by day, with notification rules for ntfy, webhook and MQTT](screenshots/events-dark.png#only-dark){ width="1440" height="1242" loading="lazy" }
</div>
</div>

<div class="showcase-center" markdown>

<span class="showcase-kicker">Networks</span>

## Next to what you already run

</div>

<div class="showcase-cards" markdown>
<div markdown>
**Zigbee2MQTT**

Listens over MQTT; the only request it sends is the network map, every 6 hours by default.
[Zigbee2MQTT](zigbee2mqtt.md)
</div>
<div markdown>
**Thread (OTBR)**

Topology, RSSI and transmit errors from the REST API of the OpenThread Border Router; a device
with a new address keeps its history. [Thread](thread.md)
</div>
<div markdown>
**Matter**

Through matterjs-server: Thread behind any border router (Apple, Google, Aqara), and Wi-Fi devices.
[Matter](matter.md)
</div>
<div markdown>
**One or all**

Each network is on when its variable is set; with one network the protocol filter disappears.
[Environment variables](installation.md#environment-variables)
</div>
</div>

<div class="showcase-center" markdown>

## And why Funkloch?

<p class="showcase-claim">A dead spot shows up in the history long before the device is gone.</p>

</div>

<div class="showcase-cards showcase-cards--sechs" markdown>
<div markdown>
**History instead of a snapshot**

Every message is kept, condensed to hourly medians for a year.
</div>
<div markdown>
**Read-only**

Funkloch never switches, pairs or reconfigures anything.
</div>
<div markdown>
**Your data stays with you**

One SQLite file on your server, no cloud, one admin password.
</div>
<div markdown>
**Small**

One container for amd64 and arm64, on a server, NAS or Raspberry Pi.
</div>
<div markdown>
**German and English**

Interface and notifications in both languages, light and dark.
</div>
<div markdown>
**Open source**

AGPL-3.0; issues and pull requests welcome. [Development](development.md)
</div>
</div>

<div class="showcase-hero" markdown>

## Your network. <span class="showcase-akzent">Its whole history.</span>

<p class="showcase-claim">Try it with a demo network of 21 devices and 30 days of history, without a network of your own:</p>

```bash
docker run --rm -p 8090:8090 -e FUNKLOCH_DEMO=1 tristanteu/funkloch
```

[Install](installation.md){ .md-button .md-button--primary } [Source on GitHub](https://github.com/firsttris/funkloch){ .md-button }

</div>

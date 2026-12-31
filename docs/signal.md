---
description: >-
  How Funkloch turns readings into a score, a traffic light, a trend and reachability, and how long it keeps the data.
---

# Signal, trend and reachability

How Funkloch turns readings into the traffic light, the trend and *offline*.

## Score

Every reading becomes a score from 0 to 100, so Zigbee, Thread and Wi-Fi share one scale:

| Network | Score | Chart shows |
|---|---|---|
| Zigbee | LQI / 255 × 100 | LQI 0–255 |
| Thread | RSSI from −100 dBm (0) to −50 dBm (100), capped by the link quality: LQI 3 → 100, 2 → 59, 1 → 24, 0 → 0 | RSSI in dBm |
| Wi-Fi (Matter) | RSSI from −90 dBm (0) to −50 dBm (100) | RSSI in dBm |

The score drives the traffic light, heatmap and events. LQI differs between Zigbee chips, so
compare a device with its own history rather than with others.

## Traffic light

| | Median score of the last 60 minutes |
|---|---|
| **Good** | 60 and more |
| **Fair** | 25 to 59 |
| **Weak** | below 25 |
| **Offline** | not reachable ([below](#reachability)) |
| **Unknown** | no reading yet |

Without a reading in the last hour the latest hourly median counts. Change both thresholds under
**Settings**, the weak one also [for a single device](notifications.md#rules-for-a-single-device).

## Trend

A device is **falling** or **rising** when its hourly medians of the last 72 hours change by more than
15 points (a straight line through them, at least 24 values).

- A single bad reading does not move it.
- A daily rhythm, such as a socket that is weak every evening, is no trend. Changes from day to day
  still count.

## Reachability

A device is **offline** when

- Zigbee2MQTT or matterjs-server reports it offline, or
- it has been silent for three times its usual interval, at least 30 minutes. The usual interval is
  taken from the last 7 days and weighted by time, so a remote that sends bursts keeps its long
  pauses.

Exceptions:

- Without a known interval only the report counts.
- Coordinators, border routers and access points never go offline from silence.
- While the broker, Zigbee2MQTT, border router or matterjs-server is away, or right after a restart,
  silent devices keep their state until Funkloch has listened for the whole limit again. The outage
  is one event, not one per device.
- A Thread child whose parent router
  [does not answer](thread.md#routers-that-do-not-answer) shows *unknown*, not offline. If it was
  offline already, you get *Status unknown*, which ends the outage.

## Recurring patterns

Every night at 3 a.m. Funkloch looks at the last 7 days. A device that is weak at the same hours on
at least 5 of them (a window of up to 12 hours), and rarely otherwise, gets a **recurring
pattern**, typically evening Wi-Fi load or a device that runs at that time.

## Transmit errors (Thread routers)

The transmit error rate says how often a Thread router wanted to send but found the channel busy,
for example because of Wi-Fi close by. Its signal does not show this: a router can be heard well and
still fail to send.

![A Thread router that fails about one frame in ten: transmit errors per hour over 7 days against the 5 % threshold](screenshots/thread-router.png)

The router's page shows the last 24 hours and a bar per hour over 7 days (none for an hour with
fewer than 20 frames).

- From **5 %** over 24 hours: the event *many transmit errors*.
- Below 3 %: *back to normal*.
- Fewer than 200 frames in 24 hours give no rate.

<details>
<summary>How it is measured, and why 5 %</summary>

The routers' `macCounters`, read every 5 minutes, give
Δ`ifOutErrors` / (Δ`ifOutUcastPkts` + Δ`ifOutBroadcastPkts`); OpenThread counts failed clear channel
assessments as errors. A counter that drops means the router restarted.

On a quiet channel routers stay far below 1 % (below 0.1 % on the network this was built on, while
an ESP32-C6 router in the cellar had about 10 %). 5 % is one frame in twenty, more than an hour of
Wi-Fi load or a microwave produces over a day.

</details>

## Storage

| Data | Kept |
|---|---|
| every reading, the transmit counters | 14 days (2–90) |
| hourly median, min, max, message count, minutes offline | 365 days (30–3650) |
| network maps, events | as long as the hourly values |

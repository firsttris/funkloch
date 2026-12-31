---
description: >-
  The events Funkloch records and how to get them by ntfy, webhook or MQTT: rules, weekly report, notes and the message format.
---

# Events and notifications

Funkloch records what changes on the **Events** page and can send it to you by
[ntfy](#ntfy), [webhook](#webhook) or [MQTT](#mqtt). Set up a channel under **Events →
Notifications**, then **Send test message** to check it. Every channel gets every message.

## Events

The page lists events by day, filters them by kind and exports them as CSV (`/api/events.csv`). It
shows the newest 1000 of the range; the CSV has all.

| Kind | Events |
|---|---|
| Offline | **offline** (reported or silent), **back online**, **status unknown** (a Thread child's outage ends because its parent router does not answer; sent only after a sent *offline*) |
| Signal | **below threshold** (median below *weak* for 30 minutes; back 5 points above it), **falling trend**, **recurring pattern**, **many transmit errors** (Thread router, 5 % over 24 hours, normal below 3 %) |
| Battery | **battery low** (15 % by default; again only after it rose 10 points above that) |
| Topology | **parent changed**, **role changed** |
| Network | **joined**, **removed**, **new network address** (Thread device found again by its EUI-64), **bridge offline** and **back**, **channel noisy** (energy above −76 dBm on your network's channel) |
| Note | what you changed yourself; never sent |

## Notes: did it help?

Changed something, such as moving a router? Note it under **Events → Note a change** or on the
device's page. It shows in the device's chart.

**Compare before and after** then lists signal and offline time of every device on both sides,
biggest change first (from a device's note: only devices of its network).

- Both sides cover the same times of day: whole days, up to 7, or on the first day the same hours
  as the day before. The hour of the note counts for neither.
- It starts after 3 full hours; 5 points or more count as a change.
- It shows that something changed then, not why.

## Rules

Switch each kind on or off under **Events → Notifications**:

| Rule | Default | |
|---|---|---|
| Device offline | on, after 60 minutes | back within the wait: nothing is sent; *back online* and *status unknown* only follow a sent *offline* |
| Signal below threshold | on, after 30 minutes | *recovered* only follows a sent *below threshold* |
| Trend falling | on | |
| Recurring pattern | on | |
| Transmit errors | on | *back to normal* only follows a sent *many transmit errors* |
| Battery below | on, at 15 % | also colours the battery in the device list |
| Parent or role change | off | frequent in a healthy mesh |
| Network | on | joined, removed, new address, bridge, noisy channel |

Against floods:

- The same event of the same device is sent at most once an hour.
- Events older than 6 hours are not sent, so a restart or new channel stays quiet.
- A message no channel took is retried every minute. Once one takes it, the others do not get it
  later.

### Many devices at once

Three or more devices due as offline share one message, and so do three or more that return within
a minute. If they are all behind one router, it is named: *12 devices offline: Socket cellar and all
behind it*. The others behind it are then reported with the first, without waiting.

### Weekly report

Off by default. Every Monday at 8 (in `TZ`): devices offline or weak now, the week's outages and the
device with the most, the three that lost and gained most signal, and low batteries. If the server
was off or no channel took it, it goes out later that Monday. Muted and ignored devices are left
out. Its JSON has the type `weekly_report` and the numbers under `report`.

### Rules for a single device

On the device's page:

- **Monitoring**: *muted* sends nothing. *Ignored* also leaves it out of the problem tiles and
  heatmap findings and puts it at the end of the list, for something unplugged most of the year.
  Both keep events and history.
- **Report offline after**: its own wait.
- **Weak below**: its own limit for traffic light, heatmap, chart and events.

## Channels

Set **Address of this Funkloch** (e.g. `https://funkloch.example.com`) so messages link to the
device, and the language of the messages (English until set).

### ntfy

Server (default `https://ntfy.sh`), topic and, for a protected topic, an access token. Offline, weak
signal and bridge offline have high priority.

### Webhook

A `POST` with `Content-Type: application/json` to your URL:

```json
{
  "id": 412,
  "time": "2026-10-13T06:12:00.000Z",
  "kind": "offline",
  "type": "offline",
  "protocol": "zigbee",
  "device": { "id": 7, "name": "Türsensor Garage", "address": "0x00158d0005a1b201" },
  "details": { "reason": "silent", "lastSeen": 1791869520000 },
  "title": "Offline: Türsensor Garage",
  "message": "silent for longer than usual",
  "url": "https://funkloch.example.com/devices/7"
}
```

- One message for many devices has the type `offline_many` or `online_many`, `device: null`,
  `devices` (a list of `{ id, name, address }`) and `cause` (the router they are behind, or `null`).
  An automation that waits for `offline` should listen to `offline_many` too.
- `device` is `null` for events without a device (bridge, channel), `url` without a public address.

### MQTT

The same JSON to a topic on the Zigbee2MQTT broker (default `funkloch/events`, QoS 1), for Home
Assistant, Node-RED or ioBroker. Needs `ZIGBEE2MQTT_MQTT_URL`.

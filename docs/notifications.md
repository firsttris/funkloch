---
description: >-
  The events Funkloch records and how to get them by ntfy, webhook or MQTT: rules, weekly report, notes and the message format.
---

# Events and notifications

## Events

Funkloch writes an event when something changes; the **Events** page lists them by day, filters
them by kind and exports them as CSV (`/api/events.csv`). The page shows the newest 1000 events
of the range and says so when there are more; the CSV has them all.

| Kind | Events |
|---|---|
| Offline | **offline** (reported or silent), **back online**, **status unknown** (the outage of a Thread child ends because its parent router does not answer the diagnostics; like *back online*, only after a sent offline message) |
| Signal | **below threshold** (median below *weak* for 30 minutes, back above it 5 points higher), **falling trend**, **recurring pattern**, **many transmit errors** (a Thread router fails 5 % of its frames over 24 hours, back to normal below 3 %) |
| Battery | **battery low** (at or below the level of the rule, 15 % by default; again only after the level rose 10 points above it) |
| Topology | **parent changed**, **role changed** (e.g. a Thread router became a child) |
| Network | **joined**, **removed**, **new network address** (a Thread device found again by its EUI-64), **bridge offline** and **back** (Zigbee2MQTT or its broker, the border router or matterjs-server), **channel noisy** (an energy scan finds a network's own channel above −76 dBm) |
| Note | what you changed yourself (below); never sent as a notification |

## Notes: did it help?

Write down what you changed under **Events → Note a change** or on the page of a device: *moved the
router*, *changed the channel*. The note joins the events and is marked in the chart of its device.
**Compare before and after** then shows the signal and the offline time of every device on both
sides, biggest change first; a note on a device compares the devices of its network only.

Both sides cover the same times of day, since many devices are weaker in the evening: whole days,
up to 7, or on the first day the same hours of the day before. The hour of the note counts for
neither. The comparison starts after 3 full hours; from 5 points on it counts as a change. It shows
that something changed at that time, not why.

## Rules

Under **Events → Notifications** each kind can be switched on or off:

| Rule | Default | |
|---|---|---|
| Device offline | on, after 60 minutes | a device back within the wait sends nothing; *back online* only follows a sent *offline* |
| Signal below threshold | on, after 30 minutes | *recovered* only follows a sent *below threshold* |
| Trend falling | on | |
| Recurring pattern | on | |
| Transmit errors | on | *back to normal* only follows a sent *many transmit errors* |
| Battery below | on, at 15 % | the level also colours the battery in the device list |
| Parent or role change | off | frequent in a healthy mesh |
| Network | on | joined, removed, new address, bridge, noisy channel |

The same event of the same device is sent at most once an hour. Events older than 6 hours are not
sent any more, so a restart or a newly set up channel does not flood you. A message that no channel
took (the internet was down, say) is tried again every minute until then. One channel that takes it
is enough: the others do not get it later. The message that a signal or the transmit errors are back
to normal waits until the one it ends has been sent.

### Many devices at once

When three or more devices are due to be reported offline, one message speaks for all. If they are
all behind the same router, it is named: *12 devices offline: Socket cellar and all behind it*. The
router is the one closest to the coordinator or border router behind which every device is offline,
from the last map before the outage. As soon as the first of them is due, the others behind that
router are reported with it, even if their own wait is not over. Three or more devices that come
back within the same minute are one message as well.

### Weekly report

One message every Monday at 8 (time zone of the server, `TZ`): what is offline or weak now, the
outages of the week and the device with the most, the three devices that lost and gained the most
signal against the week before, in points, and low batteries. Off by default. When the server was off
at that time, or no channel took it, it goes out later that Monday. Muted and ignored devices are
left out. Its JSON has the type `weekly_report` and the numbers under `report`.

### Rules for a single device

The page of a device has rules of its own:

- **Monitoring**: *muted* sends no notifications. *Ignored* also keeps the device out of the problem
  tiles and the findings of the heatmap, and at the end of the list, for something that is unplugged
  most of the year. Both keep their events and history.
- **Report offline after**: another wait than the general one.
- **Weak below**: another weak limit, for the traffic light, the heatmap, the chart and the events of
  this device.

Set **Address of this Funkloch** (e.g. `https://funkloch.example.com`) so each message links to the
device. The language of the messages is set there too (English
until set; the form offers the language of the page).

## Channels

All channels that are set up receive every notification. **Send test message** checks them.

### ntfy

Server (default `https://ntfy.sh`), topic and, for a protected topic, an access token. Offline,
weak signal and bridge offline go with high priority; the message links to the device.

### Webhook

A `POST` with `Content-Type: application/json` to the URL:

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

One message for many devices has the type `offline_many` or `online_many`, `device: null`, and two
more fields: `devices`, a list of `{ id, name, address }`, and `cause`, the router they are behind
or `null`. An automation that waits for `offline` should listen to `offline_many` too.

`device` is `null` for events without a device (bridge, channel); `url` is `null` without a public
address.

### MQTT

The same JSON to a topic on the Zigbee2MQTT broker (default `funkloch/events`, QoS 1), for
automations in Home Assistant, Node-RED or ioBroker. Needs `ZIGBEE2MQTT_MQTT_URL`.

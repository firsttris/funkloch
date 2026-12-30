---
description: >-
  Funkloch and matterjs-server: Thread behind any border router and Matter devices on Wi-Fi, with names, battery and reachability.
---

# Matter (matterjs-server)

Funkloch reads [matterjs-server](https://github.com/matter-js/matterjs-server), the Matter
controller behind Home Assistant's Matter integration. Set `MATTER_SERVER_URL`, e.g.
`ws://localhost:5580/ws`. The archived Python Matter Server does not work.

You get:

- **Thread behind any border router**, such as an Apple TV, HomePod, Google Nest or Aqara hub,
  where the [OTBR REST API](thread.md) is missing.
- **Wi-Fi devices** with the signal of their access point, as a network of their own.
- **Names, makers, battery and reachability** of every Matter device.

Matter devices on Ethernet are left out.

## What it reads

Funkloch only reads: it never writes an attribute, invokes a command, commissions or sets
credentials.

Every 15 minutes it asks each awake device for its neighbor table (Thread) or signal (Wi-Fi);
change that with `MATTER_POLL_MINUTES` (5 to 1440). Sleepy and long idle time (ICD) devices are never
asked, since it would cost battery. A value older than two intervals counts for nothing. The battery
level is shown even if it never changes.

## Thread

A child's signal is how its parent hears it, or, if the parent cannot be read, how it hears its
parent. A router's is the best of the routers that hear it. Border routers found over mDNS are the
root of the map. Devices of other controllers show up in the tables that hear them. The score is the
[Thread score](thread.md#score).

## Together with the OTBR

With `OTBR_URL` set too, each Thread device appears once: the border router measures and maps,
Matter adds names, makers, models, power source, battery and reachability. Wi-Fi comes from Matter
either way.

## Wi-Fi

A device hangs on its access point, named after the SSID and the end of its BSSID, e.g.
*Heimnetz · 22:33* (a mesh has one BSSID per radio). The score runs from −90 dBm (0) to −50 dBm
(100): by default good from about −66 dBm, weak below −80 dBm.

## Reachability

A device that matterjs-server reports unavailable is offline at once, otherwise the
[usual silence rule](signal.md#reachability) applies. If the connection to the server drops, its
networks report *bridge offline*; Funkloch reconnects after 5 seconds, then up to once a minute.

## Versions

The server needs WebSocket schema 11 or newer. The log shows its schema and version
(`matterjs-server connected`).

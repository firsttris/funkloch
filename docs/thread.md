---
description: >-
  Funkloch and the OpenThread Border Router: setup, what you see with which image, names, new addresses and routers that do not answer.
---

# Thread (OpenThread Border Router)

Funkloch shows your Thread network through the REST API of the OpenThread Border Router
(ot-br-posix). Set `OTBR_URL`, usually `http://localhost:8081`.

Border routers from Apple, Google, Eve or Aqara have no such API: use [Matter](matter.md) for them.

## Newer images: `/api`

With ot-br-posix from 2024 on you get the devices, their signal, the network map, transmit errors
and the energy per channel. Funkloch only reads; it asks the routers for diagnostics and the border router for an energy
scan.

<details>
<summary>What it asks the border router, and how often</summary>

| Every | Request | For |
|---|---|---|
| 15 min | `updateDeviceCollectionTask`, `GET /api/devices`, `GET /node/dataset/active` | devices and channel (never the keys) |
| 5 min | `getNetworkDiagnosticTask` to each router | signal, counters, names |
| 1 h | the same diagnostics | network map |
| 6 h | `getEnergyScanTask` to the border router | energy on channels 11–26 |

Sleepy end devices are never asked; their parent reports their link.

</details>

## Older images: `/diagnostics`

Images without `/api` (such as the Home Assistant add-on before 2024) show devices, roles and the
links between routers (quality 0–3), but no RSSI: no signal chart, and the traffic light stays
*unknown*. The log says which API was found (`otbr REST API found`).

## Roles

A full Thread device that is still a child is *router-eligible (REED)*. When Thread makes it a
router, you get a *role changed* event. How routers are placed on the map:
[Repeaters](repeaters.md#how-the-way-to-the-root-is-drawn).

## The root of the map

The root is the border router Funkloch reads. Other border routers (an Apple TV, a HomePod, a
Google TV Streamer) are ordinary routers on the map, so the router check and the bottlenecks are
about the way to *your* border router. Their tables cannot be read; their links come from the
routers that hear them.

## Names

Give a device your own name with the pencil on its page, or for all of them under **Settings →
Device names**. It survives restarts and re-joins.

Without one, Funkloch uses the host name, or for routers the maker and model with a short address
(*ESP32-C6 (OpenThread) · 52bb…4b82*). End devices keep their address.

<details>
<summary>Maker and model are missing?</summary>

Routers send them only if their firmware sets `vendorName` and `vendorModel`, which OpenThread
leaves empty by default. Firmware can set them with `otThreadSetVendorName` and
`otThreadSetVendorModel` (`OPENTHREAD_CONFIG_NET_DIAG_VENDOR_INFO_SET_API_ENABLE`). Names shorter
than 3 characters, such as the reference `RD:`, are ignored; the model may then come from the chip.

</details>

## A new extended address

A device can get a new extended address when you commission it again, or after a firmware update.

- **If the border router names its EUI-64** (mostly routers), Funkloch moves history, name and
  events to the new address and reports *New network address*.
- **Sleepy end devices** usually have none. Under **Settings → Device names**, on the old entry:
  **Merge into …** moves its data to the new entry and deletes the old one (where both have a value
  for the same moment, the new one stays); **Remove** hides it until the address is listed again.
  Both ask once more before they act.

## Score

RSSI from −100 dBm (0) to −50 dBm (100), capped by the link quality, so a strong but unreliable
link does not look good: see [Signal, trend and reachability](signal.md#score).

## Transmit errors

The router's page shows how often it found the channel busy; from 5 % over 24 hours you are told.
Older images give no counters. See
[Transmit errors](signal.md#transmit-errors-thread-routers).

## Device lists are never complete

A device that does not answer drops out of the border router's list. Funkloch does not report it as
*removed*: it turns offline through its silence and comes back when it answers.

## Routers that do not answer

Some routers never answer the request for their children, although traffic through them works
(`ot-ctl meshdiag childtable 0xb800` gives *Error 28: ResponseTimeout*, `otbr-agent` logs
`network_diag_handler.cpp … Process - timeout`).

Their children then get no readings. Funkloch does not report them offline: their status is
*unknown* and their page says that the parent router does not answer. They are judged as usual once
the router answers or the device is heard again.

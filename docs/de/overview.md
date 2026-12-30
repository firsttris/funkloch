---
description: >-
  Was Funkloch aufzeichnet und zeigt: alle Seiten der App auf einen Blick und der Einstieg in Installation, deine
  Netze, Benachrichtigungen und Repeater.
---

# Übersicht { #overview }

Funkloch zeichnet das Signal jedes Zigbee2MQTT-, Thread- und Matter-Geräts über die Zeit auf. So siehst du,
welche Geräte schlechter werden, welche ausfallen und wie sie verbunden sind. Es liest nur: ohne Cloud, und in
deinem Netz wird nichts geschaltet oder verändert.

Die verlinkten Seiten gibt es auf Englisch.

<div class="grid cards" markdown>

- [Funkloch installieren](../installation.md): ein Container mit Podman oder Docker.
- [Zigbee2MQTT](../zigbee2mqtt.md): deinen MQTT-Broker verbinden.
- [Thread](../thread.md): deinen OpenThread Border Router verbinden.
- [Matter](../matter.md): matterjs-server verbinden, auch für WLAN-Geräte.
- [Signal, Trend und Erreichbarkeit](../signal.md): was die Ampel bedeutet.
- [Ereignisse und Benachrichtigungen](../notifications.md): Meldungen per ntfy, Webhook oder MQTT.
- [Repeater](../repeaters.md): prüfen, ob ein Router hilft.
- [Entwicklung](../development.md): aus dem Quellcode starten und mitmachen.

</div>

Ausprobieren ohne eigenes Netz, unter <http://localhost:8090>:

```bash
docker run --rm -p 8090:8090 -e FUNKLOCH_DEMO=1 tristanteu/funkloch
```

## Was du siehst { #what-it-shows }

![Geräteliste in Funkloch: Zigbee- und Thread-Geräte mit Ampel, Signalbalken, 24-Stunden-Sparkline, Trend und übergeordnetem Gerät, das schlechteste zuerst](../screenshots/devices.png)

| Seite | Was du dort findest |
|---|---|
| **Geräte** | alle Geräte, das schlechteste zuerst: Ampel, Signal, Batterie, Sparkline, Trend über 72 h, zuletzt gesehen, Parent; Suche, Raumfilter, sortierbare Spalten, Kennzahlen und der 2,4-GHz-Energiescan |
| **Gerät** | das Signal über 24 Stunden, 7 oder 30 Tage, Nachrichten pro Stunde, Parent-Wechsel, Verbindungen, Ereignisse, [Regeln für dieses Gerät](../notifications.md#rules-for-a-single-device) |
| **Netzwerkkarte** | das Mesh als Baum, WLAN-Geräte unter ihrem Access Point; Suche, nur Probleme, der Weg eines Geräts zur Wurzel, ältere Stände |
| **Heatmap** | jedes Gerät Stunde für Stunde über 7 oder 30 Tage, wiederkehrend schwache Stunden und schleichende Verschlechterungen |
| **Ereignisse** | was sich geändert hat, CSV-Export, Benachrichtigungsregeln und [Notizen zu deinen Änderungen](../notifications.md#notes-did-it-help) |
| **Einstellungen** | Schwellen, Intervalle, Aufbewahrung, Gerätenamen, Passwort |

## Nächste Schritte { #next-steps }

Richte nach der [Installation](../installation.md) die [Benachrichtigungen](../notifications.md) ein und gib deinen
Geräten Räume.

## Räume { #rooms }

Gib einem Gerät mit dem Stift neben seinem Namen einen Raum oder ein Stockwerk, oder allen unter
**Einstellungen → Gerätenamen**. Dann filterst du Geräteliste und Heatmap nach Raum oder suchst danach.
Aus deinen Netzen kann Funkloch Räume nicht lesen.

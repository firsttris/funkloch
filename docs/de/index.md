---
title: Signalverlauf für Zigbee2MQTT-, Thread- und Matter-Geräte
description: >-
  Funkloch zeichnet die Signalqualität jedes Zigbee2MQTT-, Thread- und Matter-Geräts über die Zeit auf und
  zeigt, welche schlechter werden, welche ausfallen und wie sie verbunden sind. Selbst gehostet, liest nur.
hide:
  - navigation
  - toc
---

<!-- Übersetzung von ../index.md: gleicher Text, gleiche Bilder, gleiche Reihenfolge. -->

<div class="showcase-hero" markdown>

<p class="showcase-kicker">Signalverlauf, selbst gehostet</p>

# Funkloch findet die Schwachstellen in deinem Smart-Home-Netz. { #funkloch-finds-the-weak-spots-in-your-smart-home-network }

<p class="showcase-claim">Jedes Zigbee2MQTT-, Thread- und Matter-Gerät, sein Signal über Tage und Wochen
und der Moment, ab dem es ausfällt. Ein Container neben dem Netz, das du schon betreibst.</p>

[Loslegen](../installation.md){ .md-button .md-button--primary } [Quellcode auf GitHub](https://github.com/firsttris/funkloch){ .md-button }

<p class="showcase-hinweis" markdown>Liest nur, ohne Cloud, Open Source. [Alle Seiten im Überblick](overview.md)</p>

</div>

<div class="showcase-shot showcase-shot--hero" markdown>
![Netzwerkkarte in Funkloch: oben der Koordinator, jeder Router mit den Geräten, die über ihn verbunden sind, Signalbalken an jeder Verbindung, eine schwache Verbindung mit vielen Geräten als Engpass markiert](../screenshots/hero.png#only-light){ width="1440" height="1060" }
![Netzwerkkarte in Funkloch: oben der Koordinator, jeder Router mit den Geräten, die über ihn verbunden sind, Signalbalken an jeder Verbindung, eine schwache Verbindung mit vielen Geräten als Engpass markiert](../screenshots/hero-dark.png#only-dark){ width="1440" height="1060" }
</div>

<div class="showcase-feature" markdown>
<div markdown>
<span class="showcase-kicker">Geräte</span>

## Das schlechteste Gerät steht oben { #the-worst-device-comes-first }

Je Gerät eine Ampel aus dem Median der letzten Stunde, eine Sparkline über 24 Stunden oder 7 Tage,
der Trend über 72 Stunden, wann es zuletzt gesehen wurde und über wen es verbunden ist. Zigbee, Thread
und WLAN auf einer Skala von 0 bis 100 %, dazu der 2,4-GHz-Energiescan je Kanal.

[Signal, Trend und Erreichbarkeit](../signal.md)
</div>
<div class="showcase-shot" markdown>
![Geräteliste in Funkloch: Zigbee- und Thread-Geräte mit Signalbalken, 24-Stunden-Sparkline, Trend, zuletzt gesehen und übergeordnetem Gerät, das schlechteste zuerst](../screenshots/devices.png#only-light){ width="1440" height="1967" loading="lazy" }
![Geräteliste in Funkloch: Zigbee- und Thread-Geräte mit Signalbalken, 24-Stunden-Sparkline, Trend, zuletzt gesehen und übergeordnetem Gerät, das schlechteste zuerst](../screenshots/devices-dark.png#only-dark){ width="1440" height="1967" loading="lazy" }
</div>
</div>

<div class="showcase-feature showcase-feature--flip" markdown>
<div markdown>
<span class="showcase-kicker">Geräteverlauf</span>

## Seit Freitag wird es schlechter { #getting-worse-since-friday }

Jede Nachricht der letzten 24 Stunden, der Stundenmedian mit Min-Max-Band für 7 und 30 Tage,
Offline-Zeiten und die Schwach-Schwelle sind eingezeichnet. Wechsel des übergeordneten Geräts sind im
Diagramm markiert: So steht der Verlauf vor und nach einem neuen Repeater nebeneinander.

[Signal, Trend und Erreichbarkeit](../signal.md)
</div>
<div class="showcase-shot" markdown>
![Geräteseite in Funkloch: LQI-Verlauf eines Zigbee-Temperatursensors über 7 Tage mit Min-Max-Band, Offline-Abschnitt und Schwach-Schwelle](../screenshots/device.png#only-light){ width="1440" height="1503" loading="lazy" }
![Geräteseite in Funkloch: LQI-Verlauf eines Zigbee-Temperatursensors über 7 Tage mit Min-Max-Band, Offline-Abschnitt und Schwach-Schwelle](../screenshots/device-dark.png#only-dark){ width="1440" height="1503" loading="lazy" }
</div>
</div>

<div class="showcase-feature" markdown>
<div markdown>
<span class="showcase-kicker">Netzwerkkarte</span>

## Wer hängt an wem { #who-hangs-on-whom }

Zigbee-Mesh, Thread-Netz und WLAN-Access-Points als Baum: oben der Koordinator, jeder Router mit den
Geräten, die über ihn funken, Signalbalken an jeder Verbindung. Eine schwache Verbindung, an der viele
Geräte hängen, ist dick gezeichnet, mit dem Hinweis, wo ein Router dazwischen helfen würde.

[Repeater und die Netzwerkkarte](../repeaters.md)
</div>
<div class="showcase-shot" markdown>
![Netzwerkkarte eines Zigbee-Mesh in Funkloch: oben der Koordinator, darunter die Router mit ihren Geräten, Signalbalken an jeder Verbindung](../screenshots/network.png#only-light){ width="1440" height="1545" loading="lazy" }
![Netzwerkkarte eines Zigbee-Mesh in Funkloch: oben der Koordinator, darunter die Router mit ihren Geräten, Signalbalken an jeder Verbindung](../screenshots/network-dark.png#only-dark){ width="1440" height="1545" loading="lazy" }
</div>
</div>

<div class="showcase-feature showcase-feature--flip" markdown>
<div markdown>
<span class="showcase-kicker">Heatmap</span>

## Die Steckdose, die jeden Abend ausfällt { #the-socket-that-drops-every-evening }

Jedes Gerät Stunde für Stunde über 7 oder 30 Tage. Wiederkehrend schwache Stunden und schleichende
Verschlechterungen werden hervorgehoben, so fällt ein Muster auf, das keine Momentaufnahme zeigt.

[Wiederkehrende Muster](../signal.md#recurring-patterns)
</div>
<div class="showcase-shot" markdown>
![Heatmap in Funkloch: Signalqualität jedes Zigbee- und Thread-Geräts je Stunde über 7 Tage, mit einem abendlichen Ausfall, der sich wiederholt](../screenshots/heatmap.png#only-light){ width="1440" height="1122" loading="lazy" }
![Heatmap in Funkloch: Signalqualität jedes Zigbee- und Thread-Geräts je Stunde über 7 Tage, mit einem abendlichen Ausfall, der sich wiederholt](../screenshots/heatmap-dark.png#only-dark){ width="1440" height="1122" loading="lazy" }
</div>
</div>

<div class="showcase-feature" markdown>
<div markdown>
<span class="showcase-kicker">Repeater</span>

## Tut der neue Router, was er soll? { #does-the-new-router-do-its-job }

Die Seite jedes Routers sagt, wie viele Geräte über ihn laufen, wie stark sein Weg zum Koordinator ist,
ob andere Router seinen Bereich schon abdecken und wo er mehr bringen würde. Die Geräte dahinter zeigen,
ob ihr Signal besser geworden ist.

[Repeater](../repeaters.md)
</div>
<div class="showcase-shot" markdown>
![Router-Check in Funkloch für einen ESP32-C6-Zigbee-Router im Keller: kein Gerät nutzt ihn, seine Nachbarn decken den Bereich ab, sein Weg zum Koordinator ist schwach](../screenshots/router.png#only-light){ width="1440" height="1475" loading="lazy" }
![Router-Check in Funkloch für einen ESP32-C6-Zigbee-Router im Keller: kein Gerät nutzt ihn, seine Nachbarn decken den Bereich ab, sein Weg zum Koordinator ist schwach](../screenshots/router-dark.png#only-dark){ width="1440" height="1475" loading="lazy" }
</div>
</div>

<div class="showcase-feature showcase-feature--flip" markdown>
<div markdown>
<span class="showcase-kicker">Ereignisse</span>

## Eine Nachricht, bevor das Gerät weg ist { #a-message-before-the-device-is-gone }

Offline und wieder da, unter dem Schwellwert, fallender Trend, wiederkehrendes Muster, Eltern- oder
Rollenwechsel, neues oder entferntes Gerät, neue Netzadresse, Kanal gestört; *Status unbekannt* statt offline,
wenn ein Thread-Router für seine Kinder nicht antwortet. Benachrichtigungen per ntfy, Webhook oder MQTT, mit
Wartezeit, sodass ein kurzer Aussetzer nichts sendet.

[Ereignisse und Benachrichtigungen](../notifications.md)
</div>
<div class="showcase-shot" markdown>
![Ereignisse in Funkloch: offline, schwaches Signal, fallender Trend und Elternwechsel nach Tagen, mit Benachrichtigungsregeln für ntfy, Webhook und MQTT](../screenshots/events.png#only-light){ width="1440" height="1242" loading="lazy" }
![Ereignisse in Funkloch: offline, schwaches Signal, fallender Trend und Elternwechsel nach Tagen, mit Benachrichtigungsregeln für ntfy, Webhook und MQTT](../screenshots/events-dark.png#only-dark){ width="1440" height="1242" loading="lazy" }
</div>
</div>

<div class="showcase-center" markdown>

<span class="showcase-kicker">Netzwerke</span>

## Neben dem, was du schon betreibst { #next-to-what-you-already-run }

</div>

<div class="showcase-cards" markdown>
<div markdown>
**Zigbee2MQTT**

Hört über MQTT mit; die einzige Anfrage, die es sendet, ist die Netzwerkkarte, standardmäßig alle 6 Stunden.
[Zigbee2MQTT](../zigbee2mqtt.md)
</div>
<div markdown>
**Thread (OTBR)**

Topologie, RSSI und Sendefehler aus der REST-API des OpenThread Border Router; ein Gerät mit neuer
Adresse behält seinen Verlauf. [Thread](../thread.md)
</div>
<div markdown>
**Matter**

Über matterjs-server: Thread hinter jedem Border Router (Apple, Google, Aqara) und WLAN-Geräte.
[Matter](../matter.md)
</div>
<div markdown>
**Eins oder alle**

Jedes Netz ist an, wenn seine Variable gesetzt ist; mit nur einem Netz verschwindet der Protokollfilter.
[Umgebungsvariablen](../installation.md#environment-variables)
</div>
</div>

<div class="showcase-center" markdown>

## Und warum Funkloch? { #and-why-funkloch }

<p class="showcase-claim">Ein Funkloch zeigt sich im Verlauf, lange bevor das Gerät weg ist.</p>

</div>

<div class="showcase-cards showcase-cards--sechs" markdown>
<div markdown>
**Verlauf statt Momentaufnahme**

Jede Nachricht wird gespeichert und zu Stundenmedianen für ein Jahr verdichtet.
</div>
<div markdown>
**Liest nur**

Funkloch schaltet, koppelt und konfiguriert nie etwas um.
</div>
<div markdown>
**Deine Daten bleiben bei dir**

Eine SQLite-Datei auf deinem Server, keine Cloud, ein Admin-Passwort.
</div>
<div markdown>
**Klein**

Ein Container für amd64 und arm64, auf Server, NAS oder Raspberry Pi.
</div>
<div markdown>
**Deutsch und Englisch**

Oberfläche und Benachrichtigungen in beiden Sprachen, hell und dunkel.
</div>
<div markdown>
**Open Source**

AGPL-3.0; Issues und Pull Requests sind willkommen. [Entwicklung](../development.md)
</div>
</div>

<div class="showcase-hero" markdown>

## Dein Netz. <span class="showcase-akzent">Sein ganzer Verlauf.</span> { #your-network-its-whole-history }

<p class="showcase-claim">Probier es mit einem Demo-Netz aus 21 Geräten und 30 Tagen Verlauf, ohne eigenes Netz:</p>

```bash
docker run --rm -p 8090:8090 -e FUNKLOCH_DEMO=1 tristanteu/funkloch
```

[Installieren](../installation.md){ .md-button .md-button--primary } [Quellcode auf GitHub](https://github.com/firsttris/funkloch){ .md-button }

</div>

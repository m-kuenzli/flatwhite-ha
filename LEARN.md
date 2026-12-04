# LEARN.md – Was in diesem Fork steckt und was man daraus lernen kann

> Dieses Dokument erklärt den Fork in einfacher Sprache. Es wächst mit jeder Änderung mit.
> Es ist kein Handbuch, sondern ein Lerntagebuch: Was haben wir gebaut, warum so, und was ging schief?

---

## 1. Worum geht es?

**Flatwhite** ist ein Dashboard für Home Assistant im Stil von Apples „Liquid Glass“: Glasflächen,
ein wandernder Lichtschein, ruhige Farben. Geschrieben hat es jemand anderes
([flatwhiteflow/flatwhite-ha](https://github.com/flatwhiteflow/flatwhite-ha), MIT-Lizenz).

Dieser Fork (`m-kuenzli/flatwhite-ha`) ist **meine eigene Kopie**, in der ich das Dashboard an mein
Zuhause anpasse: Echo-Lautsprecher, Homematic-Heizung, Shelly-Rollos, Govee-Leisten und so weiter.

**Ein Fork ist wie eine Kopie eines Kochbuchs, in die du eigene Rezepte schreibst.** Das Original
bleibt beim Autor. Bringt der Autor eine neue Auflage heraus, kannst du die neuen Rezepte
übernehmen, solange du seine alten Seiten nicht herausgerissen hast. Darum gilt hier:

> **Regel Nr. 1: Nichts vom Original löschen. Eigenes kommt daneben, nicht anstelle.**

Das Original-Projekt war beim Forken erst vier Tage alt und bekam mehrere Updates am Tag. Hätten wir
großzügig gelöscht und umgebaut, könnten wir diese Updates kaum noch übernehmen: Jede Änderung des
Autors würde mit unseren Änderungen „kollidieren“ (Git nennt das *Merge-Konflikt*).

---

## 2. Wie das Ganze aufgebaut ist (Architektur)

```
Home Assistant (auf dem Dell OptiPlex)
 │
 │  liefert ständig den Zustand aller Geräte ("hass"-Objekt)
 ▼
flatwhite-home.js  ← eine einzige JavaScript-Datei, die im Browser läuft
 │
 ├── home.ts        die große Seite: Kopfzeile, Räume, Lichter, Listening, Raumleiste
 ├── tv.ts          TV-Karte
 ├── dishwasher.ts  Spülmaschinen-Karte (Home Connect)
 ├── printer.ts     3D-Drucker-Karte (Bambu Lab)
 ├── weather.ts     Wetter-Karte
 ├── discover.ts    "Zero-Config": findet Räume, Lampen und Geräte selbst
 └── glass.css      der Glas-Look, den alle Karten teilen
```

**Wie kommt der Code ins Dashboard?**
1. Der Code ist in **TypeScript** geschrieben (`src/*.ts`). TypeScript ist JavaScript mit
   „Typen“: Man sagt vorher, was eine Variable sein darf (Zahl, Text, Liste …). Der Computer prüft
   dann vor dem Ausführen, ob alles zusammenpasst. Wie ein Rechtschreibprüfer für Code.
2. Das Werkzeug **Bun** packt alle Dateien zu **einer** Datei zusammen: `dist/flatwhite-home.js`
   (`bun run build`).
3. Home Assistant lädt diese Datei als „Ressource“ und kennt danach die neue Karte
   `custom:flatwhite-home-card`.

**Web Components:** Jede Karte ist ein eigenes HTML-Element (z. B. `<flatwhite-tv-card>`), mit
eigenem, abgeschottetem Stil („Shadow DOM“). Das ist wie ein Zimmer mit eigener Tapete: Was drinnen
gestrichen wird, färbt nicht auf den Flur ab.

**Wie redet das Dashboard mit den Geräten?**
- *Lesen:* Home Assistant gibt der Karte laufend ein Objekt namens `hass`. Darin steht für jedes Gerät
  der aktuelle Zustand, z. B. `media_player.spotify_maurice` → „playing“ plus Details wie Titel,
  Lautstärke, Liste der Ausgabegeräte.
- *Schreiben:* Für Aktionen ruft die Karte einen **Service** auf, z. B.
  `media_player.select_source`. Das ist dieselbe Sprache, die auch Automationen sprechen.

---

## 3. Änderungen in diesem Fork

### 3.1 Spotify: Ausgabegerät wählen (Dezember 2026)

**Problem:** In der Karte „Listening“ konnte man Spotify steuern, aber nicht sagen, *wo* die Musik
laufen soll (Echo Küche, Echo Bad, Alexa-Gruppe „Überall“ …).

**Lösung:** Ein Auswahlfeld unter dem Titel. Es zeigt die Geräte, die Spotify gerade kennt.
Wählt man eins, schickt die Karte `media_player.select_source` an Home Assistant, und Spotify
verschiebt die Wiedergabe dorthin (Spotify nennt das „Spotify Connect“).

**Wo im Code:** `src/home.ts` (Funktion `buildMedia` und der Abschnitt „Output picker“ in `update`),
Aussehen in `src/home.css` (`.media-output`, `.output-select`).

**Was man daraus lernen kann:**
- **Nicht für jedes Gerät bauen, sondern für eine Fähigkeit.** Die Auswahl erscheint nicht „wenn es
  Spotify ist“, sondern wenn ein Player meldet: *Ich kann die Quelle wechseln* (Feature-Bit `2048`,
  `SELECT_SOURCE`) und *hier ist meine Liste* (`source_list`). Damit funktioniert sie automatisch auch
  für andere Player mit derselben Fähigkeit.
- **Feature-Bits:** Home Assistant packt die Fähigkeiten eines Players in **eine** Zahl. Jede
  Fähigkeit ist ein Schalter an einer festen Stelle (1 = Pause, 4 = Lautstärke, 2048 = Quelle …).
  `features & 2048` fragt: „Ist der Schalter für ‚Quelle wechseln‘ an?“ Wie ein Lichtschalter-Panel,
  bei dem man nur auf einen bestimmten Schalter schaut.
- **Die Liste nur neu bauen, wenn sie sich ändert.** Home Assistant schickt mehrmals pro Sekunde
  Updates. Würde die Karte das Menü jedes Mal neu bauen, klappte ein offenes Menü unter dem Finger
  einfach zu. Darum merkt sie sich eine „Unterschrift“ der Liste (`dataset.sig`) und baut nur neu,
  wenn sich etwas geändert hat.

**Bekannte Grenze (kein Bug in unserem Code):** Spotify meldet nur Geräte, die es gerade „sieht“.
Ein Echo, der länger nicht mit Spotify gespielt hat, fehlt manchmal, bis man ihn einmal per Sprache
oder in der Spotify-App benutzt. Eine Alexa-Gruppe erscheint nur, wenn sie in der Alexa-App als
**Musik-Gruppe** angelegt ist.

**Wie getestet:** Mit einer Testseite, die Home Assistant mit Beispieldaten „vorspielt“, und einem
automatisch gesteuerten Browser (Playwright): Menü erscheint, enthält alle Geräte inkl. Umlauten,
und ein Wechsel schickt genau `select_source` mit dem richtigen Gerät.

---

## 4. Wie gute Entwickler hier gedacht haben

- **Erst schauen, dann bauen.** Bevor eine Zeile geschrieben wurde, haben wir gelesen, wie der Autor
  ähnliche Dinge löst. Die TV-Karte hatte schon ein Quellen-Menü, also sieht unseres genauso aus.
  Ein fremdes Projekt fühlt sich dann aus einem Guss an.
- **Kommentare erklären das *Warum*, nicht das *Was*.** „Liste nur neu bauen, wenn sie sich ändert,
  damit das offene Menü nicht zuklappt“ hilft in einem Jahr mehr als „baut die Liste“.
- **Prüfen vor dem Hochladen:** `bun run check` (Typen), `bun test` (Tests), `bun run build` (Paket).

---

## 5. Fallstricke, auf die wir gestoßen sind

| Problem | Ursache | Lösung |
| --- | --- | --- |
| Übersicht voller „Segment 001 … 015“-Lampen | Govee2MQTT legt für jedes LED-Segment eine eigene Lampe an | In Home Assistant ausblenden (*Entitäten → „Segment“ suchen → verstecken*). Flatwhite überspringt versteckte Entitäten. |
| Räume wie „Esstisch“ oder „Balkon Steckdose“ in der Raumleiste | Die Hue-Integration legt ihre Räume und Zonen als Bereiche an | Geräte den echten Räumen zuordnen, Schein-Bereiche löschen |
| Umlaute kaputt („KÃ¼che“) in der Testseite | Testseite ohne `<meta charset="utf-8">` | Nur ein Testproblem; Home Assistant liefert immer UTF-8 |

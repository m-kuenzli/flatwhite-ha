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
 ├── discover.ts    "Zero-Config": findet Räume, Lampen, Szenen und Geräte selbst
 ├── light-groups.ts  (Fork) Raum- und Gruppen-Kacheln mit Szenen-Knöpfen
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

### 3.2 Upstream-Update auf v1.4.0 (4. Dezember 2026)

Bevor es mit den Licht-Gruppen losging, war das Original schon **33 Commits weiter** (Version 1.4.0,
u. a. „Customise“: Karten und Räume per Fingertipp umsortieren und ausblenden). Hätten wir auf dem
alten Stand weitergebaut, hätten wir neue Teile in ein Haus eingebaut, dessen Wände der Architekt
gerade versetzt.

**Was passiert ist:** `git merge upstream/main`. Git konnte fast alles allein zusammenfügen. Genau
**ein** Konflikt: die riesige `update()`-Zeile in `home.ts`, in die wir den Ausgabegerät-Block für
Spotify eingebaut hatten und die der Autor gleichzeitig umgeschrieben hatte (statt
`x.textContent = …` jetzt überall `setText(x, …)`). Lösung: die neue Zeile des Autors nehmen und
unseren Block an derselben Stelle wieder einsetzen.

**Was man lernt:**
- **Früh und oft mergen.** Ein Konflikt nach zwei Tagen ist ein Handgriff, nach zwei Monaten ein
  Wochenende.
- **Je weniger wir in den Dateien des Autors ändern, desto seltener knallt es.** Darum stecken die
  Licht-Gruppen (3.3) fast komplett in einer eigenen Datei.
- **„Stable rendering“** (neu beim Autor): Ein Update von Home Assistant, das nichts Sichtbares
  ändert, darf keinen einzigen Knoten der Seite anfassen. Auf iPads ließ sonst ein Schwall
  winziger Änderungen die Seite springen. `setText` schreibt darum nur, wenn sich der Text wirklich
  unterscheidet. Unsere neuen Kacheln halten sich daran (es gibt sogar einen Test dafür).

### 3.3 Licht-Gruppen: eine Kachel pro Raum, eigene Gruppen, Szenen (Dezember 2026)

**Problem:** Die Übersicht zeigte jede Lampe einzeln. Bei 20 Lampen ist das ein Meer aus Kacheln, und
die eigentliche Frage „Ist im Wohnzimmer Licht an? Mach mal gemütlich.“ braucht fünf Fingertipps.

**Lösung („Beides“):**
1. **`lights_overview: rooms`** – die Übersicht zeigt **eine Kachel pro Raum**: An/Aus für alle,
   ein Helligkeitsregler für alle dimmbaren Lampen, und **Szenen-Knöpfe**. Die einzelnen Lampen gibt
   es weiter auf der jeweiligen Raumseite. Ohne die Option sieht alles aus wie im Original.
2. **`light_groups:`** – eigene Gruppen quer zu den Räumen („Esstisch“, „TV-Ecke“), mit eigenen
   Szenen. Die erscheinen auf der Übersicht in beiden Modi.
3. **Szenen automatisch:** Jede Szene in Home Assistant, die einem **Bereich** zugeordnet ist, landet
   als Knopf auf der Raum-Kachel und oben auf der Raumseite. Der Raumname wird abgeschnitten
   („Wohnzimmer Entspannen“ → „Entspannen“).

```yaml
lights_overview: rooms          # Standard ist "tiles" (wie im Original)
light_groups:
  - name: Esstisch
    icon: mdi:table-chair
    entities: [light.esstisch_1, light.esstisch_2]
    scenes: [scene.esstisch_dinner]       # optional; oder { entity: scene.x, name: Hell }
  - name: TV-Ecke
    icon: mdi:television
    entities: [light.tv_leiste, light.wohnzimmer_stehlampe]
```

**Wo im Code:**
- `src/light-groups.ts` (neu): welche Gruppen es gibt (`lightGroups`), wie viel davon an ist
  (`groupState`) und die Kachel selbst (`groupTile`).
- `src/discover.ts`: 5 Zeilen, die Szenen mit Bereich einsammeln.
- `src/home.ts`: nur Andock-Stellen (Kacheln einsetzen, Schalten/Dimmen/Szene ausführen).
- `src/home.css`: Abschnitt „Fork: light group tiles“ ganz am Ende.
- `tests/light-groups.test.ts`: 9 Tests.

**Was man daraus lernen kann:**
- **Rechnen und Zeichnen trennen.** `lightGroups` und `groupState` sind „reine Funktionen“: Daten
  rein, Ergebnis raus, kein Bildschirm. Die kann man in Millisekunden testen. Nur `groupTile` malt.
  Wie in einer Küche: Rezept berechnen ist etwas anderes als anrichten.
- **Die Kachel kennt Home Assistant nicht.** Sie bekommt einen „Host“ mit ein paar Fähigkeiten
  (`toggle`, `dim`, `scene`, `open`). Im Test ist der Host ein Notizblock, der mitschreibt, was
  gedrückt wurde; im Dashboard ist es die echte Karte. Das nennt man *Dependency Injection* –
  klingt groß, heißt nur: Werkzeug wird hereingereicht statt fest eingebaut.
- **Ein Aufruf für die ganze Gruppe.** Beim Dimmen schickt die Karte **einen**
  `light.turn_on`-Befehl mit allen Lampen (`entity_id: [a, b, c]`) statt drei einzelne. Das ist
  schneller, und die Lampen ändern sich gleichzeitig statt nacheinander.
- **Nur dimmen, was dimmbar ist.** Eine Steckdose oder eine reine An/Aus-Lampe würde beim Ziehen
  sonst einfach angehen. `isDimmable` schaut auf `supported_color_modes`.
- **Szenen haben keinen An/Aus-Zustand.** In Home Assistant ist der „Zustand“ einer Szene nur der
  Zeitpunkt, wann sie zuletzt aktiviert wurde. Darum leuchtet der Knopf nach dem Tippen kurz auf,
  statt dauerhaft „an“ zu bleiben.

**Zum Einrichten in Home Assistant:**
- Hue-Szenen werden importiert, haben aber **nicht immer einen Bereich**. Dann unter
  *Einstellungen → Entitäten → Szene anklicken → Zahnrad → Bereich* den Raum setzen. Ohne Bereich
  erscheint sie nicht automatisch (über `light_groups` kann man sie trotzdem einbinden).
- Wer `scenes:` selbst in die Karten-YAML schreibt, ersetzt damit die automatisch gefundenen
  komplett (wie bei `lights:` auch): `scenes: [{ entity: scene.x, name: Hell, room: wohnzimmer }]`.

**Wie getestet:** 9 automatische Tests plus Testseite mit Fake-Home-Assistant im Browser: Kacheln
zeigen „2 of 3 on“, der Raum-Schalter schaltet die beiden brennenden Lampen aus, der Szenen-Knopf
schickt `scene.turn_on`, der Regler schickt einen `light.turn_on` mit beiden Esstisch-Lampen.

---

## 4. Wie gute Entwickler hier gedacht haben

- **Erst schauen, dann bauen.** Bevor eine Zeile geschrieben wurde, haben wir gelesen, wie der Autor
  ähnliche Dinge löst. Die TV-Karte hatte schon ein Quellen-Menü, also sieht unseres genauso aus.
  Ein fremdes Projekt fühlt sich dann aus einem Guss an.
- **Kommentare erklären das *Warum*, nicht das *Was*.** „Liste nur neu bauen, wenn sie sich ändert,
  damit das offene Menü nicht zuklappt“ hilft in einem Jahr mehr als „baut die Liste“.
- **Prüfen vor dem Hochladen:** `bun run check` (Typen), `bun run test` (Tests), `bun run build` (Paket).
  Achtung: `bun run test`, nicht `bun test` – siehe Fallstricke.

---

## 5. Fallstricke, auf die wir gestoßen sind

| Problem | Ursache | Lösung |
| --- | --- | --- |
| Übersicht voller „Segment 001 … 015“-Lampen | Govee2MQTT legt für jedes LED-Segment eine eigene Lampe an | In Home Assistant ausblenden (*Entitäten → „Segment“ suchen → verstecken*). Flatwhite überspringt versteckte Entitäten. |
| Räume wie „Esstisch“ oder „Balkon Steckdose“ in der Raumleiste | Die Hue-Integration legt ihre Räume und Zonen als Bereiche an | Geräte den echten Räumen zuordnen, Schein-Bereiche löschen |
| Umlaute kaputt („KÃ¼che“) in der Testseite | Testseite ohne `<meta charset="utf-8">` | Nur ein Testproblem; Home Assistant liefert immer UTF-8 |
| Ein Strom-Test schlägt fehl („25-hour day“), aber nur bei uns | `bun test` läuft in unserer Zeitzone; die Tests sind für Irland (`Europe/Dublin`) geschrieben, wo die Uhr zu einer anderen Ortszeit umgestellt wird | Immer `bun run test` nehmen: das setzt `TZ=Europe/Dublin` selbst |
| `bun: command not found` auf dem Mac | Bun war nur in der Cloud-Session installiert | `brew install oven-sh/bun/bun`, danach einmal `bun install` im Repo |

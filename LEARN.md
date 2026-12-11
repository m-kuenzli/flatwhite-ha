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
 ├── washer.ts      (Fork) Waschmaschinen-Karte (ConnectLife)
 ├── espresso.ts    (Fork) Kaffeemaschine an einer smarten Steckdose (Shelly)
 ├── illustrations.ts (Fork) gezeichnete Gerätebilder
 ├── compact.ts     (Fork) halbhohe Kacheln auf der Übersicht
 ├── weather-sky.ts (Fork) bewegter Wetterhimmel
 ├── appliances.ts  (Fork) Helfer: Geräte-Entitäten unabhängig von der Sprache finden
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

### 3.4 Geräte-Kacheln: Geschirrspüler, Waschmaschine, Kaffeemaschine (Dezember 2026)

**Ausgangslage:** Drei Geräte, drei ganz verschiedene Arten, mit Home Assistant zu reden:

| Gerät | Anbindung | Was HA weiß |
| --- | --- | --- |
| Siemens SX63H800BE | Home Connect | alles: Zustand, Fortschritt, Endzeit, Programme, Optionen, Fernstart |
| Gorenje WM26 G400 | ConnectLife | fast alles: Restzeit, Programm, Temperatur, Schleudern, Optionen, Start/Pause/Stopp |
| Rocket Mozzafiato R | Shelly Plus Plug S | nur „Strom an/aus“ und „wie viele Watt fließen gerade“ |

**Überraschung 1: Den Geschirrspüler gab es schon, aber er wurde nicht gefunden.**
Flatwhite hat eine fertige Home-Connect-Kachel. Sie sucht aber nach englischen Namen wie
`sensor.geschirrspuler_operation_state`. Weil dein Home Assistant auf Deutsch eingerichtet ist,
heißt die Entität `sensor.kuche_geschirrspuler_betriebszustand`. Die Kachel war also blind.

Die Lösung ist der **Übersetzungsschlüssel** (*translation key*). Jede Entität hat neben ihrem
Namen ein Etikett, das in **jeder** Sprache gleich ist: `operation_state`. Das ist wie die
Artikelnummer im Möbelhaus: Das Regal heißt in Schweden „Billy“ und bei uns „Bücherregal“, aber die
Nummer bleibt dieselbe. `appliances.ts` sucht deshalb so: „Gib mir vom selben Gerät die Entität mit
der Nummer `operation_state`“. Damit funktionieren jetzt alle drei Kacheln in jeder Sprache.

**Neu: Waschmaschinen-Kachel (`washer.ts`).** Sie sieht aus wie die Geschirrspüler-Kachel, sie
benutzt sogar deren Stylesheet. Dazu kommen:
- ein **Ring** mit Fortschritt. ConnectLife liefert keine Prozente, also rechnet die Kachel selbst:
  (Gesamtdauer − Restzeit) ÷ Gesamtdauer;
- „1h 23m left · done at 21:36“;
- **Auswahlfelder** für Programm, Temperatur, Schleudern und Modus. Bei 35 Programmen wären Knöpfe zu
  viele; ein Auswahlfeld ist wie ein Klappmenü im Restaurant statt 35 Tellern auf dem Tisch;
- **Options-Knöpfe** (Vorwäsche, Extra-Spülen, Dampf, Knitterschutz, Wasser+, Spülstopp,
  Kindersicherung). Ein Knopf erscheint nur, wenn das gewählte Programm die Option anbietet;
  ConnectLife meldet die anderen als „nicht verfügbar“;
- **Start / Pause / Fortsetzen** in einem Knopf. Er zeigt, was die Maschine gerade anbietet, denn
  ConnectLife schaltet unpassende Knöpfe auf „nicht verfügbar“;
- **Stopp mit Sicherheitsabfrage:** zweimal tippen innerhalb von 4 Sekunden;
- unten der Verbrauch von heute: Strom, Wasser und während des Waschens die Wassertemperatur.

**Neu: Kaffeemaschinen-Kachel (`espresso.ts`).** Eine Steckdose weiß nicht, ob der Kaffee warm
ist. Die Kachel **leitet** es deshalb ab, wie man es auch selbst tun würde:
- **Wie lange ist sie schon an?** Home Assistant merkt sich, wann der Schalter zuletzt umgelegt
  wurde (`last_changed`).
- **Aufheizzeit:** Eine Zweikreismaschine wie die Mozzafiato braucht etwa 25 Minuten. Daraus wird
  „Ready in about 16 min“ und ein Ring, der sich füllt. Die Zeit lässt sich mit `warmup:` einstellen.
- **Heizt sie gerade?** Fließen mehr als 300 Watt, läuft das Heizelement. Dann leuchtet die
  Watt-Anzeige oben rechts. Ist die Maschine warm, leuchtet sie nur noch ab und zu kurz auf, wenn
  nachgeheizt wird, um die Temperatur zu halten.
- **Sicherheitsmeldungen** der Steckdose (Überhitzung, Überlast) erscheinen rot.

**Oben in der „Happening now“-Leiste** erscheinen jetzt auch „1h 23m left · Washer“ und
„Coffee ready in 16 min“. Bei der Kaffeemaschine ist dort direkt ein Aus-Knopf. Die Raumzeile zeigt
„Washer running“ bzw. „Coffee on“.

**Wo im Code:**
- `src/appliances.ts` (neu): Entitäten per Übersetzungsschlüssel finden, Zeit hübsch schreiben
  („1h 12m“), Setter, die nur schreiben, wenn sich etwas ändert.
- `src/washer.ts` + `washer.css` (neu), `src/espresso.ts` + `espresso.css` (neu).
- `src/dishwasher.ts`: nur eine Zeile Logik (`entities`-Tabelle vor dem Präfix prüfen), dazu die Option
  „Half load“ und der Programmname „Mixed load“.
- `src/discover.ts`: findet den deutschen Geschirrspüler, die ConnectLife-Waschmaschine und eine
  Steckdose, die „Kaffee/Coffee/Espresso“ im Namen hat.
- `src/home.ts`, `customise.ts`, `home.css`: Andock-Stellen. Die neuen Kacheln lassen sich im
  Anpassen-Modus verschieben, ausblenden und einem Raum zuordnen wie alle anderen.
- `tests/appliances.test.ts`: 12 Tests, mit deinen echten (deutschen) Entitätsnamen als Testdaten.

**Was man daraus lernen kann:**
- **Nach Bedeutung suchen, nicht nach Namen.** Namen ändern sich (Sprache, Umbenennen), Bedeutungen
  nicht. Das gilt weit über Programmieren hinaus.
- **Aus wenig Daten viel machen, aber ehrlich bleiben.** Die Steckdose kennt keine Temperatur. Die
  Kachel sagt deshalb „Ready in **about** 16 min“ und nicht „93,5 °C“.
- **Ein Test hat einen echten Fehler gefunden.** Die neuen Kacheln haben bei jedem Update (mehrmals
  pro Sekunde) Werte neu geschrieben, auch unveränderte. Für das Auge ist das unsichtbar, aber der
  Browser muss neu zeichnen, und bei Glas mit Unschärfe kostet das Akku und kann auf dem iPad
  flackern. Jetzt gilt überall: nur schreiben, wenn sich etwas ändert (`flip`, `hide`, `disable`,
  `setAttr`). Der Test zählt die Änderungen bei einem zweiten, identischen Update; es müssen 0 sein.

**Fotos:** Flatwhite liefert keine Produktfotos mit (Urheberrecht der Hersteller). Lege eigene
freigestellte Bilder (PNG/WebP mit transparentem Hintergrund) nach
`config/www/flatwhite-home/photos/`: `dishwasher.webp`, `washer.webp`, `espresso.webp`. Ohne Foto
zeigt die Kachel ein Symbol.

**Wie getestet:** 12 neue automatische Tests (insgesamt 161) plus Testseite mit deinen echten
Entitätsnamen, hell und dunkel, im Leerlauf und mitten im Programm.

### 3.5 Bilder, halbhohe Kacheln, bewegter Wetterhimmel (7. Dezember 2026)

**Bilder statt Symbole** (`illustrations.ts`). Herstellerfotos sind urheberrechtlich geschützt, und dein
Fork ist öffentlich. Deshalb sind die drei Geräte **selbst gezeichnet**, als **SVG**. Ein Foto ist ein
Mosaik aus Pixeln; ein SVG ist eine **Bauanleitung** („Kreis hier, Linie dort“). Es bleibt in jeder
Größe scharf und kann sich bewegen: Die Trommel dreht sich beim Waschen, über der Rocket steigt Dampf
auf. Liegt ein eigenes Foto im Foto-Ordner, gewinnt das Foto.

**Halbhohe Kacheln** (`compact.ts`, `compact.css`). Wie ein Klappmesser: zu sehen ist, was man täglich
braucht, der Pfeil oben rechts klappt den Rest aus. Auf den Raumseiten bleiben die Kacheln groß.
Zurück zur alten Größe: `tile_size: normal`.

**Wetterhimmel** (`weather-sky.ts`, `weather-sky.css`). Sonne, Mond, Sterne, Wolken, Regen, Schnee,
Nebel, Wind, Blitz. Ausschalten: `weather_effects: false`.

**Was man daraus lernen kann:**
- **Der Tapeten-Trick.** 100 einzelne Regentropfen zu bewegen, würde ein Tablet ins Schwitzen bringen.
  Stattdessen gibt es ein kleines Muster mit 8 Tropfen, das sich wie eine Tapete wiederholt. Bewegt wird
  nur die ganze Tapete, genau um eine Musterhöhe, dann springt sie unsichtbar zurück.
- **Nacht ist keine Uhrzeit.** Im Dezember ist es um 17 Uhr dunkel, im Juni um 21 Uhr hell. Der Himmel
  fragt deshalb die Sonne (`sun.sun` in Home Assistant).
- **Rücksicht:** Wer am Gerät „Bewegung reduzieren“ einstellt, bekommt ein Standbild.

### 3.6 Was läuft im Fernseher? (7. Dezember 2026)

Ist der Fernseher an, zeigt sein Bildschirm in der Kachel die laufende Quelle: das rote Netflix-N, YouTube,
Prime Video, HDMI … (`tv-source.ts`, `tv-source.css`).

**Der Haken:** Die Samsung-Integration ist wie eine **Fernbedienung**. Sie kann Befehle senden und merkt, ob
der Fernseher an ist, aber sie schaut nicht auf den Bildschirm. **SmartThings** (Samsungs Cloud) kann das. Beide
zusammen: Die Samsung-Integration steuert, SmartThings erzählt, was läuft. Einrichten: *Einstellungen →
Geräte & Dienste → Integration hinzufügen → SmartThings*. Flatwhite findet sie dann selbst.

**Was man daraus lernen kann:**
- **Erst fragen, ob die Daten existieren, dann bauen.** Das schönste Logo nützt nichts, wenn niemand sagt, welches.
- **Lieber nichts als etwas Falsches.** „Merk dir die zuletzt angetippte App“ wäre einfach gewesen, aber mit der
  echten Fernbedienung umgeschaltet, würde die Kachel lügen. Unbekannt heißt deshalb: kein Logo.

### 3.7 Alles auf eine Seite, Tankstellen, Personen (8. Dezember 2026)

**Eine Seite ohne Scrollen** (`fit.ts`, `fit.css`). Die Übersicht war 1886 Pixel hoch, das iPad zeigt knapp 970.
Nur zu schrumpfen wäre wie ein Plakat auf eine Briefmarke zu drucken. Besser ist **Kofferpacken**: erst
umsortieren (Wetter und Licht links, Geräte rechts), Doppeltes weglassen (die Raumliste; die Räume stehen schon
als Licht-Kacheln da), und erst ganz zum Schluss ein wenig zusammendrücken. Zurück: `one_page: false`.

**Tankstellen und Personen** (`map-pages.ts`). Zwei neue Seiten für die Leiste unten. Tankstellen erscheinen
von selbst, sobald die Integration **Tankerkönig** läuft. Personen sind vorbereitet, aber noch ausgeschaltet
(einschalten: `pages: [fuel, people]`). Die Karte ist die von Home Assistant, wir mussten keine eigene bauen.

**Heizung** (`heating.ts`). Eine Leiste unter dem Wetter: Temperatur je Raum, mit − und + für die Wunschtemperatur.
Wer dreimal tippt, löst nur **einen** Funkbefehl aus: Die Kachel wartet kurz, wie ein Kellner, der erst die ganze
Bestellung aufnimmt, bevor er in die Küche läuft. Das schont die Batterien der Thermostate.

**Was man daraus lernen kann:**
- **Messen statt raten.** Der Code prüft nach dem Aufbau, ob irgendwo Inhalt übersteht, und verkleinert nur so
  weit wie nötig. Deshalb passt es hochkant, quer und mit offener Seitenleiste.
- **Ein Standort ohne Uhrzeit ist wertlos.** „Zuhause“ von vor drei Stunden ist etwas anderes als von eben.
  Deshalb steht immer dabei, wann sich das Handy zuletzt gemeldet hat.

### 3.8 Packstation und ganze Preise auf der Tankstellen-Karte (10. Dezember 2026)

**Packstation** (`packstation.ts`, `packstation.css`). Eine eigene Seite zeigt je Packstation, wie viele Fächer
in S, M, L und XL frei sind. Die Fächer sind als Türen gezeichnet: S niedrig, XL hoch, wie an der Station.
Grün heißt frei, rot heißt voll, ein Strich heißt „DHL hat nichts gemeldet“.

Woher die Zahlen kommen: Flatwhite fragt DHL **nicht selbst**. Das macht die Integration
**DHL Packstation Availability** (von TylonHH, über den Marketplace). Sie fragt alle 15 Minuten den
Standortfinder auf dhl.de ab und legt pro Station Sensoren an. Wir lesen nur diese Sensoren, wie beim Wetter:
Der Wetterdienst misst, wir zeigen schön an. Das hat zwei Gründe: Der Browser auf dem iPad darf ohnehin nicht
einfach bei dhl.de anfragen, und wenn DHL etwas ändert, repariert das die Integration, nicht wir.

Wichtig: Das ist **keine offizielle Schnittstelle**. DHL kann sie jederzeit ändern. Und nicht jede Station
meldet Zahlen. Hat DHL einer Station keinen Ortsnamen gegeben (wie „LIDL Markt“), heißt sie nach ihrer Straße.

**Ganze Preise auf der Karte** (`map-pages.ts`). Die Blasen der Karte sind 48 Pixel breit, gedacht für
Initialen wie „MK“. „1,819 €“ passte nicht hinein und wurde zu „,819“. Jetzt steht dort „1,819“ in kleinerer
Schrift; das Euro-Zeichen steht weiter in der Liste daneben.

**Was man daraus lernen kann:**
- **Nicht jede Arbeit selbst machen.** Daten holen und Daten zeigen sind zwei Aufgaben. Wer beides trennt,
  muss bei einer Änderung nur einen Teil anfassen.
- **„Unbekannt“ ist nicht „null“.** Ein fehlender Wert wird als Strich gezeigt, nie als 0. Sonst glaubt man,
  die Station sei voll, obwohl nur die Antwort fehlt.


### 3.9 Kompakte Staubsauger-Kachel (11. Dezember 2026)

**Der Roborock S50** ist über die Integration **Xiaomi Home** in Home Assistant. Die Anmeldung springt fest auf
`homeassistant.local:8123` zurück; man ersetzt in der Adresszeile nur diesen Teil durch die echte Adresse, der
Anmeldecode steckt im hinteren Teil.

**Die neue Kachel** (`vacuum-compact.ts`, `vacuum-compact.css`). Die Original-Kachel ist für Dreame-Sauger mit
Live-Karte und Räumen gebaut. Der S50 hat davon nichts, also zeigte sie leere Felder und keinen Akku. Jetzt gibt
es eine kleine Kachel wie bei der Waschmaschine: Status, Akku, Start/Stopp, zur Station, und unter „Mehr“
„Finden“ (er piept) und die Saugstärke. Flatwhite nimmt die große Karte nur für Dreame, sonst die kleine.
Zurück zur großen: `vacuum_card: full`.

**Was man daraus lernen kann:**
- **Fragen, was ein Gerät kann, statt es anzunehmen.** Home Assistant sagt bei jedem Sauger in einer Zahl
  (`supported_features`), welche Knöpfe er versteht. Der S50 kann nicht pausieren, also zeigt die Kachel „Stop“.
- **Daten finden, wo sie liegen.** Den Akku liefert nicht jeder Sauger selbst, sondern manchmal ein eigener
  Sensor am selben Gerät. Die Kachel schaut an beiden Stellen nach.

### 3.10 Staubsauger-Seite und Raum-Menü (11. Dezember 2026)

**Raum-Menü** (`room-menu.ts`). Unten in der Leiste stehen nur noch Übersicht und die Seiten (Fuel, Packstation,
Vacuum). Alle Räume stecken hinter einem Knopf **„Rooms“**, der eine Liste aufklappt, wie eine Schublade statt
eines vollen Regals. Die Zahl am Knopf sagt, wie viele Lichter in allen Räumen brennen; in einem Raum trägt der
Knopf dessen Namen. Zurück zur alten Leiste: `rooms_menu: false`.

**Staubsauger-Seite** (`vacuum-page.ts`). Jeder Sauger bekommt eine große Karte: links die Karte der Wohnung,
rechts Start/Stopp, Station und Saugstärke, darunter die Räume zum Antippen und „Diesen Raum saugen“.
Die Karte und die Räume liefert nur die passende Integration: Dreame von selbst, Roborock über die offizielle
Roborock-Integration. Über Xiaomi Home bekommt der S50 nur die Knöpfe, an Stelle der Karte steht ein Hinweis.

**Was man daraus lernen kann:**
- **Selten Gebrauchtes wegräumen, aber nicht wegwerfen.** Die Räume sind noch da, nur einen Tipp weiter.
- **Bauen, was die Daten hergeben.** Die Seite zeigt Karte und Räume, sobald ein Sauger sie liefert. Bis dahin
  sagt sie ehrlich, warum sie fehlen, statt leere Felder zu zeigen.

### 3.11 Rollos und Markise (11. Dezember 2026)

**Woher die Rollos kommen.** Die Funkrollos von 3T Motors spricht nur die everHome CloudBox an. Dafür gibt es jetzt
eine eigene kleine HA-Erweiterung in einem eigenen Repo ([everhome-ha](https://github.com/m-kuenzli/everhome-ha)):
der Dolmetscher zwischen HA und der everHome-Cloud. Markise und Wohnzimmer-Rollo hängen an Shellys. Für Flatwhite
ist das egal: Alles sind in HA ganz normale Rollos (`cover.*`).

**Rollo-Karte** (`covers.ts`, `covers.css`).
- **Übersicht:** Eine kleine Kachel rechts: „7 offen · 2 zu“ und darunter nebeneinander *Alle*, *Wohnung*, *Keller*
  mit je ▲ und ▼. Die Etagen kommen aus HA (Raum → Etage). Ein Rollo ohne Raum fährt nur bei „Alle“ mit.
- **Raumseite:** Jedes Rollo des Raums bekommt eine eigene Zelle mit ▲ ■ ▼. Kennt es seine Position (Shelly), gibt
  es zusätzlich einen Schieberegler.
- **Nicht dabei:** Frunk und Ladeklappe des Tesla und Garagentore. Sie sind in HA auch „Rollos“, haben aber eine
  andere Geräteklasse.
- **Namen:** „Rollo_Wohnzimmer_Plus2PM“ wird zu „Rollo Wohnzimmer“. Unterstriche und der Shelly-Modellname fallen weg.

**Was man daraus lernen kann:**
- **Zusammenfassen, wo man selten Einzelnes braucht.** In der Übersicht reichen „alle runter“ und „Keller runter“.
  Einzelne Rollos gibt es einen Tipp weiter auf der Raumseite. So bleibt die eine iPad-Seite übersichtlich.
- **Ehrlich mit Unwissen umgehen.** Funkrollos melden nichts zurück. Die Karte zeigt, was HA glaubt (den letzten
  Befehl), und lässt bei ihnen beide Richtungen offen.

### 3.12 Übersicht aufgeräumt (11. Dezember 2026)

- **Wetter als flache Zeile:** jetzt, die nächsten Stunden, drei Tage nebeneinander statt ein hoher Kasten
  (`weather.css`, `slim`). Zurück: `weather_size: normal`.
- **Rechte Spalte schmaler:** links 2,6 Teile, rechts 1 Teil statt 2 zu 1 (`fit.css`). Zurück: `narrow_tiles: false`.
- **Rollo-Kachel:** heißt „Rollos“ und zeigt nur die Wohnung (`covers: {name, floors}` in der Dashboard-Einstellung).
  Keller und „Alle“ gibt es auf den Raumseiten.
- **Lichtkacheln kleiner:** Auf der Übersicht ohne Szenen-Knöpfe. Das spart eine Zeile pro Kachel, deshalb passen
  mehr nebeneinander. Die Szenen bleiben auf der Raumseite. Zurück: `tile_scenes: true`.
- **Lieblings-Szenen:** Über den Lichtern eine Zeile mit Ein-Tipp-Knöpfen (`favorite_scenes`), z. B. „Kino Lina“.
  Der Raumname fällt weg, weil er schon im Szenennamen steckt.
- **Keine doppelten Hinweise:** Die Leiste oben zeigt nur noch, was keine eigene Kachel hat. „Kaffee fertig“ steht
  schon auf der Kaffee-Kachel, „8 Lichter an“ schon bei *Lights*. Offene Türen bleiben. Zurück: `hint_duplicates: true`.

**Was man daraus lernen kann:**
- **Jede Info nur an einer Stelle.** Steht etwas doppelt da, liest man beides und gewinnt nichts.
- **Platz freiräumen, bevor man ihn füllt.** Unten links ist jetzt Luft. Dort könnten später die wichtigen Hinweise
  und To-dos hin.

### 3.13 Abfallkalender (11. Dezember 2026)

**In HA:** Die .ics-Datei der Gemeinde wurde in einen **lokalen Kalender „Abfall“** importiert (`calendar.abfall`).
Das ist ein eingebauter HA-Baustein, man muss nichts installieren. Die Datei ist ein Schnappschuss und reicht nur bis
Jahresende. Für das neue Jahr exportiert man sie neu und importiert sie wieder. Oder man steigt später auf die
Erweiterung „Waste Collection Schedule“ um, die den Kalender selbst nachlädt.

**In Flatwhite** (`waste.ts`): Alle 30 Minuten fragt die Karte den Kalender nach den nächsten Tagen. Ab 15 Uhr am Vortag
steht oben „Tomorrow: Gelbe Tonne“, am Abholtag bis 10 Uhr „Today: …“. Farbe und Symbol richten sich nach dem Namen:
gelb mit Recycling-Zeichen, grün mit Blatt für Bio, blau für Papier, grau für Restmüll.

**Was man daraus lernen kann:**
- **Eine Erinnerung ist nur zur richtigen Zeit nützlich.** Der Hinweis erscheint nur, wenn man handeln muss, und sonst nie.

### 3.14 Rollo-Seite, „Coming up“ und das Wetter-Rätsel (11. Dezember 2026)

**Das leere Wetter.** Im echten Dashboard war der Wetter-Kasten leer. Die automatische Suche (`discover.ts`) hatte die
Homematic-Wetterstation genommen, und die kennt nur das Jetzt, keine Vorhersage. Jetzt wird zuerst ein Wetterdienst
mit Vorhersage gewählt (Met.no, `weather.home`). Lehre: Eine Testseite mit erfundenen Daten zeigt nur, was man ihr
gibt. Das echte System hatte zwei Wetter-Quellen, die Testseite nur eine.

**Rollo-Seite** (`covers.ts`, `FlatwhiteCoversPage`). Unten in der Leiste steht jetzt „Rollos“. Die Seite zeigt eine
Karte pro Etage (Wohnung, Keller) mit ▲▼ für die ganze Etage und jedes Rollo einzeln, am Ende die Rollos ohne Raum.
Die kleine Kachel in der Übersicht ist dafür weg. Zurück holt man sie mit `covers: {overview: true}`.

**„Coming up“** (`upcoming.ts`). Unter den Lichtern steht eine Leiste mit den nächsten Abfuhrterminen der kommenden
drei Wochen. „Tomorrow“ und „Today“ sind hervorgehoben. Sie füllt den Platz, der vorher leer war, und kann später
To-dos und Termine aufnehmen.

**Lichter:** sechs nebeneinander. Lange Namen dürfen zwei Zeilen nehmen statt abgeschnitten zu werden.
**Rechte Spalte:** 2,3 zu 1, ein Mittelweg. Bei 2,6 zu 1 wurden Namen wie „Dishwasher“ abgeschnitten.
---

## 4. Wie gute Entwickler hier gedacht haben

- **Erst schauen, dann bauen.** Bevor eine Zeile geschrieben wurde, haben wir gelesen, wie der Autor
  ähnliche Dinge löst. Die TV-Karte hatte schon ein Quellen-Menü, also sieht unseres genauso aus.
  Ein fremdes Projekt fühlt sich dann aus einem Guss an.
- **Kommentare erklären das *Warum*, nicht das *Was*.** „Liste nur neu bauen, wenn sie sich ändert,
  damit das offene Menü nicht zuklappt“ hilft in einem Jahr mehr als „baut die Liste“.
- **Prüfen vor dem Hochladen:** `bun run check` (Typen), `bun run test` (Tests), `bun run build` (Paket).
  Achtung: `bun run test`, nicht `bun test` – siehe Fallstricke.
- **So kommt eine Änderung in dein Home Assistant (seit Dezember 2026):**
  1. **Branch** für die Aufgabe, z. B. `feat/appliance-tiles`: eine Kopie zum Herumprobieren, `main`
     bleibt sauber.
  2. **Commit** (Schnappschuss auf dem Mac) und **Push** (Branch auf GitHub sichern).
  3. **Pull Request** auf GitHub: alle Änderungen rot/grün auf einer Seite. GitHub prüft automatisch
     Typen, **Tests** und Build (`validate.yml`) und zeigt einen grünen Haken.
  4. **Merge**: Wenn alles passt, wird der Branch in `main` übernommen.
  5. **Release** (z. B. `v1.4.0-mk.2`): Erst jetzt baut GitHub die fertige `flatwhite-home.js`
     (`release.yml`) und der Marketplace in Home Assistant bietet das Update an.
  Merksatz: **Push sichert den Code, Release liefert ihn aus.**

---

## 5. Fallstricke, auf die wir gestoßen sind

| Problem | Ursache | Lösung |
| --- | --- | --- |
| Übersicht voller „Segment 001 … 015“-Lampen | Govee2MQTT legt für jedes LED-Segment eine eigene Lampe an | In Home Assistant ausblenden (*Entitäten → „Segment“ suchen → verstecken*). Flatwhite überspringt versteckte Entitäten. |
| Räume wie „Esstisch“ oder „Balkon Steckdose“ in der Raumleiste | Die Hue-Integration legt ihre Räume und Zonen als Bereiche an | Geräte den echten Räumen zuordnen, Schein-Bereiche löschen |
| Umlaute kaputt („KÃ¼che“) in der Testseite | Testseite ohne `<meta charset="utf-8">` | Nur ein Testproblem; Home Assistant liefert immer UTF-8 |
| Ein Strom-Test schlägt fehl („25-hour day“), aber nur bei uns | `bun test` läuft in unserer Zeitzone; die Tests sind für Irland (`Europe/Dublin`) geschrieben, wo die Uhr zu einer anderen Ortszeit umgestellt wird | Immer `bun run test` nehmen: das setzt `TZ=Europe/Dublin` selbst |
| `bun: command not found` auf dem Mac | Bun war nur in der Cloud-Session installiert | `brew install oven-sh/bun/bun`, danach einmal `bun install` im Repo |

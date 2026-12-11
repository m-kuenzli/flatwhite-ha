<p align="center">
  <img src="docs/banner.webp" alt="Flatwhite: a calm, Liquid Glass dashboard for Home Assistant" width="100%" />
</p>

<h1 align="center">Flatwhite</h1>

<p align="center">
  A calm, glanceable dashboard for Home Assistant in the style of Apple's Liquid Glass.<br />
  Frosted panels lit by one moving light, round glass controls, and real photos of your own devices.
</p>

<p align="center">
  <a href="../../releases/latest"><img src="https://img.shields.io/github/v/release/flatwhiteflow/flatwhite-ha?style=flat&label=release&labelColor=3a2f27&color=b9814a" alt="Latest release"></a>
  <a href="https://my.home-assistant.io/redirect/hacs_repository/?owner=flatwhiteflow&repository=flatwhite-ha&category=plugin"><img src="https://img.shields.io/badge/HACS-custom-8a7564?style=flat&labelColor=3a2f27" alt="HACS custom repository"></a>
  <a href="https://www.home-assistant.io"><img src="https://img.shields.io/badge/Home%20Assistant-dashboard-8a7564?style=flat&logo=homeassistant&logoColor=white&labelColor=3a2f27" alt="Home Assistant dashboard"></a>
  <a href="LICENSE"><img src="https://img.shields.io/github/license/flatwhiteflow/flatwhite-ha?style=flat&labelColor=3a2f27&color=8a7564" alt="MIT license"></a>
  <a href="https://buymeacoffee.com/flatwhiteflow"><img src="https://img.shields.io/badge/buy%20me%20a-flat%20white-e8c48a?style=flat&logo=buymeacoffee&logoColor=white&labelColor=3a2f27" alt="Buy me a flat white"></a>
</p>

<table>
  <tr>
    <td width="50%" align="center" valign="top"><b>Dark mode</b><br /><sub>Warm espresso, not black</sub><br /><br /><img src="docs/cards/tile-overview-dark.webp" alt="The overview in dark mode: greeting, live capsules and the weather"></td>
    <td width="50%" align="center" valign="top"><b>Customise</b><br /><sub>Drag, hide and rename by touching it</sub><br /><br /><img src="docs/cards/tile-customise.webp" alt="Customise mode: the edit bar, a card's controls and the room pills"></td>
  </tr>
  <tr>
    <td width="50%" align="center" valign="top"><b>Electricity</b><br /><sub>A week by rate, with your peak day</sub><br /><br /><img src="docs/cards/tile-electricity.webp" alt="The Electricity card: a week of usage stacked by night, day and peak rate"></td>
    <td width="50%" align="center" valign="top"><b>Robot vacuum</b><br /><sub>Tap rooms on the map to clean just those</sub><br /><br /><img src="docs/cards/tile-vacuum.webp" alt="The robot vacuum card with its live map"></td>
  </tr>
  <tr>
    <td width="50%" align="center" valign="top"><b>Car</b><br /><sub>Battery, range, climate, sentry and frunk</sub><br /><br /><img src="docs/cards/tile-tesla.webp" alt="The car card: battery arc, range and controls"></td>
    <td width="50%" align="center" valign="top"><b>Dishwasher</b><br /><sub>Programs, options and finish time</sub><br /><br /><img src="docs/cards/tile-dishwasher.webp" alt="The dishwasher card: programs and options"></td>
  </tr>
  <tr>
    <td width="50%" align="center" valign="top"><b>3D printer</b><br /><sub>Camera, progress and AMS colours</sub><br /><br /><img src="docs/cards/tile-printer.webp" alt="The 3D printer card: print, temperatures and AMS filaments"></td>
    <td width="50%" align="center" valign="top"><b>Weather</b><br /><sub>Now, the next hours and the week</sub><br /><br /><img src="docs/cards/tile-weather.webp" alt="The weather card: now, the next hours and the week"></td>
  </tr>
</table>

<sub>Screenshots from a real home. Product photos aren't included in this repo; add your own (see [Your own photos](#your-own-photos)).</sub>

## Why Flatwhite

Most Home Assistant dashboards are either the default grid of entities or a project: hours of YAML, a dozen custom cards and card-mod tweaks, rebuilt every time you add a device. And the result often looks like a control panel for a server room, which is not what the rest of the household wants on the kitchen wall.

Flatwhite is the opposite trade:

- **One line, and it's done.** Add `type: custom:flatwhite-home-card` and it builds itself from your areas, lights, speakers and integrations. A new lamp or a new room shows up on its own.
- **Calm enough to live with.** Frosted glass, one soft light, real photos of your own devices, a warm dark mode. It shows what's happening right now and stays quiet otherwise, so it reads at a glance on a wall tablet, a phone or a desktop.
- **Cards that replace whole setups.** Tap rooms on the robot vacuum's map to clean just those, watch the 3D printer's camera, see the dishwasher's finish time, the car's range, the espresso machine's boilers, and a week of electricity by night, day and peak rate, each in one card that already knows your integration.
- **Arrange it by touching it.** Drag rooms and cards into your own order, hide what you don't use, choose which room each appliance lives in, without opening YAML ([Customise without YAML](#customise-without-yaml)).
- **Free, and installs through HACS.**

## What's in it

**Around the house**
- **Happening now**: live capsules that only appear when something is going on: lights on, music playing, a wash running, the car charging, a print running, a door left open.
- **Weather**: now, the next hours, and the week as temperature-range bars on one shared scale.
- **Rooms**: every room with what's happening there. Tap to open it, or switch all its lights at once.
- **Lights**: a glass tile per light that glows when it's on, with a capsule brightness slider and an optional door sensor (for wardrobes and cupboards).
- **Listening**: speaker picker with product photos, artwork, transport and volume.
- **TV**: power, volume, favourite apps and sources, with a daily illustration on its screen.
- **Coffee**: La Marzocco Linea Micra / Mini / Mini R: power, temperature, steam and boilers.

**Appliances**
- **Dishwasher** (Home Connect): progress ring, finish time, programs and options.
- **Tesla** (Tesla Fleet): battery arc, range, lock, climate, sentry, frunk. While the car sleeps it shows the last known values instead of "unknown".
- **Robot vacuum** (Dreame / Mova): live map where you **tap rooms to clean just those**, plus suction, water and route.
  Other vacuums (this fork), e.g. a Roborock through Xiaomi Home, get a compact tile: status, battery, Start / Stop, Dock, and under More: Find and the suction level. `vacuum_card: full` brings back the map card, `vacuum_card: compact` forces the tile.
- **3D printer** (Bambu Lab): live camera while printing, progress and layers, temperatures and AMS filament colours.

**Electricity**
- **Day | Week | Month**, with **‹ ›** to page back through earlier days, weeks and months.
- **Day**: your meter's latest day against your usual, the cost, and that day hour by hour coloured by night, day and peak rates, plus the month so far against last month.
- **Week and Month** (the last 7 or 30 days): one bar per day stacked by rate, your **peak day** marked with its total, a dashed daily average, the period total against the period before, and the night / day / peak split in kWh and %.
- **Tap any bar** to read it (works on phones); tap a day again to open it hour by hour.
- Works with meters that report a day late (ESB Networks in Ireland: see [Irish smart meters](#irish-smart-meters-esb-networks)) and adds a live kW reading when you have a power sensor.

**Network**
- Internet status and latency, the last speed test with a **Run test** button, Technitium ad blocking with **Pause 5 min**, and your Tailscale devices.

**How it feels**
- Controls answer the moment you touch them, and sliders drive the device while you drag.
- Light and dark mode, three backdrops, and a room bar whose pill springs between rooms (in Chrome and Edge it bends what's behind it like real glass).
- Follows Reduce motion, Reduce transparency and Increase contrast. Missing entities hide their card; missing photos fall back to icons.
- **Works with no setup**: rooms, lights, speakers and appliances come from your Home Assistant areas and integrations.

## Install

### With HACS (recommended)

[![Open your Home Assistant instance and open Flatwhite inside HACS.](https://my.home-assistant.io/badges/hacs_repository.svg)](https://my.home-assistant.io/redirect/hacs_repository/?owner=flatwhiteflow&repository=flatwhite-ha&category=plugin)

1. Click the button above, or in HACS open **⋮ → Custom repositories**, add `https://github.com/flatwhiteflow/flatwhite-ha` with type **Dashboard**, and search for Flatwhite.
2. Click **Download**. HACS adds the dashboard resource for you.
3. Create a new dashboard (**Settings → Dashboards → Add dashboard → New dashboard from scratch**), open it, choose **⋮ → Edit dashboard → ⋮ → Raw configuration editor**, and paste:

   ```yaml
   views:
     - title: Home
       type: panel
       cards:
         - type: custom:flatwhite-home-card
   ```

That's it: Flatwhite builds itself from your Home Assistant (see [What it finds on its own](#what-it-finds-on-its-own)). Updates then arrive through HACS like any other card.

### By hand

1. Download `flatwhite-home.js` from the latest [release](../../releases/latest) and copy it to `config/www/flatwhite-home/flatwhite-home.js`.
2. Add it as a dashboard resource (**Settings → Dashboards → ⋮ → Resources**): URL `/local/flatwhite-home/flatwhite-home.js`, type **JavaScript module**. After replacing the file later, add `?v=2` (then `?v=3`…) to that URL so phones and tablets fetch the new one.
3. Create the dashboard as in step 3 above.

## Your own photos

Flatwhite ships **without product photos or logos**. They belong to their brands, so use your own. Put image files in

```
config/www/flatwhite-home/photos/
```

and the cards pick them up. Transparent PNG or WebP cut-outs look best. Any file you don't add is simply skipped.

| File | Used by |
| --- | --- |
| `car.webp` | Tesla card |
| `vacuum.webp` | Robot vacuum card (small, top right) |
| `dishwasher.webp` | Dishwasher card |
| `washer.webp` | Washer card (this fork) |
| `espresso.webp` | Espresso card (this fork; set `photo:` for another file name) |
| `printer.webp` | 3D printer card (shown when it isn't printing) |
| `tv.webp` | TV card; also set `tv_screen` so the daily picture lands on its screen |
| `homepod-mini.webp`, `sonos-one.webp`, `speaker.webp` | Speaker picker |
| `coffee-<model>-<finish>.webp` | Coffee card, e.g. `coffee-micra-cream.webp` (models `micra`, `mini`, `mini-r`) |
| `wordmark-<model>.svg`, `la-marzocco.svg` | Optional logos on the coffee card (used as masks, so any single-colour SVG works) |

To keep the photos somewhere else, set `photos: /local/your/folder` on the card.

## What it finds on its own

With no options at all, Flatwhite reads your Home Assistant setup:

| What | Where it comes from |
| --- | --- |
| Rooms | Your **areas** (in floor order when you use floors). Only areas with something to show get a page. |
| Lights | Every light that has an area, named without the room ("Living room Sofa lamp" becomes "Sofa lamp"). Hidden lights and light groups are skipped. |
| Listening and TV | Media players that have an area. One that reports itself as a TV gets the TV card. |
| Weather | Your forecast (`weather.forecast_home`, or the first weather entity). |
| Coffee | The La Marzocco integration's main switch. |
| Car | Tesla Fleet, Teslemetry or Tessie (any `sensor.…_battery_range`). |
| Robot vacuum | Your vacuum. |
| 3D printer | Bambu Lab (`sensor.…_print_status`). |
| Dishwasher | Home Connect, when the appliance is a dishwasher. |
| Network | Ping and Speedtest.net, plus TechnitiumDNS and Tailscale devices when you have them. |
| Electricity | The grid consumption (and its cost) you chose in **Settings → Energy**. |

Each appliance also appears on the room page of the area its device is in. So the easiest way to tidy things up is in Home Assistant itself: give devices an area, hide entities you don't want, and rename things there.

### Irish smart meters (ESB Networks)

1. In HACS, add `https://github.com/antoine-voiry/home-assistant-esb-smart-meter-integration` as a custom repository of type **Integration**, download **ESB Smart Meter** and restart Home Assistant.
2. **Settings → Devices & services → Add integration → ESB Smart Meter**, with your ESB Networks email, password and MPRN. ESB allows only a couple of logins a day, so if it reports too many attempts or a CAPTCHA, try again tomorrow.
3. **Settings → Energy → Electricity grid → Add consumption** and pick **ESB Smart Meter (your MPRN) Usage**.

Flatwhite then finds it on its own. ESB data arrives a day or two late, so the card shows the latest day the meter has reported; until the first import it says "No readings yet".

## Customise without YAML

If you're a Home Assistant admin, the pencil in the left rail opens **Customise**. The page stops reacting to device taps, and you can:

- **Rooms:** drag the room pills to reorder them, hide a room with its eye, or tap a room to rename it or change its icon.
- **Overview cards:** drag a card to move it (or use its Move earlier / Move later buttons), or hide it from the overview with its eye. A hidden card still shows on its room page.
- **Appliances:** pick which room page shows the coffee machine, TV, dishwasher, car, vacuum, printer, network or energy card, or choose **Overview only**.
- **Lights and speakers:** leave one out with the eye on its tile or in the speaker picker.

Hidden things stay on the page while you customise, faded, so you can bring them back. Press **Done** to save or **Cancel** to drop your changes.

Done saves to the dashboard itself, so it looks the same on every device and everyone sees it. Your changes go under the card's `customise:` and `placement:` keys, which you can see and edit in the card's YAML. Nothing else in the card changes. If the dashboard is kept in a YAML file, or has more than one Flatwhite card, Flatwhite can't save it for you. In that case Done shows the YAML to paste into the card, with a Copy button.

## Configuration

Everything below is optional. Anything you set replaces what Flatwhite would have found for that option, so you can override just the lights and let it find the rest.

```yaml
type: custom:flatwhite-home-card
exclude:                        # entities or areas to leave out of what it finds
  - light.christmas_tree
  - garage
# discover: false               # turn finding things off and use only what's written here
name: Alex                      # greeting; defaults to your HA user's first name
weather: weather.forecast_home
coffee:
  entity: switch.my_linea_micra   # the machine's main switch
rooms:                          # ids are your area ids, so lights it finds land in the right room
  - { id: living_room, name: Living room, icon: mdi:sofa-outline }
  - { id: kitchen, name: Kitchen, icon: mdi:countertop-outline }
lights:
  - { entity: light.sofa_lamp, name: Sofa lamp, room: living_room, icon: mdi:floor-lamp-outline }
  - { entity: light.wardrobe, name: Wardrobe, room: hallway, door: binary_sensor.wardrobe_door }   # optional door sensor on the tile
media:
  - { entity: media_player.sonos_one, name: Sonos One, room: living_room }
  - { entity: media_player.tv, name: TV, room: living_room }
tesla: { prefix: my_model_3, name: Model 3 }     # entity prefix, e.g. sensor.my_model_3_battery_level
vacuum: vacuum.my_robot
printer: { prefix: p1s_01p00a000000000 }   # Bambu Lab entity prefix, e.g. sensor.p1s_…_print_status
network:
  ping: binary_sensor.1_1_1_1   # Ping integration (enable its round-trip and packet-loss sensors)
  speedtest: speedtest          # Speedtest.net prefix: sensor.speedtest_download etc.
  dns: home_dns                 # TechnitiumDNS server name: switch.home_dns_enable_ad_blocking etc.
  devices:                      # Tailscale integration entity prefixes
    - { prefix: my_server, name: Server, icon: mdi:server, role: Exit node · DNS }
    - { prefix: my_iphone, name: iPhone, icon: mdi:cellphone }
dishwasher: sensor.dishwasher_operation_state
energy:
  statistic: esb_smart_meter:usage_10000000000   # grid consumption, as in Settings → Energy
  cost: esb_smart_meter:cost_10000000000         # optional
  power: sensor.home_power                       # optional live W or kW sensor
  night: [23, 8]                                 # rate hours; defaults are Ireland's standard smart tariff
  peak: [17, 19]
  # bands: false                                 # one colour for every hour
placement:                     # which room page shows each appliance (all appear on the overview)
  tv: living_room
  coffee: kitchen
  dishwasher: kitchen
  vacuum: studio
  tesla: garage
  printer: studio
  network: hallway
  energy: hallway              # optional; electricity shows on the overview either way
  # printer: none              # none = overview only, no room page
customise:                     # what Customise writes; you can also write it by hand
  rooms:
    order: [living_room, kitchen]   # area ids; rooms not listed follow
    hidden: [storage]               # hidden from the room bar and the Rooms card
    names: { hallway: Hall }
    icons: { hallway: mdi:door }
  overview:
    order: [energy, weather, rooms, lights]   # card keys; cards not listed follow in their usual order
    hidden: [tesla]                           # hidden from the overview, still on its room page
  hidden_entities: [light.christmas_tree, media_player.kitchen_speaker]   # lights and speakers left out
daily: https://example.com     # optional: a site serving latest.webp + history.json for the TV screen
tv_screen: { left: 0.8, top: 1.7, width: 98.3, height: 90.2 }   # % of tv.webp
photos: /local/flatwhite-home/photos
```

## Light groups and scenes (this fork)

```yaml
lights_overview: rooms          # one tile per room on the overview (default: tiles, one per light)
light_groups:                   # your own groups, shown on the overview either way
  - name: Dining table
    icon: mdi:table-chair
    entities: [light.dining_1, light.dining_2]
    scenes: [scene.dinner]      # optional; or { entity: scene.x, name: Bright }
```

A room or group tile switches all its lights, dims the dimmable ones together, and shows its scenes as buttons. Scenes that have an area are found on their own and also appear at the top of that room's page; `scenes:` in the YAML replaces what was found.

## Compact tiles and living weather (this fork)

On the overview the TV, Listening, dishwasher, washer and espresso tiles are half height; the arrow unfolds the rest. The weather card's background follows the weather. Appliances without a photo show a drawing.

```yaml
tile_size: normal        # back to full-height tiles (default: compact)
weather_effects: false   # no moving sky (default: on)
```

## One page, fuel prices and people (this fork)

On a tablet or computer the overview fills the screen without scrolling: weather and lights on the left, the half-height tiles on the right, scaled down if they still don't fit. With a light tile per room, the rooms list steps aside. Phones scroll as before.

**Heating** shows every thermostat that has an area: the temperature now, and − / + for the target. An area without one shows the temperature sensor chosen for it in Home Assistant.

**Shutters** brings roller shutters, blinds and awnings (`cover.*`). On the overview a small tile says how many are open and has up / down for all of them and for each floor (Home Assistant's floors). A room's page shows each of its shutters with up, stop and down, and a slider where the shutter knows its position. Car covers and garage doors stay out; hide a shutter like any card entity, with `exclude:` or Customise. Radio shutters without feedback (e.g. through [everHome](https://github.com/m-kuenzli/everhome-ha)) show the last command.

**Overview tidy-up** (fork): the weather is one low row (now, next hours, three days; `weather_size: normal` brings back the tall card), the right-hand column is narrower (`narrow_tiles: false` for the old width), the room light tiles leave their scenes to the room's page and stay small (`tile_scenes: true` puts them back), and hints at the top that only repeat a card on the page are left out (`hint_duplicates: true` keeps them). `favorite_scenes:` puts chosen scenes above the lights, one tap each. `covers: {name: Rollos, floors: [wohnung]}` names the shutter tile and shows only those floors there; the others stay on their rooms' pages.

**Coming up** (fork): with a waste calendar, a strip under the lights shows the next collections (three weeks ahead), "Tomorrow" and "Today" picked out. Hide it in Customise.

**Bin days** (fork): with `waste: {calendar: …}` a hint at the top says "Tomorrow: Gelbe Tonne" from 15 o'clock the day before, and "Today: …" until 10 o'clock (`evening` and `morning` change the hours). Any Home Assistant calendar works: a Local Calendar with the council's .ics imported, or the Waste Collection Schedule integration.

Three pages can join the room bar:

- **Fuel**: Home Assistant's Tankerkönig integration, as a map and prices, cheapest first. Appears on its own once there are stations.
- **Packstation**: free S, M, L and XL compartments at DHL Packstations, from the [DHL Packstation Availability](https://github.com/TylonHH/dhl-packstation-availability) integration (add it once per station). Appears on its own once there are stations. DHL's numbers come from an undocumented source and not every station reports them.
- **Vacuum**: every robot vacuum in a large card, with its map and the rooms to tap for a targeted clean where its integration provides them (Dreame; Roborock through the official integration). Appears on its own once there is a vacuum.
- **Shutters**: every roller shutter and awning, one card per floor (Home Assistant's floors) with up / down for the whole floor, and the ones without a room at the end. Appears on its own once there are shutters; `covers: {name: Rollos}` renames it. The overview tile is now only shown with `covers: {overview: true}`.
- **People**: everyone in Home Assistant with a location. Only on request.

The rooms sit behind one **Rooms** button at the end of the bar, which opens a list to jump into any of them; it shows how many lights are on. `rooms_menu: false` puts every room back into the bar.

```yaml
one_page: false                       # back to the scrolling overview (default: on)
pages: [fuel, packstation, vacuum, people]    # which pages to show, or false for none (default: fuel, packstation and vacuum, when found)
rooms_menu: false                              # every room in the bar instead of the Rooms list (default: the list)
covers: {name: Rollos, overview: true, floors: [wohnung]}  # the Shutters page's name; overview: the small tile too, with only these floors
favorite_scenes: [scene.living_room_movie]     # one-tap scenes above the overview's lights
weather_size: normal                           # the tall weather card instead of one low row
narrow_tiles: false                            # the right-hand column at its old width
tile_scenes: true                              # scenes back on the overview's room light tiles
hint_duplicates: true                          # also the hints that repeat a card on the page
waste: {calendar: calendar.bins}               # bin day hints from a calendar (evening: 15, morning: 10)
```

## What's on the TV (this fork)

While the TV is on, its screen shows the running app or input. TVs that report it themselves just work. Home Assistant's Samsung TV integration doesn't, so add the SmartThings integration too; with one TV in it, it's found on its own. Or name any sensor whose state is the app:

```yaml
tv_source: sensor.living_room_tv_app
```

## Washer and espresso machine (this fork)

Both are found on their own; set them in YAML only to change something.

```yaml
washer: sensor.washing_machine_status   # any entity of a ConnectLife washer
espresso:
  entity: switch.coffee_machine_plug    # the smart plug's switch
  name: Rocket Mozzafiato R
  warmup: 25                            # minutes until it's warm (default 25)
  heating_watts: 300                    # above this the heater counts as on (default 300)
```

The washer card shows time left, program, temperature, spin and mode, the options the program offers, and Start / Pause / Resume / Stop (Stop asks for a second tap). The espresso card switches the plug and works out the rest from it: how long it has been on, when it should be warm, and whether it is heating right now.

Appliances are found by their translation keys, not their entity ids, so a Home Connect dishwasher in a non-English Home Assistant (`sensor.kuche_geschirrspuler_betriebszustand`) is found too.

## Development

```bash
bun install
bun run check   # type-check
bun run build   # dist/flatwhite-home.js
```

Everything is plain web components with shadow DOM. There's no framework, and the only runtime dependency is Home Assistant itself. The shared glass material lives in `src/glass.css`, and the moving light in `src/light.ts`.

## Support

Flatwhite is free and made in my spare time. If it made your home a little nicer, you can [buy me a flat white](https://buymeacoffee.com/flatwhiteflow). Bug reports and ideas are just as welcome in [Issues](../../issues).

## License

MIT. Product names and trademarks belong to their owners. This project isn't affiliated with Apple, La Marzocco, Tesla, Dreame/Mova, Bosch, LG, Sonos or Home Assistant.

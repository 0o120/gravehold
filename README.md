# Gravehold · The Three Bells

**1.5.0 · Conquest** is a 2.5D strategy game. Explore the cemetery, choose a home and lead a field army against four strongholds. **Survival** keeps the original twelve-wave defense. Both modes run locally in a browser.

**[Play Gravehold in your browser](https://0o120.github.io/gravehold/)** · [Download the offline ZIP](https://0o120.github.io/gravehold/downloads/Gravehold-Portable.zip) · [Conquest](#conquest) · [Survival](#survival) · [Controls](#controls)

[![Knell leads a company into the Iron Colossus’s ward](docs/gameplay/desktop-conquest-colossus.png)](https://0o120.github.io/gravehold/)

## Play

**New in 1.5.** Conquest uses one hand for all nine troop types. Bone Barracks and automatic guards have retired from new games. Reroll for a troop, spend an offer on a matching upgrade or train it at a Lantern Post while Knell builds elsewhere. Open the War Table to see the [new economy](docs/balance.md). Continuing an older game keeps its original rules. A fresh game or Retry uses the update.

[Launch the game](https://0o120.github.io/gravehold/) on desktop or mobile. For offline play, extract the [portable ZIP](https://0o120.github.io/gravehold/downloads/Gravehold-Portable.zip) and open `Gravehold.html`. Keep the audio folder beside it. Each browser, path and server origin can have its own saves. Use the local server if your browser restricts storage for local files.

For development, use the following commands with Node 24 and npm. Skip the clean install on a working installation.

```powershell
git clone https://github.com/0o120/gravehold.git
Set-Location gravehold
npm.cmd ci
npm.cmd run dev
```

Use the local address Vite prints, normally http://localhost:5173/. To serve the production version, run `npm.cmd run build`, then `npm.cmd run preview` and open http://localhost:4173/.

**Phone on a trusted network.** Connect both devices to the same private LAN. Run `npm.cmd run build`, then `npm.cmd run lan`. On the phone, open the Network address printed by Vite. If Windows asks about network access, allow private networks only. Stop the server with Ctrl+C. The phone keeps its own progress.

## Publishing

[GitHub Pages](https://0o120.github.io/gravehold/) serves the production game. The [publishing workflow](.github/workflows/pages.yml) tests each push to `main`, builds for the site's base path and uploads the game and portable ZIP. To publish the same revision again, use **Actions → Publish Gravehold → Run workflow**.

For a local offline build, run `npm.cmd run standalone`. Open `release/Gravehold.html` and keep its companion audio folder for media-element playback. The bundled libraries and fonts have [third-party notices](public/third-party-licenses.txt).

## Conquest

Choose **Conquest → Solo → Explore the map**. Try `GC1-S-ivy` first. Solo players have unlimited time to [survey the map](docs/gameplay/desktop-conquest-survey.png). Choose a recommended site or tap any reachable open lot to check its footprint. **Walk** moves Knell around the map. **Place Heart** returns to site selection. **Settle** sends Knell to the site, and the first wave approaches 50 seconds after the last Heart is founded.

**Take [all four strongholds](docs/gameplay/desktop-conquest-objectives.png) while at least one Heart survives.** Waves continue past twelve. Every commander you defeat removes a source of future attackers and grants a benefit to the entire side.

| Stronghold | Threat | Reward |
| --- | --- | --- |
| Sun Fortress | Shield Captain and Sun Bulwarks block your line of fire. Bring magic. | Weapon towers deal 15% more damage. |
| Cathedral | Dodge the High Inquisitor’s cross diagonally. Focus the Acolytes before they heal their allies. | Living keepers and troops recover 5 HP/s. |
| Foundry | Watch the Iron Colossus’s ring. Intercept Sappers before they reach structures. | Construction and repairs finish 25% sooner. |
| Royal Keep | Move through gaps in the Dawn Marshal’s attack. Slow the Hounds. | Keepers and troops move 20% faster. |

### Your first expedition

1. **Defend home.** A ridge adds 2 tiles of range to weapon towers. On `GC1-S-ivy`, try the Ridge and a Frost Spire east of the Heart. Build two more towers on the approach. Leave defenders on Guard and start exploring once the road is covered.
2. **Cross the map.** Open **Forts → Assault → Plan next post** for a suggested site. Adjust it or cancel freely. **Build** or **E** opens Bases for manual placement. The Heart supplies 23 tiles. A Lantern Post costs 55 Bone, links up to 31 tiles from an allied Heart or connected post, supplies 18 tiles and starts earning 1 Bone/s at two stars. Separate posts by at least 10 tiles. **Scout + build** sends Knell into the mist and checks the foundation again on arrival. A severed link suspends training, travel and post income until reconnected.
3. **Use the land.** Follow diamonds or open **Forts → Scout**. A village adds a Guard and Cantor, a grove adds two Rangers, a cache gives 85 Bone and ruins give each keeper a relic choice. A Bone field adds 2 Bone/s to a post or 1 Bone/s to a Vault. Use [bridges](docs/gameplay/desktop-conquest-bridge.png) to channel invaders.
4. **Train at the front.** Select a Lantern Post, then [**Train**](docs/gameplay/phone-conquest-recruits.png). You can also choose a post from Bases. The post uses one of your current troop cards and the same Bone price as field placement. Knell stays free. A rally flag sends recruits ahead. Clear it to have them defend the post. A cut supply line pauses training. Select the reserved card to cancel and recover the full price.
5. **Choose a target.** Open **Forts → Assault**. Attack a patrol camp for 55 Bone per keeper and half the faction reinforcements, or head straight to the stronghold. Send selected, nearby or all troops. Knell can join them. Keep at least one soldier or keeper inside the 12-tile ward to damage the commander. An active patrol camp cuts damage to its commander by 35% on Normal and 50% on Eclipse. Destroy the camp, mark the commander with a Pale Hexer, or use a Grave Engine to bypass that armor. Grave Engines also deal double damage to commanders. Soul Menders heal the escort. Each commander pays every keeper 125 Bone.
6. **Reinforce.** Open **Bases** to find a base or warp Knell to a linked post or Heart. Travel shares a 22-second cooldown on these routes and requires an empty construction queue. Tap the Heart percentage to look home.

The Standard `GC1-S-ivy` opening reaches the northwest Sun Fortress with three posts. On Grand `GC1-G-lily`, the northwest corner holds the Royal Keep. Approach across five post links from the Ridge and use the movement reward to reach the other corners. Different seeds change river orientation, bridge locations, strongholds, roads and clearings.

### Unattended units

New troops and idle Knell guard their position. They intercept nearby threats, remember attackers for a short time and return after a bounded chase. Support units look for allies who need help. Invaders can break formation to engage nearby defenders and then resume marching. Patrols defend a local route. Commanders remain near their stronghold.

[**Squad → Tactics**](docs/gameplay/phone-conquest-squads.png) or **G** opens selection by role, three saved squads and four formations. **Cluster** groups troops around a point. **Ranks** places five soldiers per row, **Line** uses up to nine and **Wedge** puts a leader ahead of two wings. Obstacles can change the formation.

**Guard** defends the current spot. **Hold** fights in place. **Move** ignores distractions. **Attack move** fights along the route and guards the destination. **Rally** fights on the way and then holds. **Patrol** walks a two-way route. **Focus** targets a specific visible enemy. Direct orders override automatic pursuit.

### Local teamwork

Choose two to four keepers in Conquest and pass the controls on one device. Everyone begins in the same clearing. Use P1–P4 to change keepers, settle near each other or split up. After 75 seconds, remaining Hearts take a valid site. During the match, open **Team** to switch.

Sight, supply networks, bell songs and victories are shared. Each keeper controls their own army, hand, Bone, construction queue, rites and bonds. If one Heart falls, its keeper stays in the fight. Any keeper can choose **Bases → Rebuild** for 110 Bone. Losing the last Heart ends the match. There is no online matchmaking or server.

## Survival

Select **Survival**. Try **Normal**, the guided opening and **GH1-S-ivy**. Choose Haven or Hollow, then claim one. [Defend your Heart for twelve waves](docs/gameplay/desktop-combat.png). The lesson holds the first wave and pauses passive income. Tap open ground to move Knell. Place a Rib Ballista beside the dashed approach. Practice ringing a bell. Keep a route open for invaders. Knell travels to queued jobs and reforms nine seconds after falling.

A blank seed rolls a fresh map. Use `GH1-S-seed` for Standard (192 × 192) or `GH1-G-seed` for Grand (256 × 256). Codes starting with `GH1` open Survival and `GC1` codes open Conquest. Choose the matching mode or enter just the seed. Tap the code in scouting or Pause to copy it. If the browser blocks the clipboard, the full code opens as selected text.

## Shared systems

### The hand and the War Table

- Tap Bone or press **I** to open the [War Table](docs/gameplay/desktop-war-table.png). Play pauses while you compare up to three waves. Select an enemy to see the threats, directions and counters in your hand. A card's Place or Raise button opens a preview. Confirm on the field to pay.
- Fence and Ballista stay in slots 1 and 2. Your first three Ballistas cost 64 Bone each. Each extra one costs 12 more up to 112. Living and queued Ballistas count per keeper. Fewer towers in play means a lower price on the next order.
- The opening hand includes a tower, troop, support card and wildcard. Survival has 18 rotating cards. Conquest also includes the Grave Engine and Soul Mender. A card is reserved while building or training. Its replacement appears on completion. Tap **Queued** or **At post** to review the order. Canceling leaves the old card in your hand.
- In Conquest, a spent card can refill with any type. **Roll** guarantees a troop when a slot is open. Survival retains its mix on each refill. Pins and orders stay put during a roll. The first roll each wave is free. Extra rolls cost 12, 24, 36, 48 and then 60 Bone.
- The crypt pays 2 Bone/s, rising to 3 at two stars and 5 with Royal Mint. The [income panel](docs/gameplay/phone-income.png) shows production, your limit and your reserve. Income starts capped at 7/s in Conquest and 6/s in Survival. Each captured stronghold or Survival milestone at waves 4 and 8 raises the cap by 1/s.
- Passive income pauses at 500 Bone, including refundable orders. Kills, wave rewards and discoveries still pay. Regular kills grant 2, elites 36 and clearing a wave 30 Bone. Tithe Vault base yield doubles within eight tiles of a clearing diamond.
- With a mouse, click to build one fence segment or drag and release to build the line. On touch, tap both ends or drag, then confirm. Use **Line** for either [corner](docs/gameplay/phone-corner.png). The preview shows price, length, conflicts and route. The shared corner costs one segment. **Repeat** keeps a permanent card selected. **Orders** pauses the match to find or refund unfinished work in the 24-job queue. Finished segments stay in place.
- Tap an ally for upgrades and commands. Tap the portrait in its panel for the full breakdown. [Pause → Report](docs/gameplay/phone-report.png) compares actual damage, kills, damage taken, healing, shielding and income. The breakdown includes lost defenders and remains available from the results and Chronicle.

### Five-star upgrades

| Level | Decision |
| --- | --- |
| ★ | Build a defender. Another copy creates a separate firing position. |
| ★★ | Improve health and the main ability. Green numbers preview changes. |
| ★★★ | Choose one of two masteries. A Dirge Organ can reload faster during songs or hit diverted enemies three times as hard. |
| ★★★★ | Pick a temper. Many weapons can trade extra power for reach and health. Knell and economic buildings have specialist choices. |
| ★★★★★ | After wave 4, bind a bell with at least two learned rites. Its bearer gives nearby allies a bonus within 7 tiles, doubled in reach during its song. |

Four-star tempers cost 225% of the base price. Five-star bonds cost 300% with a minimum of 120 Bone. The Heart's 480 Bone bond fits within the passive reserve.

An **↑** identifies a [matching card](docs/gameplay/phone-trade.png). Keep the card for another placement or trade it for 35% off one matching promotion. Savings round down to whole Bone. The **Upgrade…** button on the card preview finds the nearest match. Alternatively select a specific defender and toggle **Use card**. Only a successful discounted purchase spends the card and its pin.

Mastery and temper choices are permanent. Unbinding frees the bell and returns its owner to four stars without a refund. Salvage recovers 55% of the purchase price and retained upgrade spending, rounded down. Weapon upgrades are instant between waves and interrupt combat for two seconds during a wave. Unavailable purchases list the shortfall. You can compare branches before you can afford them.

### Bell Rites and relics

Open [Bell Rites](docs/gameplay/desktop-rites.png) with **B** or the book button. You start with two slots. Gain one after waves 2, 4, 6 and 8 for six total. The three ranks in each branch cost 75, 145 and 235 Bone. A 2 / 2 / 2 split opens [three possible bonds](docs/gameplay/phone-bonds.png). A 3 / 3 / 0 split grants two final rites and two possible bonds. Each keeper can bind one ally per bell.

| Bell | Rites in order | Song | Bearer aura |
| --- | --- | --- | --- |
| Moon | Building reach, damage to diverted enemies, faster tower reloads | Faster attacks | 15% shorter attack intervals |
| Thorn | Troop and fence health, troop power, first fallen troop returns each wave | Heal allies | 20% less incoming damage |
| Ember | Outpost income, kill bonus, longer songs and stronger Last Chime | More damage | 20% more damage, healing and shields |

Tap a bell for eligible targets, the lead route and extra travel. Each enemy can be diverted once. Elites resist. Bells recharge in 47.5 seconds with a seven-second shared lockout. Songs last twelve seconds or twenty with Ember's final rite. After waves 4 and 8 choose a relic via the prompt, crypt or guide. Night Scribe grants a second pin and free roll. Bell bounty adds 1 Bone per diverted kill. Toll Collectors share a payment of 2 Bone per diverted enemy when you ring, up to 24 per Vault.

### Read the enemy

Sun Bulwarks stop piercing bolts. Mark them with a Pale Hexer or switch weapons. For groups, try a Cinder Pyre, Dirge Organ or Veil Reaper. The Soul Lens builds power against a single target. Raven Roosts finish wounded enemies. Move a Dusk Rider five tiles to charge its next strike. Build a Waystone to warp Knell between jobs, then select the Heart Crypt to warp home. All routes share a cooldown.

Choose Eclipse from the title difficulty button for a harder run. Enemy health rises from 20% extra to 64% extra. [Dawn Heralds](docs/gameplay/desktop-eclipse.png) arrive from wave 3. Their banners cut damage to nearby ordinary troops by 40%. Use **Banner** targeting, mark the Herald or divert it with a bell. Marked and diverted soldiers lose their own protection. The same map code works in either mode. Retry and Continue keep the chosen difficulty.

### Survival openings

Use site A and skip the lesson to start income. The first two openings below held wave one with full crypt health in simulation. Place a Vault five tiles east of the diamond, then a Ballista 3½ east and 3½ north. Draw a Mortar when needed and place it 4½ west and 1½ south. Learn Moon's first rite before contact.

| Map code | Forward courtyard |
| --- | --- |
| `GH1-S-ivy` | About 10 tiles west and 23 north of Haven at (79.5, 50.5). The Vault is in hand. |
| `GH1-G-violet` | About 2 tiles west and 25 south of Haven at (148.5, 176.5). Roll twice for the Vault and Mortar. |
| `GH1-G-lily` | The expansion in the combat captures is centered near (176.5, 113.5), with a Waystone, Vault, Ballista and Lantern. |

## Controls

Choose a blueprint, hover over the map and **left-click** a valid location. Knell starts or queues the order immediately. **Shift-click** keeps a preview open for checking cost and range. **Enter** accepts the preview. **Right-click** or **Esc** cancels placement. Clicking the overview zooms in safely. A finger or pen still uses the separate confirmation step, even on a laptop with a mouse.

![A damaged Tithe Vault with keyboard shortcuts for Upgrade, Repair and Salvage](docs/gameplay/desktop-shortcuts.png)

| Action | Desktop | Phone or tablet |
| --- | --- | --- |
| Select and order | Click an ally to inspect. Right-click to move or attack. Shift-click an enemy to inspect. Drag a box for troops. | Tap a unit, ground or enemy. Tap again to cycle allies or inspect a focused enemy. Use Squad for group orders. |
| Travel | WASD or middle drag. Click or drag minimap. | Drag ground. Open the minimap with the grid button. Drag with two fingers while targeting. |
| Zoom | Wheel over a point or +/− | Pinch or +/− |
| Whole map and return | M or Map. Return restores the previous view even after Continue. | Map. Tap open ground or a fortress label to zoom in. |
| Knell | Space or portrait | Portrait or off-screen portrait |
| Construct | 1–6, then click a spot | Card, tap or drag a ghost, then Build or Raise |
| Strongholds and scouting | Q | Forts icon and Scout |
| Forward bases | E | Build → Bases |
| Select troops and give orders | T selects troops, G opens Tactics | Squad → Tactics or Forts → Squads |
| Save or recall a squad | Shift + 7 / 8 / 9 to save, 7 / 8 / 9 to select | Squads → Save or Select |
| War Table | I | Tap Bone or Plan |
| Reroll | F | Roll or the circular arrow |
| Bell Rites | B | Rites |
| Promote | U to upgrade or open the next choice | Inspect and tap its purchase or path |
| Repair | R on a damaged building. Press again to cancel. | Repair or Cancel repair |
| Salvage | Del opens a confirmation. Enter salvages and Esc keeps the ally. | Salvage, then Salvage or Keep |
| Fence shape | C | Line or Turn |
| Keep building | R or Repeat | Repeat |
| Orders | J or Orders | Orders while work is queued |
| Fence line | Drag and release, or Shift-click a start and click the end | Drag or tap both ends, then confirm |
| Ability | X, click to aim, then Enter or Strike | Key icon, tap to aim, Strike |
| Pause or cancel | P or Escape | Pause or Cancel |
| Sound | V to mute, Pause → Sound for levels | Speaker or Pause → Sound |
| Revisit or watch | Chronicle on title screen | Chronicle on title screen |

The wave panel toggles route information. Start a wave early or use 1×/2×. Solo play slows during bell and Chime targeting. Saves include the command log, RNG, orders and in-flight effects. Checkpoints are written at boundaries, every 15 game seconds and on interruption. Continue opens paused. The title has independent checkpoints for Conquest and Survival. Entering a new Conquest survey replaces your previous Conquest save. Claiming a Survival site replaces your previous Survival save.

Sound starts on interaction. The mixer has separate controls for the master, music, effects and ambience. The Chronicle stores eight recent results and a read-only replay of the last 40–45 seconds of the latest completion, or a shorter segment after loading. Replay supports scrubbing, camera movement and speed changes.

## Reproduce the checks

Run `npm.cmd run build` and `npm.cmd run fixtures` first. Generated captures, test reports and release builds stay local. See [development notes](PROGRESS.md) for the 1.5.0 checks. Browser tests use Chrome or Playwright Chromium and WebKit. Install Playwright browsers if needed with `npx.cmd playwright install chromium webkit`. Clip conversion uses FFmpeg.

| npm script | Coverage |
| --- | --- |
| `typecheck`, `build`, `test` | TypeScript, Vite, camera, deterministic simulation, construction, economy, commands, stress and outcomes |
| `maps` | 1,000 Survival seeds and one-gate congestion |
| `maps:conquest` | 1,000 Conquest seeds, 4,000 claims, bridges and routes |
| `test:settlements` | 400 distant starting sites, forward post suggestions and two custom-start victories |
| `conquest:captures`, `conquest:clip` | Desktop and touch screenshots and a live Foundry attack with game audio, after `test:conquest` |
| `test:pages` | Verify both modes and relative asset paths in a local GitHub Pages build |
| `test:tactics` | Guard return, Hold, chase limits, healing, patrols, ward entry, territory, ownership and recovery |
| `test:patrol` | Route equivalence, blocked paths, mid-patrol restoration and 40 soldiers returning across a Grand map |
| `test:overview` | Verify controls leave the map, gates, bells and starting sites accessible across 360 cases |
| `test:navigation` | After `fixtures` and `test:conquest`, check map return, safe mode switching, focus, touch combinations and damaged checkpoints |
| `test:conquest`, `test:conquest-sweep` | Four or 24 full campaigns, exact replays, recovery from a saved checkpoint and two unattended losses |
| `test:conquest-ui`, `test:conquest-live` | Start-to-finish interactions in Chromium and WebKit, or a full Conquest run at 1× with audio in Chrome |
| `art:conquest` | Original stronghold, landmark and troop artwork and bounds |
| `balance` | Compare Conquest and Survival on fixed seeds with [repeatable policies](docs/balance.md) |
| `test:economy`, `test:economy-ui` | Card reservations, refunds, limits, pricing, team ownership and desktop and touch controls |
| `test:strategy`, `test:eclipse` | Compare Normal and Eclipse on the same layouts |
| `test:rites`, `test:challenge` | War Table, discounts, saved pins, fifth-star selection, reports and an Eclipse replay |
| `test:travel`, `test:bounds` | Profile rapid travel and verify moving artwork bounds |
| `soak` | Headless wins and defeats with per-wave measurements |
| `art` | Atlas bounds and illustrated roster |
| `fixtures` | Generate replay-checked wave 8 and end-state saves |
| `playtest`, `field`, `webkit` | Browser checks, live bell and camera, Windows WebKit touch smoke test |
| `captures`, `clip` | Recreate the screenshots and zoom clip from a played checkpoint |
| `test:compat` | Version 1.0 save migration, rendering fallback, held controls and refund commands |
| `test:layout`, `test:all-layouts` | 27 layout and safe-area cases. After `fixtures` and `test:conquest`, run the full set across both modes in Chrome and WebKit, including active construction queues. |
| `test:desktop` | Mouse placement, interrupted gestures, touch switching, desktop key labels, repair and salvage on Chrome and WebKit |
| `test:upgrades` | Chrome and WebKit controls, cost, wall, repeat, relic, save and squad checks |
| `test:walls` | Remote construction and refunds |
| `test:campaign`, `test:live` | Recreate a complete solo command log, then run in Chrome at 1× for about 15 minutes |
| `test:cache`, `test:startup` | Full-campaign sprite retention and cold startup |
| `animation` | Record fixed-timestep browser samples with FFmpeg, three frames per simulation tick |
| `test:contrast` | Chrome and WebKit prices, shortfalls, contrast and button geometry |
| `test:sound` | Chrome mixer output and WebKit media playback |
| `test:review` | Replay seeking and record integrity in Chrome and Windows WebKit |
| `standalone`, `test:offline` | Build the portable HTML and verify the offline launch, music, placement and save reload |
| `strategy:clip`, `sound:clip` | Capture the upgrade walkthrough and normal-speed gameplay with the game’s own mixed audio |
| `stress` | Ten production stress cases and raw measurements |

For an interactive stress session, append `?stress=2500&crowd` to the game URL. Use 250, 1000 or 2500. Omit `&crowd` for distributed spawning, add `&detail` to force individual units or `&low` for low power. This opt-in fixture replenishes losses, keeps defenders alive and disables campaign saves. Debug shows blocked terrain in red, no-build buffers in amber, tower land in green, route lines and bell influence.

## Music and effects

The original instrumental score, sound effects and night ambience were made with Sound for this game. *Haven at Dusk* accompanies scouting and preparation. *The Dawn Host* and *Procession of Ash* alternate across the invasion. *The Golden Standard* accompanies waves 4, 8 and 12 and stronghold assaults. *The Heart Endures* and *The Last Toll* play on victory and defeat.

The game loads only local runtime audio. A Web Audio mixer crossfades scores, limits simultaneous effects, pans combat relative to the camera and lowers music for important warnings. The normal limit is 18 effects, 13 on touch devices and 9 on low power. The fallback for browsers without Web Audio uses a smaller seven-voice pool and independent MP3 files. The `sound:clip` script records the game bus directly, with short fades at the ends.

The release files in `public/audio` and `src/sound-bank.json` are sufficient to build and play. `scripts/master_audio.py` is the optional authoring process for the local original takes, including loop editing, gain normalization and export. The original recordings and private working files are excluded from the dev server and release. FFmpeg, NumPy and SciPy are needed only if remastering from the original takes.

## Engineering

- `src/map.ts` owns the generator, footprints, reachability, legal placement and shared reverse fields. Grand troops march at 1.25× the Standard enemy speed to compensate for distance. The base map, footprints and gameplay never depend on the viewport.
- `src/frontier.ts` generates the separate `GC1` maps. `src/conquest.ts` manages supply, sight, invasion planning, formations and player state. `src/intent.ts` implements local pursuit routes and order status. See [the simulation and ownership notes](docs/conquest.md).
- `src/sim.ts` runs at 20 Hz without browser dependencies. `Match.command` wraps the local authoritative `apply` boundary with tick, player ID, sequence, action and payload. Stable IDs, owner/team fields and seeded RNG support `save/load` and `history/replay`. A future server could own this runner and broadcast state and events. A separate seeded stream feeds card draws. `src/ledger.ts` attributes damage and support by stable ID, including shots from lost units. The runtime has no networking or account dependency.
- Add a tower by extending `Kind` and `DEFS` in `src/units.ts`, then `TOWERS` in the same file. Define its two masteries in `src/progression.ts` and check the temper in `src/rites.ts`. Update the counters in `src/planning.ts` and apply effects in the runner. Reuse the bolt, arc or lob attack, define dimensions and a drawing in `src/art.ts`, then add placement and combat tests. Run `node tests/bounds.mjs --write` after changing moving artwork. `WAVES` defines enemy mixes. `src/renderer.ts` consumes simulation events. `src/camera.ts`, `input.ts` and `main.ts` own local presentation, gestures and checkpoints.
- PixiJS 8.24.0 uses WebGL, pooled sprites, directional frame sheets, depth rows and two terrain caches capped at 32 full and 96 district chunks (56 MiB RGBA payload together). A screen canvas draws warnings and effects. See the [PixiJS release](https://github.com/pixijs/pixijs/releases/tag/v8.24.0), [performance guide](https://pixijs.com/8.x/guides/production/performance-tips/) and [reverse flow fields](https://www.redblobgames.com/pathfinding/tower-defense/).
- `src/animation.ts` samples 24 movement, idle and attack poses for each character. `src/atlas.worker.ts` prepares sprite sheets on demand. `src/terrain.worker.ts` receives static terrain layers and paints tiles while the camera moves. Both use OffscreenCanvas where available. There is a synchronous fallback. Sprite sheet budgets are 90 MiB for desktop, 54 MiB for compact views and 34 MiB on low. Visible clips can temporarily exceed these targets.
- Original in-game art is drawn in code and packed into transparent textures locally. The [title painting](public/title.png) used built-in imagegen with this [prompt](reports/title-prompt.md). The [screenshots](docs/gameplay/) are real browser output. Tests use desktop browsers and emulated touch viewports. Physical iOS/Android performance, safe areas and browser bars still need device checks.

# Gravehold 1.5.0 · Conquest

## Playable build

Both [Conquest and Survival](README.md#play) run on desktop and mobile browsers. Conquest adds free settlement, protected survey time, team sight, supply chains, field recruitment, patrol camps and four commanders. Keepers can share one device. There is no online service. [Simulation notes](docs/conquest.md) describe authority, replay and ownership.

Try `GC1-S-ivy` or `GC1-G-lily`. Choose Ridge, defend the Heart, then open **Forts → Assault → Plan next post**. The preview can be canceled without paying. Both manual placement and **Scout + build** use the same reachability and footprint checks. Each mode has its own browser checkpoint.

## 1.5.0 recruitment and economy

- New Conquest games have one troop hand. Bone Barracks, automatic guards and the independent recruit catalog have retired. All nine troop types can appear in the rotating slots. A post uses the keeper’s actual card. A successful roll offers a troop even when another post is training.
- The [training panel](docs/gameplay/phone-conquest-recruits.png) shows the hand, pin state, roll cost, shortage, rally status and refunds. A reserved card opens its order. Canceling leaves the original offer in place. While placing repeated orders on compact screens the order count and Undo remain available below the header.
- The [War Table](docs/gameplay/phone-income.png) shows production by source, rate, limit, reserve and commitments. The limit grows with progress. Prices now reward mixed defenses and matching cards. Active camps protect commanders until cleared, marked by a Hexer or hit with a Grave Engine. Ward entry is still required.
- [Balance trials](docs/balance.md) compare different spending policies across both modes. The 24-campaign Conquest sweep checked full replays and the two undefended defeats. The Survival strategy sweep covered 96 Normal and 80 Eclipse games. The economy tests exercised 6,000 Conquest hands, escrow, interleaved refunds, team ownership, objective rewards and an actual 1.4.2 checkpoint. Saves from versions 1 to 5 keep their original rules.
- A warp could put Knell in a sealed pocket beside a Heart because the attack field has multiple valid starting tiles. Current rules check the component connected to the roads for movement, formation destinations, arrivals and recovery. All 400 distant settlement sites had space for a defense and a legal follow-up post.
- The 1× Conquest run captured all four strongholds in 11,149 ticks, defeated 248 enemies and finished with 261 Bone. The 1× Survival run cleared 12 waves in 18,785 ticks with 899 kills, 18 rings and 985 Bone at victory. Both Chrome runs reproduced the simulator’s final state byte for byte with zero missed ticks.
- The production controls passed in Chrome and WebKit, including 108 layout checks and 360 map overview checks. The new economy flow covers orders, wild draws, pinning, roll prices, saving, legacy loading and Retry on desktop, portrait and landscape screens. Four rapid Ballista orders and a refund gave the same prices in the hand, preview and War Table on mouse and touch.

## 1.4.2 desktop controls

- Selecting a valid site with the left mouse button places a single order on release. Drag a fence to reserve the complete line. Shift-click pins a preview. Touch and pen input retain confirmation, including on a computer with a mouse attached. Overview clicks zoom in first.
- The [building panel](docs/gameplay/desktop-shortcuts.png) shows U for upgrades, R for repairs and Del for salvage. R still toggles Repeat during placement. Delete opens the existing confirmation. Enter confirms and Escape keeps the unit. Buttons keep their position through the first tap when switching input devices.
- The pointer test covers a stationary mouse, panning, loss of pointer capture, releasing over the HUD, canceled and duplicate orders, invalid walls, refunds and keyboard focus. It places a Tithe Vault in a new game and sets its health to 372/400 to reproduce the reported state. Its prices come from the game.
- The Conquest browser test used 87 control presses on desktop and 90 on touch. The difference is the three former confirmations for the Ballista, first Lantern Post and scouting relay. The inspector and placement tests covered 27 viewport and safe-area combinations in two modes on Chrome and WebKit. The minimum measured contrast for upgrade and repair shortcuts was 7.39 to 1.
- Both modes loaded offline in Chrome and WebKit, placed orders and restored their checkpoints. The portable archive contained 56 verified files. The simulation, command formats and save version are unchanged.

## 1.4.1 playtests

| Test | Result |
| --- | --- |
| Conquest, Chrome at 1× | Standard ivy, four commanders, 15 linked posts, 128 kills, 113 commands and 7,956 ticks. Victory in 397.8 game seconds. |
| Survival, Chrome at 1× | Grand lily, all 12 waves, 899 kills, 20 bells, 120 commands and 18,483 ticks. Victory in 924.15 game seconds. |
| Command replays | Both complete browser runs matched the independently simulated final states byte for byte. Both reached victory music, with no missed simulation ticks. |
| Conquest simulation | 24 victories in 24 runs across Standard and Grand, Normal and Eclipse, one to four keepers. Two undefended controls lost. Resuming from a forward-base checkpoint produced the same outcome. |
| Free settlement | 400 distant locations on 100 maps, each with a nearby legal defense and a legal forward post suggestion. Both custom-start solo campaigns won. |
| Maps | 1,000 Conquest seeds, 4,000 recommended starts, 35,000 clearings and 9,000 bridge decks. After excluding protected stronghold ground, the minimum buildable share was 62.03% on Standard and 65.61% on Grand. Neither this sweep nor a separate 1,000-seed Survival sweep required fallback layouts. |
| Controls | 90 Conquest interactions per layout in five Chrome and two Windows WebKit viewports. The separate overview test checked 360 combinations of mode, size, screen, browser and safe area. The inspector and queue checks covered 20 viewports in each mode on both engines. Upgrade text contrast was at least 7.11 to 1 in the tested unavailable states. |
| Compatibility | Four previous save generations replayed. Checked migration, the worker fallback, audio levels and mute, continued play after interruption, both offline saves and all 56 portable ZIP files. |
| Art and construction | Checked moving bounds for 35 sprites, 17 new designs, 52 mastery and temper choices, 8,000 hand tests and 216 completed wall orders with 2,520 segments. |

The 176 Survival trials compared fixed strategies on the same sites. The troop-heavy policy won 16 of 16 on each difficulty. A policy confined to upgraded Ballistas won 16 of 16 on Normal and zero on Eclipse. The scripted players make decisions once per game second. These figures describe those policies only.

## 1.4.1 verification and fixes

- A long patrol could rebuild a complete navigation field on every tick for each returning soldier. Individual return paths now use the original costs and tie breaks and refresh on a topology change or deviation. In the 40-soldier test the last 40 ticks of the initial 680-tick sample went from 1,008 full searches to zero. The state matched the reference. The test also compares 5,968 individual routes with complete fields.
- Choosing a mode that conflicts with a pasted code no longer replaces an unrelated save. Revisiting a Conquest from history warns before replacing an expedition. Continue rejects missing Heart and keeper slots before autosaving. The other slot stays available.
- Full-map taps in Walk mode zoom first. Camera Return survives Continue and rotation. A second touch on a HUD control cancels pending field taps. Long codes fit on one line and remain available in full when clipboard access is unavailable.
- Orders and Undo now stay mounted as the queue counts down. At shallow heights they sit above the cards. They stack beside Knell on compact desktop screens. Small-screen overview hides these secondary buttons until the player zooms back in.
- Right-clicking an enemy now attacks with Knell. Shift-click inspects. Group selection uses the displayed marker. The former compact formation is labeled Cluster, with separate five-wide Ranks. The War Table checks the active keeper's ownership before advertising a matching promotion.
- The debug view follows the actual settlement and active stronghold buffers. The generator has a validated fallback for each size. The stricter [map checks](docs/conquest.md#map-validation) exercise 421,000 legal placements on top of the four Hearts per layout.

## Earlier issues resolved during playtesting

- A passing teammate could erase a valid settlement. The builder now waits until the crossing is clear. An ally cannot order a move ending on the reserved lot.
- In a dense base, all immediate training exits could be occupied. Recruiting now searches additional reachable rings. A lost supply link pauses paid training and automatic guards until the base reconnects.
- A guard hit by a distant archer could lose the attacker's identity. Arrows and area attacks now preserve their source. Guards respond within a limited range, return afterward and respect Hold. Marching siege engines enter a closed ward and prioritize its commander.
- An early planner could select riverbank sites inside a previous post's exclusion radius. The helper checks spacing, reachability and reserved cells, with a separate transaction on confirmation.
- A ground tap could fire a second click on newly opened controls. The field now handles that touch once. Keeper-switch buttons stay mounted as their timer changes.
- A teammate's redraw could invalidate a refund and a bond could lock another keeper out. Both checks now use keeper ownership.

## Performance and limits

See [the performance report](docs/performance.md) for sustained loads, camera travel, cache measurements and cold startup. Test output stays in `reports`. [Gameplay screenshots](docs/gameplay/) come from played checkpoints. Run `npm.cmd run test:conquest` before `npm.cmd run conquest:captures` or `npm.cmd run conquest:clip`.

Physical phones were unavailable. The next useful checks are a full match on iOS Safari and Android Chrome, with rotation, thermal load, backgrounding and audio interruption. For future network play, a host still needs to validate sessions, sequence commands, filter hidden information and handle reconnection.

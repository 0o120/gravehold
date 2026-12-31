# Gravehold 1.4 · Conquest

## Playable build

Both [Conquest and Survival](README.md#play) run on desktop and mobile browsers. Conquest adds free settlement, protected survey time, team sight, supply chains, field recruitment, patrol camps and four commanders. Keepers can share one device. There is no online service. [Simulation notes](docs/conquest.md) describe authority, replay and ownership.

Try `GC1-S-ivy` or `GC1-G-lily`. Choose Ridge, defend the Heart, then open **Forts → Assault → Plan next post**. The preview can be canceled without paying. Both manual placement and **Scout + build** use the same reachability and footprint checks. Each mode has its own browser checkpoint.

## Playtests

| Test | Result |
| --- | --- |
| Conquest, Chrome at 1× | Standard ivy, four commanders, 15 linked posts, 128 kills, 113 commands and 7,956 ticks. Victory in 397.8 game seconds. |
| Survival, Chrome at 1× | Grand lily, all 12 waves, 899 kills, 20 bells, 120 commands and 18,483 ticks. Victory in 924.15 game seconds. |
| Command replays | Both complete browser runs matched the independently simulated final states byte for byte. Both reached victory music, with no missed simulation ticks. |
| Conquest simulation | 24 victories in 24 runs across Standard and Grand, Normal and Eclipse, one to four keepers. Two undefended controls lost. Resuming from a forward-base checkpoint produced the same outcome. |
| Free settlement | 400 distant locations on 100 maps, each with a nearby legal defense and a legal forward post suggestion. Both custom-start solo campaigns won. |
| Maps | 1,000 Conquest seeds, 4,000 simultaneous-start claims across the sweep, 9,000 bridge decks and all required routes. Minimum buildable share was 63.16% on Standard and 66.26% on Grand. A separate 1,000-seed Survival sweep had no fallbacks. |
| Controls | 88 Conquest interactions per layout in five Chrome and two Windows WebKit viewports. Each mode passed 15 layout and safe-area cases. Upgrade text contrast was at least 7.11 to 1 in the tested unavailable states. |
| Compatibility | Four previous save generations replayed. Checked migration, the worker fallback, audio levels and mute, continued play after interruption, both offline saves and all 56 portable ZIP files. |
| Art and construction | Checked moving bounds for 35 sprites, 17 new designs, 52 mastery and temper choices, 8,000 hand tests and 216 completed wall orders with 2,520 segments. |

The 176 Survival trials compared fixed strategies on the same sites. The troop-heavy policy won 16 of 16 on each difficulty. A policy confined to upgraded Ballistas won 16 of 16 on Normal and zero on Eclipse. The scripted players make decisions once per game second. These figures describe those policies only.

## Issues resolved during playtesting

- A passing teammate could erase a valid settlement. The builder now waits until the crossing is clear. An ally cannot order a move ending on the reserved lot.
- In a dense base, all immediate training exits could be occupied. Recruiting now searches additional reachable rings. A lost supply link pauses paid training and automatic guards until the base reconnects.
- A guard hit by a distant archer could lose the attacker's identity. Arrows and area attacks now preserve their source. Guards respond within a limited range, return afterward and respect Hold. Marching siege engines enter a closed ward and prioritize its commander.
- An early planner could select riverbank sites inside a previous post's exclusion radius. The helper checks spacing, reachability and reserved cells, with a separate transaction on confirmation.
- A ground tap could fire a second click on newly opened controls. The field now handles that touch once. Keeper-switch buttons stay mounted as their timer changes.
- A teammate's redraw could invalidate a refund and a bond could lock another keeper out. Both checks now use keeper ownership.

## Performance and limits

See [the performance report](docs/performance.md) for sustained loads, camera travel, cache measurements and cold startup. Test output stays in `reports`. [Gameplay screenshots](docs/gameplay/) come from played checkpoints. Run `npm.cmd run test:conquest` before `npm.cmd run conquest:captures` or `npm.cmd run conquest:clip`.

Physical phones were unavailable. The next useful checks are a full match on iOS Safari and Android Chrome, with rotation, thermal load, backgrounding and audio interruption. For future network play, a host still needs to validate sessions, sequence commands, filter hidden information and handle reconnection.

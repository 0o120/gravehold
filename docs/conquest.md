# Conquest rules and simulation

Gravehold 1.5.0 uses separate map families for Conquest and twelve-wave Survival. The game runs locally. Solo and shared-device play use the same command runner.

## Map contract

| Input | Meaning |
| --- | --- |
| `GH1-S-ivy` | Survival, Standard, seed `ivy` |
| `GC1-S-ivy` | Conquest, Standard, seed `ivy` |
| `GC1-G-lily` | Conquest, Grand, seed `lily` |

The map code selects the generator, dimensions and seed. A match also needs its rule version, lesson choice, difficulty command, number of keepers and ordered inputs. Conquest records its initial player count in the replay. Existing checkpoints continue under their original rules. New matches use version 6.

The Conquest generator [places landmarks and roads](../src/frontier.ts) before applying obstructions. It checks connectivity from the central start and again with all four recommended Hearts placed. Every river crossing has a reserved deck. Cliffs and dense cypress trees interrupt movement. A ridge grants tower range and a Bone field improves economic buildings. The placement preview checks the zone under the building's center. The illustrated soil edges are approximate.

Settlement remains a player decision. A claim reserves a prospective location and sends Knell to its edge. The authority checks the actual terrain, nearby hostile camps and strongholds, existing and pending Hearts, other keepers and access to the playable network. It checks again on arrival. In team play a timeout first tries the player's requested site and then tests fallback clearings. The siege begins when every seat has a Heart. Surveying grants neither income nor landmark rewards.

## Map validation

The 1.4.1 audit used 500 seeds per size. For each layout it placed all four recommended Hearts together. Each Heart had room for 16 towers, four Vaults and 24 fence segments inside its 28 × 28 neighborhood. Each remaining clearing then accommodated six towers and a Vault on the same grid. The test uses the live footprint and path checks. It measures physical capacity before the player earns resources, explores the land and establishes supply.

| Size | Minimum / median buildable share | Clearings tested | Placements | Nearest gate travel, min / median / max |
| --- | --- | ---: | ---: | --- |
| Standard | 62.03% / 66.08% | 13,000 | 179,000 | 18.11 / 21.10 / 25.61 s |
| Grand | 65.61% / 69.48% | 22,000 | 242,000 | 22.21 / 24.68 / 30.49 s |

Travel estimates divide road distance by the standard Knight's speed for that size. Each recommended Heart was checked independently. Every start had at least two distinct arrival directions and all three bells offered a route adding at least 16 tiles. For each bell, the test uses a point on an attack path inside the bell's range, measures the return road and uses straight-line distance as a lower bound on the journey to the bell. The nearest gate need not be the first active gate.

The original buildable-land figures overcounted the margins of hostile strongholds. The revised calculation excludes the full building buffer and includes the routes to camps, watch points and courtyards. This changes the reported percentages without relocating any landmarks in the tested maps.

## Who owns what

| Shared by the team | Owned by one keeper | Local presentation |
| --- | --- | --- |
| Map, visibility history, units, time and command sequence | Knell, a Heart, army, structures and orders | Active keeper on this device, camera, current selection |
| Bells, cooldowns, songs, friendly auras and supply | Bone, cards, pins, upgrade choices, rite ranks and bonds | Placement ghosts, tips, sound, motion and power settings |
| Invasions, camps, stronghold victories and their benefits | Relic selections, construction queue, travel cooldown, formation and saved squads | Screens, menus, aim and replay timeline |

Every player starts with 300 Bone. The Heart pays 2 Bone per second. Each kill pays the attacker's keeper. Clearings with troops or Bone reward their discoverer. Ruins give each player a relic selection. Camps, commanders and cleared waves pay the whole team. A fallen Heart leaves 1 Bone per second of recovery income while an allied Heart survives. A keeper can rebuild a fallen Heart in five seconds for 110 Bone. The order reserves the site and price once. The last Heart falling ends play.

## Recruitment and income

New games use rule version 6. A keeper can train a troop from their own hand at a connected Lantern Post. The order reserves the price and card until the troop arrives. It can pause during a disconnection. Canceling the order or losing the post refunds the price and releases the original card. Neither changes the draw stream. Each keeper has a separate production limit, reserve and Ballista count. See the [economy and balance trials](balance.md).

Earlier campaigns retain their original unit catalog, seeded draws, pricing, training and income. Their historical assets are available to the simulator and replay viewer. New matches reject Barracks orders. The controller also rejects a second purchase, placement or promotion that tries to reuse an occupied card.

## Command boundary

[Match](../src/sim.ts) owns time, randomness, cost, visibility, path validity and combat. The outer runner advances at 20 ticks per second. The local convenience call `command(action, payload)` submits through the same `apply` method used by command replays.

```ts
const m = new Match(frontierWorld(192, 'ivy'), 0, false, undefined, 2)
const result = m.apply({
  tick: m.state.tick,
  sequence: m.state.sequence + 1,
  playerId: 2,
  action: 'claim',
  payload: m.world.sites[1],
})
```

An accepted command returns an empty string, increments the global sequence and writes a copy to the log. A rejected command returns a reason. Player IDs begin at 1. Changing the locally viewed seat leaves canonical simulation state unchanged. The runner uses the unit owner's board when resolving actions and credits delayed projectiles through stable unit IDs, including the ledger of removed defenders. One player cannot issue mixed-owner squad orders or spend another player's hand. Reserved foundations and wall strokes are visible across seats.

Use `m.save()` for a canonical checkpoint and `Match.load(json)` to resume. Use `m.history()` and `Match.replay(history)` to reconstruct the whole match. The active camera and seat are stored in the browser checkpoint envelope. A saved match only serializes the historical sight mask. Current sight is recomputed from live sources on load. The closing replay uses a recent snapshot plus subsequent commands. A victory replay opens on the last defeated commander.

## Unit behavior

The [local pursuit search](../src/intent.ts) shares scratch storage and inspects at most 380 cells per attempt. Long routes use cached reverse fields. Invaders use a common weighted field seeded by all living Hearts. Destruction, replacement and confirmed building changes invalidate the relevant paths.

| Order | Behavior during contact | Afterward |
| --- | --- | --- |
| Guard or idle | Intercept nearby threats within a limited pursuit radius | Return to the original post |
| Hold | Attack or support from the current position | Stay in place |
| Move | Travel directly | Guard the destination |
| Attack move | Pause to engage or help with nearby fights | Resume the march, then guard |
| Rally | Fight along the way | Hold at the destination |
| Patrol | Engage near the route | Continue alternating between endpoints |
| Focus | Follow the designated visible enemy, with support units accompanying | Guard when the target falls |

An attacker's identity is remembered for three seconds. Invaders have a limited window to pursue distractions before pressing on to a Heart. Territorial patrols alternate between fixed posts. Garrisons stay close to their stronghold. The commander ward checks for a living allied mobile unit before accepting damage. A marching siege engine prioritizes the commander and closes the distance when the ward is still active. A held unit obeys Hold.

The formation label Cluster retains the old saved value `ranks` so 1.4 command logs keep their original spacing. Selecting Ranks uses `rows` for five-wide ranks. A patrol shares a destination field on its outward leg. Returning soldiers use a target-directed search with identical cost and tie rules, and reuse their route until they deviate or a building changes it. Route caches are excluded from the checkpoint.

## Before online play

There is no network transport in this release. A future host would bind authenticated sessions to keeper IDs, assign ticks and sequences, validate input schemas and broadcast authoritative snapshots or deltas. The current client has the entire local state, including hidden units. An online server would need to filter that state by team visibility. It would also need reconnect and late-join rules, shared pause and speed controls, and an explicit policy for disconnected keepers.

## Reproduce

Use `npm.cmd run test:tactics` for targeting, interception, ownership, reconstruction, fog and territory. Run `npm.cmd run test:conquest-sweep` for command-only campaigns and exact replay comparisons. Run `npm.cmd run maps:conquest` for both map sizes. Then run `npm.cmd run build`, `npm.cmd run test:conquest-ui` and `npm.cmd run test:conquest-live` to check the packaged browser experience.

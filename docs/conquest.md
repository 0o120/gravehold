# Conquest rules and simulation

Gravehold 1.4 keeps the twelve-wave Survival rules and adds a separate map family for Conquest. The game runs locally. Solo and shared-device play use the same command runner.

## Map contract

| Input | Meaning |
| --- | --- |
| `GH1-S-ivy` | Survival, Standard, seed `ivy` |
| `GC1-S-ivy` | Conquest, Standard, seed `ivy` |
| `GC1-G-lily` | Conquest, Grand, seed `lily` |

The map code selects the generator, dimensions and seed. A match also needs its rule version, lesson choice, difficulty command, number of keepers and ordered inputs. Conquest records its initial player count in the replay. Existing Survival checkpoints continue through their original rules. New matches use version 5.

The Conquest generator [places landmarks and roads](../src/frontier.ts) before applying obstructions. It checks connectivity from the central start and again with all four recommended Hearts placed. Every river crossing has a reserved deck. Cliffs and dense cypress trees interrupt movement. A ridge grants tower range and a Bone field improves economic buildings. The placement preview checks the zone under the building's center. The illustrated soil edges are approximate.

Settlement remains a player decision. A claim reserves a prospective location and sends Knell to its edge. The authority checks the actual terrain, nearby hostile camps and strongholds, existing and pending Hearts, other keepers and access to the playable network. It checks again on arrival. In team play a timeout first tries the player's requested site and then tests fallback clearings. The siege begins when every seat has a Heart. Surveying grants neither income nor landmark rewards.

## Who owns what

| Shared by the team | Owned by one keeper | Local presentation |
| --- | --- | --- |
| Map, visibility history, units, time and command sequence | Knell, a Heart, army, structures and orders | Active keeper on this device, camera, current selection |
| Bells, cooldowns, songs, friendly auras and supply | Bone, cards, pins, upgrade choices, rite ranks and bonds | Placement ghosts, tips, sound, motion and power settings |
| Invasions, camps, stronghold victories and their benefits | Relic selections, construction queue, travel cooldown, formation and saved squads | Screens, menus, aim and replay timeline |

Every player starts with 300 Bone. The Heart pays 2 Bone per second. Each kill pays the attacker's keeper. Clearings with troops or Bone reward their discoverer. Ruins give each player a relic selection. Camps, commanders and cleared waves pay the whole team. A fallen Heart leaves 1 Bone per second of recovery income while an allied Heart survives. A keeper can rebuild a fallen Heart in five seconds for 110 Bone. The order reserves the site and price once. The last Heart falling ends play.

## Command boundary

[Match](../src/sim.ts) owns time, randomness, cost, visibility, path validity and combat. The outer runner advances at 20 ticks per second. The local convenience call `command(action, payload)` submits through the same `apply` method used by command replays.

```ts
const m = new Match(frontierWorld(192, 'ivy'), 0, false, 5, 2)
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

## Before online play

There is no network transport in this release. A future host would bind authenticated sessions to keeper IDs, assign ticks and sequences, validate input schemas and broadcast authoritative snapshots or deltas. The current client has the entire local state, including hidden units. An online server would need to filter that state by team visibility. It would also need reconnect and late-join rules, shared pause and speed controls, and an explicit policy for disconnected keepers.

## Reproduce

Use `npm.cmd run test:tactics` for targeting, interception, ownership, reconstruction, fog and territory. Run `npm.cmd run test:conquest-sweep` for command-only campaigns and exact replay comparisons. Run `npm.cmd run maps:conquest` for both map sizes. Then run `npm.cmd run build`, `npm.cmd run test:conquest-ui` and `npm.cmd run test:conquest-live` to check the packaged browser experience.

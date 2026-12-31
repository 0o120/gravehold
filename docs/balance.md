# Gravehold 1.5 balance notes

This release gives troop cards a role throughout Conquest. A drawn Grave Engine can join an assault, stay pinned for the next front or pay for a discounted promotion. A keeper who has drawn no troops can roll, spend another card or redeploy survivors.

## What to try

- **Keep a veteran company.** Rally the survivors of one assault to the next post. In the trials below this saved more Bone and time than any change in the order of purchases.
- **Choose how to handle a camp.** While its patrol lives, the commander takes 35% less damage on Normal or 50% less on Eclipse. Clear the patrol to remove that armor, earn 55 Bone and reduce reinforcements. A Grave Engine bypasses the armor, as does any attack while a Pale Hexer has marked the commander. The original 12-tile ward still applies.
- **Spend a card once.** Raising a troop in the field occupies Knell. Training the same card remotely ties up one connected Lantern Post. Both cost the same. Wait for the card to refill or cancel for the original card and a full refund. A paid order never supplies a second defender or a second discount while it is pending.
- **Check income before building.** An ordinary one-star post supplies territory, vision, training and travel. A Bone field also supplies 2 Bone/s. Use a Vault near a clearing, or invest in the Heart. The placement preview and [War Table](gameplay/phone-income.png) show when the income limit would absorb a bonus.
- **Plan a purchase around the reserve.** The Heart's fifth star costs 480 Bone. A full passive reserve can fund it. Kills, camps, objectives, diversions and caches can push the balance past 500. The reserve counts refundable work, so repeatedly queuing and canceling orders does not mint Bone.

## Conquest comparison

The [test runner](../tests/balance.ts) plays the first suggested site on six seeds at both sizes. Each row contains 12 solo wins. The values below are means. Late Bone is the average available balance sampled once per game second after the second capture. Finish Bone also includes the last commander's reward. Peak income is the highest passive rate observed in each run.

| Rules and policy | Seconds | Late Bone | Finish Bone | Peak Bone/s | Rolls | Paid troops |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| 1.4.2 Normal | 471 | 1,429 | 2,914 | 26.4 | 0 | 32.8 |
| 1.5 Normal | 676 | 92 | 275 | 7.8 | 18.4 | 29.9 |
| 1.5 Normal, no rerolls | 780 | 123 | 336 | 9.8 | 0 | 29.2 |
| 1.5 Normal, regroup | 538 | 280 | 637 | 7.9 | 11.0 | 11.4 |
| 1.4.2 Eclipse | 497 | 1,522 | 3,222 | 26.2 | 0 | 34.5 |
| 1.5 Eclipse | 747 | 95 | 318 | 7.5 | 19.6 | 32.2 |

The original policy built a Barracks near each target and picked from an unrestricted roster. The updated policy uses the in-game route planner, seeks a healer and a siege unit with limited paid rolls, and otherwise accepts available troops. Both leave old assault groups near captured forts. The no-reroll variant buys buildings or trades matching cards when the hand is empty of troops. Regroup orders soldiers more than 42 tiles away to march to the next post and gives them 18 seconds to catch up.

On Normal the regular policy spent 5,299 Bone, close to the older policy's 5,342. It had less spare money and took about 3½ minutes longer. Regrouping cut 138 seconds off the new policy's time. The no-reroll strategy took about 104 seconds longer than the regular policy. This comparison includes the change of route planner and recruitment decisions. It cannot isolate the effect of a particular price or predict player win rates.

## Survival comparison

The [Survival strategy sweep](../tests/strategy.ts) plays two sites on Standard and Grand for each of four seeds. The same six Normal policies and five Eclipse policies were also run before the repeat price change. Each entry counts victories out of 16.

| Strategy | 1.5 Normal | 1.5 Eclipse |
| --- | ---: | ---: |
| Basic Ballistas with no abilities | 0 | — |
| Upgraded Ballistas and abilities | 6 | 0 |
| Mixed defense line | 15 | 1 |
| Troop company | 16 | 15 |
| Focused upgrades | 16 | 5 |
| Pinning and card discounts | 16 | 8 |

With a flat Ballista price, the upgraded Ballista policy won 15 of 16 Normal trials. The first three still cost 64 each. Later copies cost 12 more per existing or queued tower up to 112. Salvage uses what the keeper actually paid. Eclipse remains particularly hard for stationary defense lines.

The separate six-seed balance trials sample Survival from wave 8 onward. On Normal the card-discount policy won all 12 trials in both versions. Its average late balance fell from 392 to 244 Bone. Its average finish balance was 782 because the last wave still pays kill rewards. These measurements include the last wave. A victory screen alone can overstate how much Bone was available between waves.

## Reproduction

Run from the project root. The six balance seeds are `ivy`, `lily`, `violet`, `blackthorn`, `crossing` and `nightfall`. The separate strategy sweep uses `lily`, `thorn`, `ash` and `violet`. Players issue ordinary game commands once per simulated second. The runner checks that starting Bone plus earnings less spending equals the ending wallet in each trial. JSON traces and 30-second snapshots are written to `reports/`.

```powershell
npm.cmd run balance -- --full --classic
npm.cmd run balance -- --full
npm.cmd run balance -- --full --no-roll
npm.cmd run balance -- --full --regroup
npm.cmd run balance -- --full --classic --eclipse
npm.cmd run balance -- --full --eclipse
npm.cmd run balance -- --full --survival --classic
npm.cmd run balance -- --full --survival
npm.cmd run test:strategy
npm.cmd run test:eclipse
npm.cmd run test:conquest-sweep
npm.cmd run test:economy
npm.cmd run build
npm.cmd run test:economy-ui
```

The Conquest campaign sweep checks full command replay and both map sizes, including multiple keepers. The economy tests also exercise occupied cards, legacy saves, refunds, free-roll limits, held costs, income attribution and access to landing tiles. Save versions 1 through 5 retain their original economics. Only new games and retries use rule version 6.

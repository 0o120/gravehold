# Gravehold 1.4.1 performance

These are local measurements on Windows with an AMD Ryzen 9 3900X, 32 GiB of RAM and an NVIDIA GeForce RTX 3080. The production build ran in headless Chrome 150 with WebGL 2 through ANGLE and Direct3D 11. Phone cases use browser emulation on the same PC. A physical phone will have different CPU, GPU and thermal limits.

## Full games

The two Chrome matches ran concurrently with browser regression checks, before the last queue-button layout fix. They fed accepted game commands to the real-time simulation at 1× with sound enabled. Each run reached the victory screen and played the ending theme. The final saves were compared with the independently generated command simulations. The timing pairs show median and 95th-percentile frame times in milliseconds.

| Game | Ticks | Commands | Slain | Frame ms | Tick p95 ms | Missed ticks | Exact match |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | --- |
| Conquest · GC1-S-ivy | 7956 | 113 | 128 | 16.7 / 16.8 | 0.9 | 0 | Yes |
| Survival · GH1-G-lily | 18483 | 120 | 899 | 16.7 / 16.8 | 0.5 | 0 | Yes |

The longest recorded frame intervals were 183.3 ms in Conquest and 150.1 ms in Survival. The separate cold-start check found a 164 ms gap during the first camera move. Initial preparation and texture uploads can still hitch. The sustained table excludes warm-up.

## Returning patrols

A separate headless check sends 40 troops across Grand lily. Soldiers share a field for the outward trip. On the way back, each has an individual destination. In 1.4 the shared field cache filled up, then discarded the routes that soldiers still needed. The last 40 ticks of a 680-tick run made 1,008 complete field searches and averaged 106 ms per tick, exceeding the 50 ms simulation budget.

In 1.4.1 a targeted search reuses its result until the soldier changes course or the map changes. The same window made 0 full-field searches and averaged 0.57 ms per tick in the recorded Node test. It measured the movement workload without rendering. The 1,400-tick correctness check compares the entire match with a reference using unbounded full fields. It also checks a reload on tick 655, 5,968 route pairs across both modes and sizes, and an obstruction added and removed during travel. Reproduce with `npm.cmd run test:patrol`.

## Sustained combat

Run `npm.cmd run build` followed by `npm.cmd run stress`. Each case uses Grand Survival map `GH1-G-lily` with 40 active defenders, 30 weapon towers, a Heart and Knell. The fixture replenishes fallen invaders and keeps defenders alive. Each 30-second sample follows five seconds of warm-up. Every scene includes combat, a new fence segment and a bell diversion. Counts in the Active column are simultaneous enemies throughout the sample.

Desktop resolution is 1440 × 900. Low power uses a 1200 × 750 render buffer on desktop and 390 × 844 in the emulated phone case. Grouping is automatic at district zoom. The detail override draws individual enemy sprites. The drawing column measures frame submission on the CPU. Time pairs are median / p95 in milliseconds.

| Scene | Active | FPS | Frame ms | Tick ms | Draw ms | Sim Hz | Missed ticks |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Combat 250 | 250 | 59.97 | 16.7 / 16.8 | 0.9 / 1.1 | 2.2 / 3.6 | 20.02 | 0 |
| District 250 | 250 | 59.97 | 16.7 / 16.8 | 1.2 / 1.6 | 4.7 / 6.3 | 20.02 | 0 |
| Combat 1000 | 1000 | 59.98 | 16.7 / 16.8 | 2.2 / 2.6 | 2.9 / 4.3 | 20.03 | 0 |
| District 1000 | 1000 | 59.97 | 16.7 / 16.8 | 3.6 / 4.6 | 4.8 / 5.6 | 20.02 | 0 |
| Combat 2500 | 2500 | 59.97 | 16.7 / 16.8 | 4.9 / 5.7 | 4 / 5.9 | 20.02 | 0 |
| District 2500 | 2500 | 59.97 | 16.7 / 16.8 | 7.7 / 9.2 | 6.8 / 8 | 20.02 | 0 |
| District · detail | 2500 | 56.8 | 16.7 / 33.2 | 7.6 / 10.3 | 12.4 / 15.9 | 20 | 0 |
| District · low | 2500 | 59.94 | 16.7 / 16.8 | 7.7 / 9.3 | 6.4 / 7.8 | 20.02 | 0 |
| Map travel | 2500 | 59.71 | 16.7 / 16.8 | 7.5 / 9.2 | 3.2 / 11.8 | 20.03 | 0 |
| Phone viewport · low | 2500 | 59.97 | 16.7 / 16.8 | 7.6 / 9.2 | 4.9 / 5.9 | 20.02 | 0 |

## Visibility and effects

The next table uses medians sampled every 100 ms. Visible counts enemy centers on screen. Drawn counts individually drawn enemies. The remaining enemies use group markers. Fighting counts attackers winding up or recovering anywhere on the map. Sprites include props, terrain and shadows. Diversions and completed fences are totals for the measurement window.

| Scene | Visible | Drawn | Groups | Fighting | Effects | Sprites | Diverted | Fences |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Combat 250 | 13 | 13 | 0 | 6 | 34 | 637 | 174 | 1 |
| District 250 | 250 | 250 | 0 | 224 | 171 | 4733 | 244 | 1 |
| Combat 1000 | 56 | 56 | 0 | 44 | 92 | 741 | 749 | 1 |
| District 1000 | 1000 | 27 | 125 | 910 | 172 | 4210 | 968 | 1 |
| Combat 2500 | 241 | 241 | 0 | 148 | 171 | 1157 | 2142 | 1 |
| District 2500 | 2500 | 57 | 138 | 2328 | 172 | 4270 | 2427 | 1 |
| District · detail | 2500 | 2500 | 0 | 2330 | 172 | 9236 | 2425 | 1 |
| District · low | 2500 | 57 | 137 | 2331 | 48 | 4270 | 2427 | 1 |
| Map travel | 2303 | 45 | 0 | 2331 | 171 | 1176 | 2427 | 1 |
| Phone viewport · low | 2500 | 57 | 50 | 2325 | 48 | 3100 | 2425 | 1 |

The default district view sustained 59.97 FPS with 2500 enemies visible. Forcing all 2500 enemy sprites produced 56.8 FPS. Before the 1.4 proximity and drawing optimizations, the same detail test averaged 49.69 FPS. The grouped district's p95 tick changed from 16.9 to 9.2 ms. The highest p95 frame interval across these tests was 33.2 ms. The slowest average was 56.8 FPS. Frame submission and simulation share the main thread, so a dense tick and an expensive draw can exceed one display refresh. These measurements cover the tested loads only.

## Travel and memory

- Map travel included 4 round trips between Knell, distant clearings and full-map fit. Median visible count at full fit was 2500. Frame time during transitions was 16.7 / 16.8 ms, with a maximum of 33.4 ms. The largest sampled delay from a zoom command to a changed camera scale was 24.1 ms. That measure excludes display latency.
- Generation of the repeated Grand stress map ranged from 24 to 38.8 ms. Peak terrain cache payload was 47.75 MiB. Peak sprite-sheet payload across these scenes reached 108.42 MiB.
- JavaScript heap after collection before and after six crowded restarts measured 26.83, 27.66, 25.85, 26.3, 27.05, 26.3, 26.33 MiB. These values exclude GPU memory. In the final restart the pool held 9,236 reusable sprites.
- The independent campaign cache check sampled the same battle repeatedly with different camera settings. Visible assets can briefly push peak usage above the idle budget. Each run settled below its budget and preserved the gameplay result.

| Viewport | Quality | Draws | Budget MiB | Peak MiB | Settled MiB | Exact match |
| --- | --- | ---: | ---: | ---: | ---: | --- |
| 1280 × 800 | High | 1026 | 90 | 92.70 | 83.04 | Yes |
| 390 × 844 | High | 1026 | 54 | 55.54 | 50.24 | Yes |
| 390 × 844 | Low | 1026 | 34 | 36.48 | 32.71 | Yes |

Run `npm.cmd run test:startup`, `npm.cmd run test:travel`, `npm.cmd run test:cache`, `npm.cmd run test:conquest-live` and `npm.cmd run test:live` to repeat the other checks. Their detailed local output is under `reports/`. See the [README](../README.md#reproduce-the-checks) for setup.

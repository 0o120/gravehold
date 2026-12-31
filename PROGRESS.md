# Gravehold 1.3 · Bell Rites

## Player changes

- One six-card hand replaces the two build pages. Fence and Ballista stay, with four offers drawn from 18 rotating blueprints. A full draw always offers a tower, a troop and support. A separate random stream keeps rerolls independent of marching enemies.
- Bone pays for construction, repairs, rolls, rites and promotions. Unspent Echo converts once at 12 Bone each. Three previous save generations have replay fixtures. The conversion and start of contribution tracking are logged commands.
- The [War Table](docs/gameplay/desktop-war-table.png) previews up to three waves. Pin a card, reroll or compare counters while time is stopped. [Matching cards](docs/gameplay/phone-trade.png) can be exchanged for a 35% discount. A new placement is still available instead.
- Every defender has five possible stars. The third star grants a mastery, the fourth grants a temper, and the fifth binds an available bell. Six [rites](docs/gameplay/desktop-rites.png) can be learned across nine choices. The three bearers have distinct auras. A matching song doubles the radius. A normal ring also grants its global song.
- New illustrations cover Cinder Pyre, Dirge Organ, Soul Lens, Raven Roost, Pale Hexer, Veil Reaper, Dusk Rider, Waystone and Sun Bulwark. Every character now has 24 idle, 24 movement and 24 attack poses. Combat cues come from the local sound bank.
- Eclipse is opt-in. Dawn Heralds protect nearby ordinary troops. Divert or mark them, or set towers to Banner. The map code is shared between both difficulties.
- Fences support straight lines and either corner. Cancelling a queued card restores the hand when possible without overwriting a new draw or removing an entire role. Refunds only cover unfinished work.
- [Battle reports](docs/gameplay/phone-report.png) attribute kills, actual damage, damage taken, healing, shields and passive income. They include dead defenders and delayed hits. Reports are available in Pause, the results and the Chronicle. The last stand remains replayable.

## Verification

The [test commands](README.md#reproduce-the-checks) generate detailed reports under `reports/` and screenshots under `captures/`. Only selected gameplay images are checked in.

- The normal-speed Chrome campaign ran 135 commands and 18,563 ticks on Grand lily with audio. All 899 invaders fell across 12 waves, 573 were diverted and the run finished in 928.18 seconds. It matched the independent headless outcome byte for byte with no missed simulation ticks. Median and p95 frames took 16.7 and 16.8 ms. This campaign used the new economy, renderer and reports. The Eclipse option, minor HUD refinements and paused-terrain refresh were checked separately afterward.
- A separate Eclipse victory on Standard lily lasted 925.45 simulated seconds with nine matching promotions and exact replay. Six approaches across 96 Normal runs and five across 80 Eclipse runs compared both starting sites, both map sizes and four seeds. The upgraded Ballista-only plan won 16/16 on Normal and 1/16 on Eclipse. The troop-heavy strategy won 16/16 and 13/16. These scripted policies do not estimate human win rates.
- The map sweep verified two starts per seed across 500 Standard and 500 Grand seeds with no route failures or fallbacks. 216 wall orders built 2,520 segments. Tests also covered 8,000 mixed-role draws and single-slot replacements, 44 mastery choices through five stars, charge and ward interactions, outpost income, refunds and save migration.
- Chromium and Windows WebKit exercised mouse and touch flows through selection, orders, a matching card, rites, unbinding, reports, replay-safe reload, difficulty selection, Retry and Banner targeting. See 15 layout cases, Chromium contrast and WebKit contrast. Unavailable upgrade labels and prices measured at least 7.11 to 1 against the darker purchase treatment.
- Sound tests include nonzero master output and a silent mute. Windows WebKit uses the media-element fallback. Offline checks include a saved pin, a paused reload and terrain readiness. All 55 files in the portable package were verified against their source files.
- The ten sustained stress cases used the full troop and tower roster with sound, on a Windows PC with a Ryzen 9 3900X and GeForce RTX 3080. The 2,500-enemy individual-sprite case averaged 59.79 FPS with a 16.8 ms p95 frame and 7.3 ms p95 simulation tick. No case missed a simulation tick. The low-power phone viewport averaged 59.97 FPS on that same computer.

## Rendering

A separate worker paints terrain from a copy of the static map. Late replies from previous maps are discarded. The main thread has a fallback for browsers without the required worker APIs. The paused Continue screen refreshes as tiles arrive without advancing gameplay. The sprite worker prepares a directional preview sheet and tighter per-clip bounds. The overview uses its existing painted silhouettes until more detail is needed.

Compared with the initial mixed-roster run, peak sprite memory in the detailed 2,500-enemy scene fell from 132.23 to 106.99 MiB. In rapid map travel the worst measured frame fell from 83.4 to 33.3 ms. Repeated cold starts can still hitch while the map, textures and UI load. Atlas budgets are soft limits and visible clips may temporarily exceed them.

## Handoff

The playable build is in `dist`. [Live game](https://0o120.github.io/gravehold/), [portable ZIP](https://0o120.github.io/gravehold/downloads/Gravehold-Portable.zip), [README](README.md) and [gameplay captures](docs/gameplay/) use the new system. Everything needed for play is local. Simulation, camera, rendering and audio remain separate. No account, hosted service or online multiplayer is required or included.

Physical iOS and Android hardware was unavailable. The next useful device checks are sustained frame timing, safe-area rotation, thermal behavior, audio routing and interruption recovery on real hardware. Use the trusted-network steps in the README. Browser emulation shares this PC's CPU and GPU.

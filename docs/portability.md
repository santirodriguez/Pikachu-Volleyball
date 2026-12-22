# Portability and regression checks

The Web, Linux and Android editions share simulation code. The desktop
reference for the Android port is `e254a82` (3.0.2). Matching traces check
simulation behavior. Measure input latency, resource use and device support
on each host separately.

## Boundaries

| Area | Shared contract | Host responsibility |
| --- | --- | --- |
| Simulation | `shared_core.js`, `game_core.cjs`, `physics.js` and `rand.js` own state, effect order and random draws. | Supply the clock and inputs. Never drive simulation speed from the display refresh rate. |
| Input | `input_actions.cjs` and `input_frame.cjs` separate held directions from pending presses. | Track device ownership, cancel on disconnect or lost focus and reset at menu boundaries. The desktop pointer path targets menus only. |
| Presentation | Reuse state, locale keys and ordered effects. Keep the 432 × 304 logical area proportional. | The Web uses Pixi and DOM menus. Linux uses SDL, SDL_ttf and AccessKit. Android draws the court with SDL3 and uses native Android menus. |
| Preferences | Reuse validation and defaults from the settings modules. | Keep browser storage and Linux paths stable. Isolate the Electron importer, LevelDB, child processes and desktop URL opener from other hosts. |
| Assets and audio | Retain logical resource names and bounded audio queues. | Desktop file paths and libpng/mpg123 linkage need an explicit alternative or validation for packaged assets. Test seek, audio focus and device recreation. |

The Linux loop skips presentation when minimized while an active match
continues. A static pause waits for events. Web visibility suspends the
ticker. Android pauses on focus loss and clears pending input. See the
[Android checks](../android/probe/README.md#touch-checks) for the
Node and QuickJS comparison and device tests. Do not change
desktop behavior to approximate a mobile lifecycle.

## Repeatable checks

Use Node 22.12.0 with the locked dependencies. Run in a clean checkout.

```sh
npm ci
node --test test/input_trace.test.cjs
npm run quality:check
```

The browser smoke test uses `/usr/bin/google-chrome` by default. If absent,
the inventory still runs and the browser step reports a skip. Set
`PV_CHROME_PATH` to an existing Chrome or Chromium executable to require
the browser check. An invalid explicit path must fail. The test warms the
cache online, disconnects the origin, checks all six locales and verifies
deferred and accepted updates. Fetching audio bytes does not test speakers.

For a runtime comparison, use the `core-parity` job in
[release candidate readiness](../.github/workflows/release-candidate-readiness.yml).
It builds `core_parity_runner.js` once via `webpack.core-parity.js`, verifies
the QuickJS source archive, compares Node and QuickJS output byte for byte
and checks the [accepted digest](v3-shared-core.md). Run just those steps
locally when a full candidate build is unnecessary. Preserve the trailing
newline. A mismatch requires comparing the first divergent checkpoint,
ordered effects and RNG consumption before changing any expectation.

The input tests exercise the actual shared core with both players under
human control. A released direction alone is absent at the next sample.
A direction that overlapped a hit survives for one eligible round sample.
A separate jump action on a new host therefore needs explicit handling.
Slow motion targets five advances per second. At 20, 25 and 30 Hz the
intervals are four, five and six ticks respectively. Skipped ticks emit no
effects. Resetting one player's actions must leave the other player's
pending chord intact. Pausing freezes the sampling clock. The host is
responsible for dropping stale actions.

For desktop measurements follow [idle and resume checks](v3-manual-qa.md#idle-and-resume-checks).
Collect process CPU and memory separately from loop counters. Before
any new packaging work, review [resource provenance](resource-provenance.md).

# Pulse Lab

Standalone Android runtime experiment. The two pads feed a local QuickJS
function that counts rising edges. SDL3 owns the surface and event loop.
The default target contains no game assets or rules. Neither variant
requires network permissions or production signing settings. Each probe
has a separate application ID and version.

## Build an unsigned test APK

Use Linux, JDK 17, Gradle 8.13 and an Android SDK with platform 36,
Build Tools 36.0.0, NDK 28.2.13676358 and CMake 3.31.6. Set
`ANDROID_HOME` to that SDK. From this directory run

```sh
bash prepare.sh
gradle assembleDebug
bash verify.sh build/outputs/apk/debug/RuntimeProbe-debug-unsigned.apk
```

Preparation checks the SDL and QuickJS source hashes and stages their
notices under the ignored dependency directory. Once the dependencies
and Gradle artifacts are cached, the build also works with
`gradle --offline assembleDebug`. Keep the source archives and Android
toolchain outside Git. Only sign this package with a disposable test key.
After signing, run `bash verify.sh <signed-apk>` again and use
`apksigner verify --verbose <signed-apk>`. Each new test certificate
creates a separate update lineage. Use a disposable installation.

The package check inspects permissions, application ID, SDK levels,
asset inventory, native architectures, ZIP offsets and ELF load alignment.
Run `QJS=/path/to/qjs bash test/check.sh` with Node and QuickJS 2026-06-04
to compare contact sequences including overlapping and simultaneous edges.

## Device checks

1. With the device disconnected, open Pulse Lab. Expect 0000 and pads A
   and B. Tap each once for 0002. A short tone tests Android audio focus
   on first contact when sound is available. Silence must not block input.
2. Hold A, add B, release A and then B. Expect two new contacts and two
   distinct highlights, with no repeat while held. A finger stays assigned
   to its initial pad. Try A and B on a keyboard as separate input sources.
3. Press Back to pause. Tap once to resume without incrementing. Use Home
   during contact and return. Expect cleared pads, the same count and a
   paused surface. Back while paused exits. A fresh process starts at zero.
4. Rotate, resize and interrupt audio. Check the safe bounds and legibility.
   Compare physical arm64 and x86_64 emulator results. Record page size
   with `adb shell getconf PAGE_SIZE`. Alignment alone does not establish
   operation on a 16 KB system.

This is an event-driven surface. The count is kept only in memory. It
does not benchmark continuous rendering, music streaming or gameplay
latency. Debug logs contain the count, input mask and pause state.

## Pulse Rally (optional touch practice)

Use the same toolchain and prepared dependencies, plus the locked Node
dependencies at the repository root. From android/probe, rebuild the JS
asset before each comparison build. The default build remains Pulse Lab.

```sh
QJS=/path/to/qjs bash touch/check.sh
gradle -PtouchLab assembleDebug
bash verify.sh build/outputs/apk/debug/RuntimeProbe-debug-unsigned.apk touch
```

Sign only with a disposable test key and verify the signed APK with
the same touch argument and apksigner. The .rally10 suffix keeps previous
probes installed independently. Rebuild the asset after cleaning or
changing JavaScript. The check runs the deterministic practice scenarios
and compares the bundled touch traces on Node and QuickJS.

Pulse Rally uses two original robots and a separate movement model.
The Match, Two players and Practice modes adapt this model to the shared GameCore and
stepWithActionStates. Match uses the common scorekeeper, round transitions
and slow motion with a five-point limit. The host draws only the compact
robot view. It does not ship the product physics, graphics, voices or
music. Do not use this exercise to certify product physics or latency.

## Play and settings

- Match starts with the turquoise robot. Move under the descending ball.
  Hit temporarily extends reach and speeds up the return. First to five wins.
- Gold retains the independent drill. A landing on the moving gold strip
  earns two points. Practice resets after a landing without scoring.
- Tap the mode row before starting. During a match this row ends the
  match and returns to the mode selector. Rematch resets the scores.
- Layout A jumps with the top of the directional pad. Layout B adds a
  separate Jump button with slide transfer to Hit. The audio row toggles
  short Android tones on returns, power hits and points. The activity
  requests temporary audio focus and releases it after playback or pause.
- Mode, layout, touch settings, mute and language are stored in private preferences.
  Process recreation opens the menu. Live scores are intentionally transient.
- Pause via the upper right control or Back. Back closes touch settings first, then exits from the pause menu.
  Focus loss, rotation, controller removal and touch cancellation pause
  play and clear input. Resume explicitly.

## One device check

In Practice, spend about 30 seconds on layout A. Pause, switch the jump
row to B and play for another 30 seconds. Pause and select Test sound &
performance. The check is also available before starting. It leaves the
match paused and never changes the system volume.

- Opening the panel requests the same double tone used by a power hit
  unless sound is disabled or media volume is zero. Use Play test tone
  to repeat and refresh the media level. A successful request means
  Android accepted playback. Only the listener can confirm audibility.
- Gamepads counts the SDL slots in use (zero to two). Check a controller
  only if one is available. With TalkBack, check the button labels,
  results and Back navigation.
- Each layout shows intervals longer than 60 ms divided by all sampled
  intervals between simulation starts. At 25 steps per second the target
  interval is 40 ms. A dash means no intervals were collected yet.
  Counts cover this running session across modes and exclude pauses
  and input resets. These are neither display FPS nor input latency.
- A screenshot of this panel and a note about sound and preferred
  layout are enough. All counters stay in memory. No report is sent.

## Practice

Five opening drops cycle from the center to alternating sides. Watch the
turquoise timer below the drop. The top line shows the current chain of
human returns (x) and session best (^). CPU contacts never increase
either count. A power hit counts as one return and one power hit.
Pause for totals or select Repeat serve to reset the current drop and
clear movement without losing the session best or totals. Ending practice
and starting a new session clears the statistics. Nothing is uploaded.

A fresh jump press in the last two simulation steps before landing
can trigger one jump on landing. Holding the button never auto-repeats.
Pause, input cancellation and serve resets clear queued jumps.

## Touch controls

Open Touch controls from the start or pause menu. Switch the directional
pad between hands without reversing its directions. Choose standard or
large controls and 100% or 70% opacity. Large portrait layout B stacks
the two action buttons to leave room for both thumbs. Reset controls
restores the left pad, standard size and full opacity. It preserves
the A/B layout, language, mode, sound and current score.

## Language and accessibility

The language row cycles English, Argentine Spanish, Catalan, Korean,
Japanese and Chinese. The first launch follows the device language when
supported, otherwise English. The Android menu uses native buttons,
system fonts, scrollable content, scalable text and a live heading.
The pause button exposes the score to accessibility services. Gameplay
on the SDL surface still requires visual tracking and manual timing.
A TalkBack user session is needed before claiming full accessibility.

## Local controls

Select Two players for local play to five. Left uses touch or the second
connected SDL gamepad. Right uses the first gamepad or keyboard. Connect
a controller or keyboard before starting. There is no CPU fallback in
this mode. Removal pauses play and clears both players. Reconnection
fills the first vacant slot without moving the remaining controller.

Use the D-pad or left stick, south for jump, west or east for hit and
Start to pause or resume. Stick activation and release thresholds are
separate for each device. The keyboard, each stick, each D-pad and
alternate hit buttons retain independent holds. Releasing one source
cannot cancel another source holding the same action. Directions select a menu row and a face
button activates it. Keyboard controls are arrows, Space to jump,
Z or Enter to hit, and P to pause or resume.

## Rendering and checks

The skyline uses a 432 by 304 target texture rebuilt on renderer resets.
Direct drawing remains available when a target cannot be used. Only
changed menu, score and preference state is sent to the Android panel.
No simulation ticks are scheduled while paused.

With a C11 compiler (CC or cc), run touch/check.sh to exercise overlapping
bindings, scoring, both serve sides, practice,
local input isolation, reset, short presses and bonus scoring. Node and
QuickJS compare bundled match traces. Physical QA still needs real
controller connect/disconnect, accessibility and audio output checks.

## Simulation benchmark

After running the touch checks, append the benchmark to the same bundle
used by the APK. Run with the same QuickJS build on both revisions.

```sh
cat build/touchAssets/touch.js touch/benchmark.js > build/benchmark.js
qjs build/benchmark.js
```

The first number is a checksum of selected match state and effects.
The second is elapsed milliseconds for 25,000 touch-only steps after
3,000 warmup steps. Alternate run order and compare medians only when
checksums agree. This excludes SDL, rendering, Android and physical input.

## Launcher artwork

The touch debug build stages the same 192 px PNG as the native AppImage.
Android applies its launcher mask to an inset foreground over matching
green. The plain runtime probe keeps its default icon. This change covers
the launcher only. The two-robot exercise remains a separate test scene.

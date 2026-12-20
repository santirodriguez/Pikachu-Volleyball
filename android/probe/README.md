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
the same touch argument and apksigner. The .rally5 suffix keeps previous
probes installed independently. Rebuild the asset after cleaning or
changing JavaScript. The check runs the deterministic practice scenarios
and compares the bundled touch traces on Node and QuickJS.

Pulse Rally uses two original robots and a separate movement model.
The Match and Practice modes adapt this model to the shared GameCore and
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
- Mode, layout and mute are stored together in private preferences.
  Process recreation opens the menu. Live scores are intentionally transient.
- Pause via the upper right control or Back. Back exits when paused.
  Focus loss, rotation, controller removal and touch cancellation pause
  play and clear input. Resume explicitly.

## Other inputs

One SDL gamepad controls the left robot. Use the D-pad or left stick,
south for jump, west or east for hit and Start to pause or resume.
The stick has separate activation and release thresholds. Use directions
to select a menu row and a face button to activate it. On a keyboard,
use arrows, Space to jump, Z or Enter to hit, and P to pause or resume.
Key repeats are ignored. These are single-player controls. A second
human player, localized menus and screen reader navigation are pending.

The check script tests score limits, round transitions, both serve sides,
practice resets, input cancellation, quick presses and bonus scoring.
Node and QuickJS compare the bundled match traces. Device QA still needs
real controller connect/disconnect and audible output checks.

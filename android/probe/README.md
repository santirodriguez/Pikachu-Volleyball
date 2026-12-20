# Pulse Lab

Standalone Android runtime experiment. The two pads feed a local QuickJS
function that counts rising edges. SDL3 owns the surface and event loop.
There are no game assets, game rules, network permissions or production
signing settings here. The probe has its own application ID and version.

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

## Touch comparison (optional)

Use the same toolchain and prepared dependencies, plus the locked Node
dependencies at the repository root. From android/probe, rebuild the JS
asset before each comparison build. The default build remains Pulse Lab.

```sh
QJS=/path/to/qjs bash touch/check.sh
gradle -PtouchLab assembleDebug
bash verify.sh build/outputs/apk/debug/RuntimeProbe-debug-unsigned.apk touch
```

Sign only with a disposable test key and verify the signed APK with
the same touch argument and apksigner. The separate package suffix
.touch allows comparison without replacing the initial probe.

The top button shows the current layout followed by the alternative.
Switching clears counters and contacts. A uses an eight-way left pad
with jump on up. B separates jump from movement and supports a slide
from Jump to Hit. Compare diagonal jumps, jump plus hit, quick reversals
and down plus hit. The counters report sampled jumps and hits, not raw
finger contacts or successful in-game moves. Back pauses, a fresh tap
resumes and a second Back while paused exits. Rotation or cancellation
clears both controls. The short contact tone is independent of the counters.

This is a neutral input fixture. It samples on demand at up to 25 Hz
using the shared frame converter, without running a match. Call reset on
cancellation, focus loss or transition before reusing a TouchActions
instance. Pass stable IDs and pad coordinates normalized to half extents.
In a match use stepWithActionStates to avoid consuming taps on skipped
ticks. The app does not select a final layout or measure physical latency.

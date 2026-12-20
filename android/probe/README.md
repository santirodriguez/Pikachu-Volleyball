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
the same touch argument and apksigner. The .rally suffix keeps previous
probes installed independently. Rebuild the asset after cleaning or
changing JavaScript. The check runs the deterministic practice scenarios
and compares the bundled touch traces on Node and QuickJS.

Pulse Rally is an original control exercise with two floating robots.
It has its own scoring and motion to exercise the input adapter in
context. It is isolated from production builds. Do not use its timing,
bot behavior or scoring as a reference for simulation parity.

- First to five wins. Return a descending ball by positioning the
  turquoise robot under it. Hit extends reach briefly and speeds the return.
  A moving gold strip on the opposite floor awards two points.
- Switch layouts with the blue button at the start or during pause.
  A uses the pad for jumping. B supports sliding from Jump to Hit.
  Layout selection lasts for the current session.
- Pause via the top right button or Back. Back exits from pause.
  Focus loss, rotation and cancellation clear input. Resume explicitly.
  Rematch clears scores and keeps the layout. Audio is the probe's
  contact tone only.

For the host integration, pass stable IDs and normalize coordinates
relative to pad half extents. Reset contacts on cancellation or focus loss.
The drill samples the shared frame converter directly. Production hosts
must use stepWithActionStates to preserve pending taps on skipped ticks.

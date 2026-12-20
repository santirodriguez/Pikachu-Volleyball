# Linux screenshots

[Match](native-gameplay.png) · [Pause menu](native-menu.png) · [Restart confirmation](native-confirmation.png)

![Restart confirmation with Cancel selected](native-confirmation.png)

## Capture source

All three frames came from the same 3.0.2 Linux x86_64 AppImage.
[Build A](https://github.com/santirodriguez/Pikachu-Volleyball/actions/runs/50640472018/artifacts/17372201716)
used [commit c09e421](https://github.com/santirodriguez/Pikachu-Volleyball/commit/c09e4216926338e6020d877190b2567ee3dc6740).

AppImage SHA-256

`a33f66d03c608b5940852030ffb457d36e194df475f2ec958b28453a7494d503`

## Capture method

Run the extracted AppRun with SDL dummy video and audio drivers and software
rendering. Use a fresh, disposable `PV_NATIVE_PREFS_DIR` for each run.
The self-test writes settings that can affect subsequent runs.

- **Match.** Send Enter during the intro to start solo play on the right.
  Read the renderer immediately before presentation during the first rally.
  The ball position can vary between runs.
- **Menu and dialog.** Run `--self-test` with `PV_NATIVE_MENU_FRAMEBUFFER_PATH`
  and `PV_NATIVE_MENU_MODAL_FRAMEBUFFER_PATH` set to separate BMP paths.
  The self-test opens the English dark theme and selects Cancel by default.

Encode each 1024 × 720 frame as RGB PNG without scaling or retouching.
For device audio, window management and screen readers, see the
[manual checks](../v3-manual-qa.md).

# Native screenshots

[Pause menu](native-menu.png) and [restart confirmation](native-confirmation.png)
show the Linux interface in English with the dark theme. Cancel has initial focus.

![Restart confirmation](native-confirmation.png)

## Menu captures

The native host came from [build A](https://github.com/santirodriguez/Pikachu-Volleyball/actions/runs/49161104272)
at `391720b19a0d3bc41adc21df889182bc25f3b1b4`, artifact `16695512742`.
The AppImage SHA-256 was `a6f68f6b5c44b620ecfe8993e9d39b40dd6124f1ccea2625867607cfccd14b3d`.

Run the extracted AppRun with `--self-test`, isolated preferences, SDL dummy
video and audio drivers and software rendering. Set `PV_NATIVE_MENU_FRAMEBUFFER_PATH`
and `PV_NATIVE_MENU_MODAL_FRAMEBUFFER_PATH` to separate BMP paths. Encode the
1024×720 frames as RGB PNG without changing the pixels.

## Gameplay capture

The [match](native-gameplay.png) retains the earlier court capture from
[build 36367290415](https://github.com/santirodriguez/Pikachu-Volleyball/actions/runs/36367290415),
source `440a5a64d241e826776c52af603e4ef3150567e5`, artifact `10947293861`.
The extracted host used the 3.0.1 candidate bundle. Synthetic SDL key events
advanced through the intro and mode selection to a real match.

| Component | SHA-256 |
|---|---|
| Gameplay host | `bda96e99b401b1d4d7e0543786b45eb50a172e827d68110502e05b4a95d5c0ca` |
| Gameplay bundle | `282718d6e4fde747298fd97530b7fc518a9838a8e021ac87995a5e4767a745be` |

These software-rendered frames document the interface. Device audio, window
management and screen readers require [separate checks](../v3-manual-qa.md).

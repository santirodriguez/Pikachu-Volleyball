<p align="center">
  <img src="src/resources/assets/images/IDI_PIKAICON-1_gap_filled_192.png" width="96" alt="Pikachu Volleyball icon">
</p>

<h1 align="center">Pikachu Volleyball for Linux</h1>

<p align="center">
  <strong>Play the beach-volleyball classic on Linux, Android or the web.</strong>
</p>

<p align="center">
  Fast to launch. Easy to learn. Suspiciously hard to stop playing.
</p>

<p align="center">
  <a href="https://github.com/santirodriguez/pikachu-volleyball/releases"><img alt="Linux AppImage" src="https://img.shields.io/badge/Linux-AppImage-F7C948?style=for-the-badge&logo=linux&logoColor=111827"></a>
  <a href="#android-apk"><img alt="Android APK" src="https://img.shields.io/badge/Android-APK-24734B?style=for-the-badge&logo=android&logoColor=white"></a>
  <img alt="Source version 3.1.0" src="https://img.shields.io/badge/Version-3.1.0-E63946?style=for-the-badge">
  <img alt="Six languages" src="https://img.shields.io/badge/Languages-6-4EA8DE?style=for-the-badge">
</p>

<p align="center">
  <a href="#download">Download</a> ·
  <a href="#whats-inside">What’s inside</a> ·
  <a href="#controls">Controls</a> ·
  <a href="#credits">Credits</a>
</p>

<p align="center">
  <strong><a href="https://github.com/santirodriguez/Pikachu-Volleyball/releases/latest">View the latest published release</a></strong>
</p>

<p align="center">
  <img src="docs/screenshots/native-gameplay.png" alt="A match in the native Linux edition" width="760">
  <img src="docs/screenshots/native-menu.png" alt="Pause menu with a pixel-art sunset and P / Esc shortcuts" width="760">
</p>

[How we captured the game, pause menu and restart dialog](docs/screenshots/README.md)

## A small game with a long memory

When I was a kid, simple, joyful games like this one became part of my way into the Pokémon world: colorful, welcoming and endlessly replayable.

This edition is simply my way of looking after a game I remember fondly. The original feel stays at the center, while the interface, controls and Linux desktop experience receive the care they deserve.

> Some childhood games are always worth one more match.

## What’s inside

| | |
|---|---|
| **A native Linux edition** | A compact SDL3 + QuickJS AppImage with a focused desktop experience. |
| **Android** | Solo play against the computer, Gold and free practice with touch, keyboard or gamepad. |
| **Linux and Web menus** | Pause, restart, match settings, audio, graphics, language and About in one place. |
| **Editable controls** | On Linux and the web, remap both players, detect conflicts and restore defaults whenever needed. |
| **Six languages** | English, Español, Català, 한국어, 日本語 and 中文. |
| **Offline play** | Once the browser has cached the game, you can reopen any of the six languages offline. Choose when to apply an update. |
| **Classic gameplay protected** | Physics, AI, scoring and timing remain faithful to the reverse-engineered implementation. |

## Download

This source tree targets [3.1.0](docs/releases/v3.1.0.md). Check the assets on
[GitHub Releases](https://github.com/santirodriguez/Pikachu-Volleyball/releases)
for published builds. Use checksums from the same release as your download.

### Android APK

Look for the signed `.apk` and its matching `.apk.sha256`. If the release
only lists an AppImage, there is no Android download for that release.
The game runs offline on Android 8.0 or newer with a 64-bit ARM or x86 system.
Preview installations keep their own settings and can stay installed.

[English](docs/releases/v3.1.0.md#english) · [Español](docs/releases/v3.1.0.md#español) · [Català](docs/releases/v3.1.0.md#català) · [한국어](docs/releases/v3.1.0.md#한국어) · [日本語](docs/releases/v3.1.0.md#日本語) · [中文](docs/releases/v3.1.0.md#中文)

### Linux AppImage

1. Open [GitHub Releases](https://github.com/santirodriguez/pikachu-volleyball/releases).
2. Download the latest `.AppImage` for `x86_64` and `SHA256SUMS.txt`.
3. Verify the checksum, allow the AppImage to run as a program and open it.

## Controls

### Android

Tap **Play** for a match on the right against the computer. The default
target is 15 points. Open **Free practice** to train without a score.

- **Move and jump.** Rest your thumb near the center of the pad and slide
  it in a circle to change direction, or tap an arrow directly. In layout A,
  slide up to jump or diagonally up to jump while moving.
- **Get ready for the serve.** Hold a direction during **Ready** to move
  as soon as the point starts. Release to cancel or slide to change direction.
  In layout B, hold the separate jump button to jump at the start.
- **Spike.** Tap ⚡ in the air. A tap during the countdown does not carry over.
- **Adjust the controls.** Press Back to pause. Open **Touch controls** to
  change the pad side, size, opacity or sensitivity. Pausing clears held inputs.

### Linux and Web

These are the defaults. Player controls can be changed from the in-game **Controls** menu.

| Action | Player 1 | Player 2 |
|---|---|---|
| Move left / right | `D` / `G` | `←` / `→` |
| Jump | `R` | `↑` |
| Move down | `V` | `↓` |
| Down-right shortcut | `F` | — |
| Power Hit | `Z` or `Left Shift` | `Enter` or `Right Control` |
| Pause menu | P or Esc | P or Esc |
| Practice ball reset | `B` | `B` |

Press Enter once during the intro to play on the right against the computer.
Hold ↓ and press Enter to play together on one keyboard. You can also wait
for the menu and select a solo match with Z to play on the left.
Jump and press Power Hit to spike, or
combine a horizontal direction with Power Hit on the ground to dive.

The keypad Enter key also works for Player 2 unless you assign it elsewhere
or replace Enter. You can restore either player's defaults in Controls.
Press P or Esc to pause and resume. Esc also backs out of a submenu or cancels
a dialog. In menus, Shift+Tab moves backward and Enter confirms. Left Shift
remains a Power Hit key during play. Music pauses with the match and picks up where it stopped.

On Linux, changing the language keeps the score and position. English is the
default on first launch. In About, you can open a link in your browser or copy
its address.

## Web / PWA

The same classic game is also available as a static browser build. Run it with
`npm run start`, or serve the production `dist/` output after `npm run build:web`.
Choose `/en/`, `/es-ar/`, `/ca/`, `/ko/`, `/ja/` or `/zh/`. On HTTPS (or localhost),
supported browsers can install the PWA and cache the game for offline play after
an initial online load. Browser installation and audio behavior depend on the
browser; the Linux AppImage remains the primary desktop download.

## Credits

**Pikachu Volleyball (1997)** was created by SACHI SOFT / SAWAYAKAN Programmers and Satoshi Takenouchi. Thank you for making the wonderfully simple classic that started everything.

The browser foundation comes from [Kyutae Lee’s JavaScript reverse-engineering reimplementation](https://github.com/gorisanson/pikachu-volleyball). This edition would not exist without that careful work.

The Linux and Android editions, integrated interface, controls and localization are maintained by [Santiago Rodríguez](https://santiagorodriguez.com).

<details>
<summary><strong>Development and packaging</strong></summary>

### Requirements

- Node.js `22.12.0`
- npm

For Android, follow the [APK build and verification guide](android/probe/README.md).
For the Linux toolchain, see the [build environment](.github/workflows/release-candidate-readiness.yml).

### Common commands

```bash
npm ci
npm run start
npm run quality:check
npm run build:desktop:linux
```

- `npm run start` launches the development web server.
- `npm run quality:check` runs lint, unit tests, the production web build and a precache inventory check. With Google Chrome installed at `/usr/bin/google-chrome`, it also tests offline launch and updates on a temporary loopback server.
- The Web build includes `third-party-notices.txt` alongside the generated bundle licenses. Each language’s update history links to the notices, including offline.
- `npm run build:desktop:linux` builds the SDL3 + QuickJS Linux AppImage with the repository-owned native toolchain.

### Extension and release guides

- [Game presentation and graphical extension guide](docs/game-presentation-extension-guide.md)
- [Control binding extension guide](docs/control-binding-extension-guide.md)
- [v3 manual AppImage QA checklist](docs/v3-manual-qa.md)
- [v3 release-readiness evidence](docs/v3-release-readiness.md)

The project keeps simulation, input, presentation and desktop integration separated so future visual work does not accidentally rewrite the game itself. The supported desktop runtime is SDL3 + QuickJS; the legacy Electron preference importer exists only to migrate existing 2.1 user settings.

</details>

---

<p align="center">
  Unofficial fan project. Not affiliated with or endorsed by the Pokémon rights holders.
</p>

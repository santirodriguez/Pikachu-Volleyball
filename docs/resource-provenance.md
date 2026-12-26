# Resource provenance

Inventory at `e254a82` (3.0.2). The revisions below are the earliest
observed entries for the tracked paths, following renames. They identify
where to investigate authorship and permissions. An import, a generated
variant or a screenshot alone does not document redistribution rights.

## Project material

The [credits](../README.md#credits) identify the original game and
Kyutae Lee's JavaScript reimplementation. The package declares
`UNLICENSED` and `private: true`. The latter controls npm publication.
No project-wide license grant was located in this tree. Verify the scope
of any separate grants with their holders before redistributing material
through an additional channel.

Paths under `images/` and `sounds/` are relative to `src/resources/assets/`.

| Material | History starting point | Evidence still needed |
| --- | --- | --- |
| Original title, characters and visual identity | README credits and disclaimer | Authorization for names, designs, store listings and promotional uses |
| JavaScript and subsequent contributions | `f84ab86` for physics, `3c1c4ae` for package licensing metadata | Upstream terms and contributor permissions covering modification and redistribution |
| `images/sprite_sheet.png` and matching JSON | `c7ed47c` | Source art and atlas rights |
| Four `images/IDI_PIKAICON*` images | `c7c26e2`, resized variants `d2e1bee` | Original icon and derivative rights |
| `images/controls.png`, `controls_ko.png` | `59798db`, `6658119` | Illustration and localized content permissions |
| `images/screenshot.png` and three native captures in `docs/screenshots/` | `80fa4bb`, `40bd2c9` | Permission for depicted material and promotional reuse |
| `images/language-flags.png`, `menu-sunset.png` | `e254a82` | Source files, creator and reuse terms |
| Seven `sounds/WAVE140_1.wav` through `WAVE146_1.wav` clips | `9f1fa78` | Voice, effects and recording permissions |
| `sounds/bgm.mp3` | `e49e11c` | Composition and recording permissions |
| Menu strings, localized pages and startup messages | `5ad01bd` for integrated menu strings, per-file history for other text | Translation sources and contribution terms across all six locales |

To reproduce an entry, run `git log --follow --oneline e254a82 -- path/to/file`
in a full checkout. The relocation in `6658119` moved many pre-existing
files from `src/assets/` to `src/resources/assets/`. A shallow checkout
or a path-only search can hide earlier imports.

## Android 3.1.0

The Android build reuses the sprite sheet, launcher art, sunset, music and
seven sound clips listed above. The title sequence is generated from the
shared renderer. See the [build configuration](../android/probe/build.gradle)
and [package verifier](../android/probe/verify.sh). The APK includes the
SDL and QuickJS notices. It uses system fonts. The Linux font and library
inventory does not describe the APK. Include public Actions artifacts in
the distribution review even when their retention period is short.

## Dependencies and packaging

- Inspect `package-lock.json` and the actual Web bundle for Pixi, Workbox
  and their transitive dependencies. Distinguish build tools from shipped
  code and retain applicable notices.
- [Toolchain inputs](../scripts/build-native-toolchain.sh) pin SDL 3.4.16,
  SDL_ttf 3.2.2, QuickJS 2026-06-04, Inter 4.1 and Unifont 17.0.04.
  [Linux packaging](../scripts/build-native-appimage.sh) installs runtime
  notices, font material and the AccessKit and LevelDB license files.
  Check the complete font terms for any new embedding or subsetting.
- Review actual linked libraries including libpng, mpg123 and their
  transitive dependencies per artifact. A Linux runtime inventory cannot
  establish the contents or linkage obligations of a different build.

Before including an item in a new distribution, record the exact source,
author or rights holder, license or permission, permitted modifications
and channels, required notices and evidence location. Keep private grants
outside the public repository. Leave unresolved material out of technical
prototypes and use independently created fixtures. Changing the title
alone cannot resolve the remaining entries.

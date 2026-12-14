'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');

const settingsModule = require('../src/resources/js/settings_store.cjs');
const controlsModule = require('../src/resources/js/control_bindings.cjs');
const inputModule = require('../src/resources/js/input_actions.cjs');
const menuModule = require('../src/resources/js/menu_logic.cjs');
const presentationModule = require('../src/resources/js/game_presentation.cjs');
const presentationMathModule = require('../src/resources/js/presentation_math.cjs');

const ROOT = path.resolve(__dirname, '..');

function read(relativePath) {
  return fs.readFileSync(path.join(ROOT, relativePath), 'utf8');
}

test('native parity freezes application setting values and defaults', () => {
  assert.deepEqual(settingsModule.DEFAULT_SETTINGS, {
    graphic: 'sharp',
    bgm: 'on',
    sfx: 'stereo',
    speed: 'medium',
    winningScore: '15',
  });
  assert.deepEqual(settingsModule.VALID_VALUES.graphic, ['sharp', 'soft']);
  assert.deepEqual(settingsModule.VALID_VALUES.bgm, ['on', 'off']);
  assert.deepEqual(settingsModule.VALID_VALUES.sfx, ['stereo', 'mono', 'off']);
  assert.deepEqual(settingsModule.VALID_VALUES.speed, ['slow', 'medium', 'fast']);
  assert.deepEqual(settingsModule.VALID_VALUES.winningScore, ['5', '10', '15']);
  assert.deepEqual(settingsModule.VALID_VALUES.colorScheme, ['light', 'dark']);
});

test('native parity freezes control schema and recovery keys', () => {
  assert.equal(controlsModule.CONTROL_BINDING_VERSION, 1);
  assert.equal(controlsModule.CONTROL_BINDING_STORAGE_KEY, 'pv-control-bindings-v1');
  assert.deepEqual(controlsModule.RESERVED_CONTROL_CODES, [
    'Escape',
    'KeyP',
    'KeyB',
  ]);
  assert.deepEqual(controlsModule.DEFAULT_CONTROL_BINDINGS, {
    'p1.left': 'KeyD',
    'p1.right': 'KeyG',
    'p1.up': 'KeyR',
    'p1.down': 'KeyV',
    'p1.downRight': 'KeyF',
    'p1.powerPrimary': 'KeyZ',
    'p1.powerAlternate': 'ShiftLeft',
    'p2.left': 'ArrowLeft',
    'p2.right': 'ArrowRight',
    'p2.up': 'ArrowUp',
    'p2.down': 'ArrowDown',
    'p2.powerPrimary': 'Enter',
    'p2.powerAlternate': 'ControlRight',
  });
});

test('native parity freezes semantic actions and power-hit alternates', () => {
  assert.equal(inputModule.INPUT_ACTIONS.PAUSE, 'pause');
  assert.equal(inputModule.INPUT_ACTIONS.PRACTICE_RESET, 'practiceReset');
  assert.equal(inputModule.GLOBAL_PAUSE_KEY, 'KeyP');
  assert.deepEqual(inputModule.getPowerHitKeyCodes('KeyZ'), [
    'KeyZ',
    'ShiftLeft',
  ]);
  assert.deepEqual(inputModule.getPowerHitKeyCodes('Enter'), [
    'Enter',
    'ControlRight',
  ]);
});

test('native parity freezes menu confirm keys and locale normalization', () => {
  assert.deepEqual(menuModule.SUPPORTED_LOCALES, ['en', 'es-ar', 'ca', 'ko', 'ja', 'zh']);
  assert.deepEqual(menuModule.MENU_CONFIRM_KEYS, [
    'Enter',
    'NumpadEnter',
    'KeyZ',
    'ShiftLeft',
    'ControlRight',
  ]);
  assert.equal(menuModule.wrapIndex(-1, 5), 4);
  assert.equal(menuModule.normalizeLocale('es-AR'), 'es-ar');
  assert.equal(menuModule.normalizeLocale('ko-KR'), 'ko');
  assert.equal(menuModule.normalizeLocale('zh-CN'), 'zh');
  assert.equal(menuModule.normalizeLocale('unknown'), 'en');
});

test('native parity freezes detached presentation snapshot ownership', () => {
  const physics = {
    player1: {
      x: 10,
      y: 20,
      state: 3,
      frameNumber: 1,
      divingDirection: -1,
    },
    player2: {
      x: 400,
      y: 30,
      state: 5,
      frameNumber: 2,
      divingDirection: 1,
    },
    ball: {
      x: 200,
      y: 100,
      rotation: 4,
      punchEffectRadius: 12,
      punchEffectX: 205,
      punchEffectY: 110,
      isPowerHit: true,
      previousX: 195,
      previousY: 98,
      previousPreviousX: 190,
      previousPreviousY: 96,
    },
  };

  const radius = presentationModule.advancePunchEffect(physics.ball);
  assert.equal(radius, 12);
  assert.equal(physics.ball.punchEffectRadius, 10);

  assert.deepEqual(
    presentationModule.createGamePresentationState(physics, {
      punchEffectRadius: radius,
    }),
    {
      player1: {
        x: 10,
        y: 20,
        state: 3,
        frameNumber: 1,
        divingDirection: -1,
      },
      player2: {
        x: 400,
        y: 30,
        state: 5,
        frameNumber: 2,
        divingDirection: 1,
      },
      ball: {
        x: 200,
        y: 100,
        rotation: 4,
        punchEffectRadius: 12,
        punchEffectX: 205,
        punchEffectY: 110,
        isPowerHit: true,
        previousX: 195,
        previousY: 98,
        previousPreviousX: 190,
        previousPreviousY: 96,
      },
    }
  );
});

test('native parity freezes accepted audio constants', () => {
  const source = read('src/resources/js/audio.js');
  assert.match(source, /properBGMVolume = 0\.2;/);
  assert.match(source, /properSFXVolume = 0\.35;/);
  assert.match(source, /new filters\.StereoFilter\(-0\.75\)/);
  assert.match(source, /new filters\.StereoFilter\(0\.75\)/);
});

test('native parity freezes extracted shared presentation formulas', () => {
  assert.deepEqual(presentationMathModule.FIGHT_SIZE_SEQUENCE, [
    20,
    22,
    25,
    27,
    30,
    27,
    25,
    22,
    20,
  ]);
  assert.equal(presentationMathModule.stepIntroMarkAlpha(1, 0), 0.04);
  assert.equal(presentationMathModule.getPlayerScaleX(1, 3, -1), -1);
  assert.equal(presentationMathModule.getPlayerScaleX(2, 3, 1), 1);
  assert.deepEqual(
    presentationMathModule.getPunchLayout({
      punchEffectRadius: 20,
      punchEffectX: 200,
      punchEffectY: 272,
    }),
    {
      visible: true,
      x: 200,
      y: 272,
      width: 36,
      height: 36,
    }
  );
  assert.deepEqual(
    presentationMathModule.getGameEndLayout(50, 96, 24),
    {
      visible: true,
      x: 168,
      y: 50,
      width: 96,
      height: 24,
    }
  );

  const source = read('src/resources/js/view.js');
  assert.match(source, /this\.messages\.ready\.x = 176/);
  assert.match(source, /this\.messages\.ready\.y = 38/);
  assert.match(source, /getPlayerFrameIndex\(state, frameNumber\)/);
});


test('native menu reuses production locale/control policy and exact link allowlist', () => {
  const source = read('src/resources/js/native_menu_state.js');
  assert.match(source, /getIntegratedMenuStrings/);
  assert.match(source, /SUPPORTED_LOCALES/);
  assert.match(source, /CONTROL_BINDING_DEFINITIONS/);
  assert.match(source, /previewControlBinding/);
  assert.match(source, /https:\/\/santiagorodriguez\.com/);
  assert.match(
    source,
    /https:\/\/github\.com\/santirodriguez\/pikachu-volleyball/
  );
  assert.match(
    source,
    /https:\/\/github\.com\/gorisanson\/pikachu-volleyball/
  );
  assert.doesNotMatch(source, /child_process|exec\(|spawn\(|shell:/);
  assert.match(
    source,
    /return \{\s*\.\.\.meta,\s*nodeId,\s*id,\s*kind,\s*label,/s
  );
});

test('native app exposes one menu state to keyboard pointer accessibility and platform host', () => {
  const source = read('src/resources/js/native_app.js');
  assert.match(source, /createNativeMenuState/);
  assert.match(source, /handlePointer/);
  assert.match(source, /handleAccessibilityAction/);
  assert.match(source, /getMenuFrameJson/);
  assert.match(source, /drainPlatformCommands/);
  assert.match(source, /getAllowedExternalUrls/);
});




test('persisted control-code domain is representable by the native SDL bridge', () => {
  const hostSource = read('desktop/native/native_main.c');
  const generatedCode = /^(?:Key[A-Z]|Digit[0-9]|F(?:[1-9]|1[0-9]|2[0-4])|Numpad[0-9])$/;

  for (const code of controlsModule.SUPPORTED_CONTROL_CODES) {
    if (generatedCode.test(code)) continue;
    assert.equal(
      hostSource.includes(`return "${code}";`),
      true,
      `native scancode bridge must emit ${code}`
    );
  }
});
test('native host renders quick-rematch copy, interface themes and extended remaps', () => {
  const appSource = read('src/resources/js/native_app.js');
  const menuStateSource = read('src/resources/js/native_menu_state.js');
  const stringsSource = read('src/resources/js/integrated_menu_strings.js');
  const rendererSource = read('desktop/native/native_menu_renderer.c');
  const hostSource = read('desktop/native/native_main.c');

  assert.match(appSource, /quickRematchText/);
  assert.match(menuStateSource, /getQuickRematchHint/);
  assert.match(menuStateSource, /colorScheme:/);
  assert.match(stringsSource, /Press Power Hit for a quick rematch/);
  assert.match(rendererSource, /quickRematchVisible/);
  assert.match(rendererSource, /quickRematchText/);
  assert.match(rendererSource, /colorScheme/);
  assert.match(rendererSource, /menu_palette/);
  assert.match(hostSource, /SDL_SCANCODE_F24/);
  assert.match(hostSource, /SDL_SCANCODE_NONUSBACKSLASH/);
  assert.match(hostSource, /SDL_SCANCODE_KP_EQUALS/);
  assert.match(hostSource, /native_remap_scancode_coverage=PASS/);
});

test('native stabilization covers interactive audio, hyper-ball rendering, Escape and crisp menu text', () => {
  const hostSource = read('desktop/native/native_main.c');
  const audioHeader = read('desktop/native/native_audio.h');
  const audioSource = read('desktop/native/native_audio.c');
  const renderSource = read('src/resources/js/native_render_state.js');
  const menuRenderer = read('desktop/native/native_menu_renderer.c');
  const atlas = JSON.parse(
    read('src/resources/assets/images/sprite_sheet.json')
  );

  assert.match(hostSource, /step_runtime\(&state\)/);
  assert.match(hostSource, /native_escape_recovery=PASS/);
  assert.match(audioHeader, /bool backend_available;/);
  assert.match(
    audioSource,
    /SDL_OpenAudioDevice\(SDL_AUDIO_DEVICE_DEFAULT_PLAYBACK, NULL\)/
  );
  assert.match(audioSource, /SDL_ResumeAudioDevice\(audio->device\)/);
  assert.match(
    audioSource,
    /gameplay will continue muted/
  );

  assert.equal(atlas.frames['ball/ball_5.png'], undefined);
  assert.ok(atlas.frames['ball/ball_hyper.png']);
  assert.match(
    renderSource,
    /ball\.rotation === 5[\s\S]*TEXTURES\.BALL\('hyper'\)/
  );

  assert.match(
    menuRenderer,
    /SDL_LOGICAL_PRESENTATION_DISABLED/
  );
  assert.match(menuRenderer, /TTF_SetFontSize/);
  assert.match(menuRenderer, /product_name/);
  assert.match(menuRenderer, /117, 201, 238/);
  assert.match(menuRenderer, /247, 220, 82/);
  assert.match(menuRenderer, /189, 67, 56/);
});

test('native menu parity restores the colorful integrated-menu visual language', () => {
  const css = read('src/resources/integrated-menu.css');
  const renderer = read('desktop/native/native_menu_renderer.c');
  const host = read('desktop/native/native_main.c');
  const build = read('scripts/build-native-appimage.sh');

  assert.match(css, /#75c9ee/);
  assert.match(css, /#f4d44d/);
  assert.match(css, /#bd4338/);
  assert.match(renderer, /detail_panel = \{117, 201, 238, 255\}/);
  assert.match(renderer, /accent_yellow = \{244, 212, 77, 255\}/);
  assert.match(renderer, /accent_red = \{189, 67, 56, 255\}/);
  assert.match(renderer, /SDL_GetRenderLogicalPresentationRect/);
  assert.match(renderer, /SDL_LOGICAL_PRESENTATION_DISABLED/);
  assert.match(host, /native_menu_visual_parity=PASS/);
  assert.match(host, /PV_NATIVE_MENU_FRAMEBUFFER_PATH/);
  assert.match(build, /native-menu-framebuffer\.bmp/);
});

test('native menu polish uses a proportional primary font with Unicode fallback', () => {
  const toolchain = read('scripts/build-native-toolchain.sh');
  const packaging = read('scripts/build-native-appimage.sh');
  const header = read('desktop/native/native_menu_renderer.h');
  const renderer = read('desktop/native/native_menu_renderer.c');

  assert.match(toolchain, /INTER_VERSION="4\.1"/);
  assert.match(
    toolchain,
    /INTER_COMMIT="e3a3d4c57d5ecc01453a575621882a384c1995a3"/
  );
  assert.match(
    toolchain,
    /INTER_FONT_BLOB_SHA="4ab79e0102bbe0ffa1ed879b13e52ac8c6487833"/
  );
  assert.match(
    toolchain,
    /INTER_LICENSE_BLOB_SHA="9b2ca37b3ffc77391d8b2ebef4a974ef32bf46ea"/
  );
  assert.match(toolchain, /fetch_git_blob_verified/);
  assert.match(packaging, /fonts\/InterVariable\.ttf/);
  assert.match(packaging, /Inter-LICENSE\.txt/);
  assert.match(header, /void \*fallback_font;/);
  assert.match(renderer, /TTF_AddFallbackFont\(font, fallback\)/);
  assert.match(renderer, /TTF_HINTING_LIGHT/);
  assert.match(renderer, /TTF_SetFontKerning\(font, true\)/);
  assert.match(renderer, /fonts\/InterVariable\.ttf/);
  assert.match(renderer, /fonts\/unifont-17\.0\.04\.otf/);
});

test('native confirmation actions remain horizontally inside the modal card', () => {
  const menuState = read('src/resources/js/native_menu_state.js');
  const host = read('desktop/native/native_main.c');
  const packaging = read('scripts/build-native-appimage.sh');

  assert.match(
    menuState,
    /MODAL_LAYOUT[\s\S]*x: 80,[\s\S]*y: 108,[\s\S]*width: 272,[\s\S]*height: 94/
  );
  assert.match(
    menuState,
    /MODAL_ACCEPT_LAYOUT[\s\S]*x: MODAL_LAYOUT\.x \+ 26,[\s\S]*y: MODAL_LAYOUT\.y \+ 59,[\s\S]*height: 22/
  );
  assert.match(
    menuState,
    /MODAL_CANCEL_LAYOUT[\s\S]*x: MODAL_LAYOUT\.x \+ 142,[\s\S]*y: MODAL_LAYOUT\.y \+ 59,[\s\S]*height: 22/
  );
  assert.match(
    menuState,
    /id: 'modal:cancel'[\s\S]*index: 0,[\s\S]*layout: MODAL_CANCEL_LAYOUT/
  );
  assert.match(host, /PV_NATIVE_MENU_MODAL_FRAMEBUFFER_PATH/);
  assert.match(host, /native_menu_modal_layout=PASS/);
  assert.match(packaging, /native-menu-modal-framebuffer\.bmp/);
});


test('Phase 1 uses the Linux display name while preserving compatibility identity', () => {
  const productName = 'Pikachu Volleyball for Linux';
  const host = read('desktop/native/native_main.c');
  const accessibility = read('desktop/native/native_accessibility.c');
  const startup = read('desktop/native/native_startup.c');
  const packaging = read('scripts/build-native-appimage.sh');
  const strings = read('src/resources/js/integrated_menu_strings.js');
  const readme = read('README.md');
  const productionAccessibility = read(
    'scripts/validate-phase5-production-accessibility.py'
  );

  assert.match(host, /kWindowTitle = "Pikachu Volleyball for Linux"/);
  assert.match(
    host,
    /SDL_GetPrefPath\("santirodriguez", "Pikachu Volleyball"\)/
  );
  assert.match(accessibility, /Pikachu Volleyball for Linux/);
  assert.match(startup, /Pikachu Volleyball for Linux/);
  assert.match(packaging, /Name=Pikachu Volleyball for Linux/);
  assert.match(packaging, /Pikachu-Volleyball-Native-x86_64\.AppImage/);
  assert.match(strings, /PRODUCT_NAME = 'Pikachu Volleyball for Linux'/);
  assert.match(readme, /<h1 align="center">Pikachu Volleyball for Linux<\/h1>/);
  assert.match(
    productionAccessibility,
    /WINDOW_NAME = "Pikachu Volleyball for Linux"/
  );

  for (const locale of ['en', 'es-ar', 'ca', 'ko', 'ja', 'zh']) {
    const manifest = JSON.parse(read(`src/${locale}/manifest.json`));
    const html = read(`src/${locale}/index.html`);
    assert.equal(manifest.name, productName);
    assert.match(html, /<title>Pikachu Volleyball for Linux<\/title>/);
    assert.match(
      html,
      /apple-mobile-web-app-title" content="Pikachu Volleyball for Linux"/
    );
  }
});

test('Phase 1 native menu keeps geometry state-owned and readable', () => {
  const state = read('src/resources/js/native_menu_state.js');
  const renderer = read('desktop/native/native_menu_renderer.c');
  const css = read('src/resources/integrated-menu.css');

  assert.match(state, /secondaryLabel: valueLabel/);
  assert.match(state, /groupLabel/);
  assert.match(state, /selected: selectedNavIndex === index/);
  assert.match(state, /resetAllY: 260/);
  assert.match(renderer, /secondary_label/);
  assert.match(renderer, /group_label/);
  assert.match(renderer, /is_nav && selected/);
  assert.match(
    renderer,
    /title, 18, 32, 124, 15, palette->nav_text/
  );
  assert.match(state, /showSunset: visible && currentNavId\(\) === 'continue'/);
  assert.match(css, /menu-sunset\.png/);
  assert.match(read('scripts/build-native-appimage.sh'), /menu-sunset\.png/);
  assert.match(css, /--pv-nav-text/);
  assert.match(css, /\.pv-menu-resume-card/);
  assert.match(css, /overflow-wrap: anywhere/);
});

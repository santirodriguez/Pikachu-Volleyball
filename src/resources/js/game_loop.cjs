'use strict';

// The canvas retains its last frame. The DOM menu and its lazy loader remain
// independent of the game ticker, including when opening the menu fails.
function startGameLoop(game, ticker, draw, firstFrameReady, page, document) {
  let firstFrame = true;
  let pageHidden = false;
  const visible = () => !pageHidden && document.visibilityState === 'visible';

  function syncTicker() {
    if (visible() && !game.isPaused()) {
      if (!ticker.started) ticker.start();
    } else if (ticker.started) {
      ticker.stop();
    }
  }

  function syncVisibility() {
    if (visible()) game.audio.unmuteAll();
    else game.audio.muteAll();
    syncTicker();
  }

  ticker.maxFPS = game.normalFPS;
  ticker.add(() => {
    if (!visible() || game.isPaused()) return;
    game.gameLoop();
    draw();
    if (firstFrame) {
      firstFrame = false;
      firstFrameReady();
    }
  });

  page.addEventListener('pv-pause-changed', syncTicker);
  document.addEventListener('visibilitychange', syncVisibility);
  page.addEventListener('pagehide', () => {
    pageHidden = true;
    syncVisibility();
  });
  page.addEventListener('pageshow', () => {
    if (!pageHidden) return;
    pageHidden = false;
    syncVisibility();
  });
  if (!visible()) game.audio.muteAll();
  syncTicker();
}

module.exports = { startGameLoop };

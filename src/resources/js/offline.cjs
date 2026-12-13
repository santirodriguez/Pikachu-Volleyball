'use strict';

// Update prompt adapted from the Workbox advanced recipes:
// https://developers.google.com/web/tools/workbox/guides/advanced-recipes
async function registerOffline(window) {
  const { location } = window;
  if (
    location.protocol === 'file:' ||
    new URLSearchParams(location.search).get('desktop') === '1'
  ) {
    return;
  }

  try {
    const workers = window.navigator.serviceWorker;
    if (!workers) return;
    const registration = await workers.register('../sw.js');
    watchUpdates(window, workers, registration);
  } catch (error) {
    console.warn('Service worker update check is unavailable.', error);
    window.addEventListener('online', () => registerOffline(window), {
      once: true,
    });
  }
}

function watchUpdates(window, workers, registration) {
  const { document, location } = window;
  const box = document.getElementById('update-notification-message-box');
  let offered = null;
  let accepted = null;

  function checkUpdate() {
    const worker = registration.waiting;
    if (!worker || !registration.active || worker === offered) return;
    offered = worker;
    box.classList.remove('hidden');
    worker.addEventListener('statechange', () => {
      if (worker !== offered) return;
      if (worker.state !== 'installed') box.classList.add('hidden');
      if (worker.state === 'redundant') accepted = null;
      // A first visit without a controller may not emit controllerchange.
      if (worker.state === 'activated' && !workers.controller) {
        reloadIfAccepted(worker);
      }
    });
  }

  function trackInstall() {
    registration.installing?.addEventListener('statechange', checkUpdate);
    checkUpdate();
  }

  document.getElementById('later').addEventListener('click', () => {
    box.classList.add('hidden');
  });
  document.getElementById('update-now').addEventListener('click', () => {
    if (!offered || accepted || offered !== registration.waiting) return;
    accepted = offered;
    box.classList.add('hidden');
    accepted.postMessage({ type: 'SKIP_WAITING' });
  });

  // An update accepted by another tab must never reload this match.
  function reloadIfAccepted(worker) {
    if (accepted && worker === accepted) {
      accepted = null;
      location.reload();
    }
  }
  workers.addEventListener('controllerchange', () =>
    reloadIfAccepted(workers.controller)
  );
  registration.addEventListener('updatefound', trackInstall);
  trackInstall();
}

module.exports = { registerOffline };

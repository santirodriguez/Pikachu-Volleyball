'use strict';

const { readFileSync, readdirSync } = require('node:fs');
const { join } = require('node:path');
const { packages } = require('../package-lock.json');

// GenerateSW ships runtime modules even though Workbox is a build dependency.
const worker = new Set([
  'workbox-core',
  'workbox-precaching',
  'workbox-routing',
  'workbox-strategies',
]);

function webNotices(apacheLicense) {
  const groups = new Map();
  const pending = new Set(worker);
  for (const key of Object.keys(packages).sort()) {
    if (!key || key.includes('node_modules/@types/')) continue;
    const name = key.split('node_modules/').pop();
    if (packages[key].dev && !worker.has(name)) continue;
    pending.delete(name);
    const dir = join(__dirname, '..', key);
    const file = readdirSync(dir).find((entry) =>
      /^licen[cs]e(-mit)?(\.(txt|md))?$/i.test(entry)
    );
    if (!file) throw new Error('Missing license for ' + key);
    const text = readFileSync(join(dir, file), 'utf8').replace(/\r\n/g, '\n').trim();
    if (!text) throw new Error('Empty license for ' + key);
    if (!groups.has(text)) groups.set(text, []);
    groups.get(text).push(name + '@' + packages[key].version);
  }
  if (pending.size) throw new Error('Missing Workbox modules: ' + [...pending].join(', '));

  const sections = ['Pikachu Volleyball — Web dependency notices'];
  for (const [text, names] of groups) {
    sections.push(names.join('\n') + '\n\n' + text);
  }
  // Keep Webpack's extracted license comments alongside the bundles as well.
  sections.push(
    'Microsoft runtime helpers\nCopyright (c) Microsoft Corporation. All rights reserved.\n\n' +
      apacheLicense.toString('utf8').trim()
  );
  return sections.join('\n\n' + '-'.repeat(72) + '\n\n') + '\n';
}

module.exports = webNotices;

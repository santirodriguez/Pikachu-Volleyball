const { createGameCore } = require('../../../src/resources/js/shared_core.js');
const { createNativeRenderState } = require('../../../src/resources/js/native_render_state.js');
const { ASSETS_PATH } = require('../../../src/resources/js/assets_path.js');
const { SITTING_PIKACHU, WITH_COMPUTER, WITH_FRIEND } = ASSETS_PATH.TEXTURES;

const render = createNativeRenderState('sharp');
const core = createGameCore();
const frames = [];
const intro = core.frameTotal.intro;
// End on the fully expanded first option. Leave the idle screen static.
for (let i = 0; i < intro + 81; i++) {
  render.applyEffects(core.step().effects);
  const { commands } = render.getRenderFrame();
  const data = [];
  let tiled = false;
  for (const c of commands) {
    const tile = c.texture === SITTING_PIKACHU;
    if (tile && tiled) continue;
    tiled ||= tile;
    if (c.flipX || c.sx < 0 || c.sy < 0 || c.sx+c.sw > 476 || c.sy+c.sh > 885)
      throw Error('Unexpected opening sprite');
    data.push(c.sx, c.sy, c.sw, c.sh, Math.round(c.x-c.anchorX*c.width),
      Math.round(c.y-c.anchorY*c.height), c.width, c.height, Math.round(255*c.alpha), +tile);
  }
  if (i === intro + 80 && ![WITH_COMPUTER, WITH_FRIEND].every(
    texture => commands.some(c => c.texture === texture))) throw Error('Missing menu choices');
  frames.push(data.length / 10, ...data);
}
const words = [core.normalFPS, intro + 81, ...frames];
const bytes = Buffer.alloc(words.length * 2);
words.forEach((word, index) => bytes.writeInt16BE(word, index * 2));
module.exports = bytes;

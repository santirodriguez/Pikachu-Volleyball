;
// Append to the generated bundle and run with qjs. Match uses touch only.
{
  // Use the same sequence as desktop-check.js in this standalone process.
  let seed = 12345;
  Math.random = () =>
    (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  const input = globalThis.dispatch;
  const run = (steps) => {
    input('restart', '', 0);
    let checksum = 0;
    for (let tick = 0; tick < steps; tick++) {
      if (tick % 80 === 0) input('start', 'pad', 1, 1, 0);
      if (tick % 80 === 10) input('move', 'pad', 1, -1, 0);
      if (tick % 80 === 20) input('end', 'pad');
      if (tick % 71 === 0) {
        input('start', 'hit', 2);
        input('end', 'hit');
      }
      const effect = input('step');
      const frame = globalThis.view();
      checksum = (Math.imul(checksum, 31) + effect + input('direction') +
        frame[0] + frame[6] + frame[7] + frame[8] + frame[9]) | 0;
      if (frame[14]) input('restart', '', 0);
    }
    return checksum;
  };
  run(3000);
  const start = Date.now();
  const checksum = run(25000);
  console.log(checksum, Date.now() - start);
}

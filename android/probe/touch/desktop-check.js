// Append after the bundled runtime. Exercise identical input and atlas traces.
{
  let seed = 12345;
  Math.random = () =>
    (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  const send = globalThis.dispatch;
  const viewState = globalThis.view;
  for (let mode = 0; mode < 4; mode++) {
    send('restart', '', mode);
    let frames = 0;
    for (let i = 0; i < 2500; i++) {
      if (mode === 3 && i === 74) {
        send('start', 'left', 1, 1, 0);
        send('press2', 'J');
        send('release2', 'J');
      }
      send('step');
      const v = viewState();
      if (mode === 3 && i === 74) {
        if (v[0] <= 36 || v[4] >= 244) throw Error('Local actions missing');
        send('reset');
      }
      if (mode === 2 && i === 400) {
        send('repeat');
        if (viewState()[10] !== v[10]) throw Error('Lost contacts');
      }
      if (i % 25 === 0 || v[14]) {
        const f = new Float32Array(globalThis.frame());
        if (f.length < 1000 || f.length % 10 || !f.every(Number.isFinite))
          throw Error('Invalid frame');
        for (let j = 0; j < f.length; j += 10) {
          if (
            f[j] < 0 ||
            f[j + 1] < 0 ||
            f[j] + f[j + 2] > 476 ||
            f[j + 1] + f[j + 3] > 885
          )
            throw Error('Atlas bounds');
        }
        console.log(mode, i, v.join(','), f.length);
        frames++;
      }
      if (v[14]) break;
    }
    const end = viewState();
    if (!frames || (mode === 2 ? end[8] || end[9] || !end[10] : !end[14]))
      throw Error('Unexpected result for mode ' + mode);
  }
}

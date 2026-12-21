// Append after the bundled runtime. Exercise identical input and atlas traces.
{
  let seed = 12345;
  Math.random = () =>
    (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  const send = globalThis.dispatch;
  const viewState = globalThis.view;
  send('restart', '', 3);
  for (let n=0; n<72; n++) send('step');
  send('start', 'move', 1, 1, -1);
  send('start', 'swing', 2);
  send('press2', 'L');
  send('cancelTouch');
  send('step');
  const cleared=viewState();
  if (cleared[0]!==36 || cleared[1]!==244 || cleared[2] || cleared[3]>=396)
    throw Error('Touch cancellation leaked a press or interrupted player two');
  send('release2','L');
  send('start','fresh',1,1,0);
  send('step');
  if (viewState()[0]<=36) throw Error('Cannot recapture pad after cancellation');
  send('press2','J');
  const jump=send('step');
  if (!(jump & (1 << 16))) throw Error('Missing right-channel jump sample');
  let ground=false;
  for (let mode = 0; mode < 4; mode++) {
    send('restart', '', mode);
    let frames = 0;
    for (let i = 0; i < 2500; i++) {
      if (mode === 3 && i === 74) {
        send('start', 'left', 1, 1, 0);
        send('press2', 'J');
        send('release2', 'J');
      }
      const sound=send('step');
      if (sound & ((1<<6)|(1<<13)|(1<<20))) ground=true;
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
  if (!ground) throw Error('Missing landing audio');
}

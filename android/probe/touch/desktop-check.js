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
  for (const mode of [0, 1, 2]) {
    send('restart', '', mode);
    send('step');
    if (viewState()[6] !== (mode === 2 ? 376 : 56))
      throw Error('Wrong initial serve');
    for (let n = 1; n < 72; n++) send('step');
    send('start', 'cancelled', 1, -1, -1);
    send('cancelTouch');
    send('step');
    if (viewState()[3] !== 396 || viewState()[4] !== 244)
      throw Error('Cancelled input reached the right player');
    send('start', 'solo', 1, -1, -1);
    const cue = send('step');
    if (viewState()[3] >= 396 || viewState()[4] >= 244 || !(cue & (1 << 16)))
      throw Error('Solo controls must move and jump on the right');
    send('reset');
  }
  let ground=false;
  for (let mode = 0; mode < 4; mode++) {
    send('restart', '', mode);
    let frames = 0;
    for (let i = 0; i < 5000; i++) {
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
    if (mode !== 2 && (end[7 + end[14]] !== 15 || Math.min(end[8], end[9]) >= 15))
      throw Error('Incorrect winning score or winner');
    send('restart', '', mode);
    send('step');
    const fresh = viewState();
    if (fresh[8] || fresh[9] || fresh[14] || fresh[3] !== 396)
      throw Error('Stale rematch state');
    if (!frames || (mode === 2 ? end[8] || end[9] || !end[10] : !end[14]))
      throw Error('Unexpected result for mode ' + mode);
  }
  if (!ground) throw Error('Missing landing audio');
}

// The idle match uses two CPU players. Neither a held action nor its score
// may carry into the first playable match.
{
  const send = globalThis.dispatch;
  const state = globalThis.view;
  send('restart', '', 4, 15, 25);
  let leftMoved = false, rightMoved = false;
  for (let i=0; i<750; i++) {
    send('step');
    const v=state();
    leftMoved ||= v[0]!==36;
    rightMoved ||= v[3]!==396;
  }
  if (!leftMoved || !rightMoved) throw Error('Inactive demo player');
  send('press', 'L');
  send('restart', '', 0);
  for (let i=0; i<76; i++) send('step');
  if (state()[3]!==396 || state()[8] || state()[9]) throw Error('Demo state leaked');
  for (const [points, fps, expected] of [[5,20,5],[10,30,10],[15,25,15],[16,0,15]]) {
    send('restart', '', 0, points, fps);
    let ticks=0;
    while (!state()[14] && ticks++<5000) send('step');
    if (!state()[14] || Math.max(state()[8],state()[9])!==expected)
      throw Error('Wrong winning score at '+fps);
    console.log('Match', points, fps, ticks, state()[8], state()[9]);
  }
}

// Use the same normalized half-radius slides on Node and QuickJS.
{
  const send = globalThis.dispatch;
  send('A');
  for (const profile of [0, 1, 2]) {
    send('sensitivity', '', profile);
    send('restart', '', 0);
    send('start', 'pad', 1, 0, 0);
    for (const [x,y] of [[0,1],[-1,1],[-1,0],[-1,-1],[0,-1],[1,-1],[1,0],[1,1]]) {
      const distance=x && y ? 0.35 : 0.5;
      send('move', 'pad', 1, x*distance, y*distance);
      if (send('sample') !== 4+x+3*y) throw Error('Missed pad sector');
    }
    send('cancelTouch');
    if (send('sample') !== 4) throw Error('Pad remained active');
    send('start', 'small', 1, 0.18, -0.18);
    if (send('sample') !== (profile===1?2:4)) throw Error('Incorrect sensitivity');
    send('end', 'small');
  }
}

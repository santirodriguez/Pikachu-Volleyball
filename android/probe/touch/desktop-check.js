// Append after the bundled runtime. Exercise identical input and atlas traces.
{
  let seed = 12345;
  Math.random = () =>
    (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  const send = globalThis.dispatch;
  const viewState = globalThis.view;
  // Old persisted local selection must fall back to right-side solo.
  send('restart', '', 3);
  for (let n=0; n<72; n++) send('step');
  send('press','L');
  send('start','swing',2);
  send('cancelTouch');
  send('step');
  if (viewState()[3]>=396 || viewState()[5]) throw Error('Solo fallback lost controller input');
  send('release','L');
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
  for (let mode = 0; mode < 3; mode++) {
    send('restart', '', mode);
    let frames = 0;
    for (let i = 0; i < 5000; i++) {
      const sound=send('step');
      if (sound & ((1<<6)|(1<<13)|(1<<20))) ground=true;
      const v = viewState();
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
    if (send('sample') !== 4) throw Error('Offset touch moved before drag');
    send('move', 'small', 1, 0.25, -0.25);
    if (send('sample') !== (profile===1?2:4)) throw Error('Incorrect sensitivity');
    send('move', 'small', 1, 0.28, -0.28);
    if (send('sample') !== (profile===2?4:2)) throw Error('Incorrect medium drag');
    send('move', 'small', 1, 0.35, -0.35);
    if (send('sample') !== 2) throw Error('Missed long drag');
    send('end', 'small');
  }
}

// The thumb can already be resting on the pad when Ready disappears.
{
  const send = globalThis.dispatch;
  const step = (n) => { for (let i = 0; i < n; i++) send('step'); };
  const check = (ok, message) => { if (!ok) throw Error(message); };
  const player = () => globalThis.view().slice(3, 6);
  for (const fps of [20, 25, 30]) {
    for (const layout of ['A', 'B']) {
      send(layout);
      send('restart', '', 0, 15, fps);
      send('start', 'pad', 1, 0.16, 0.1);
      step(40);
      send('move', 'pad', 1, -0.45, -0.55);
      if (layout === 'B') send('start', 'jump', 3);
      step(31);
      check(send('thumb') && send('direction') === 0, 'Lost preselected diagonal');
      check(player()[0] === 396 && player()[1] === 244, 'Movement before serve');
      step(1);
      check(player()[0] < 396 && player()[1] < 244, 'Missed opening jump');
    }
    send('A');
    send('restart', '', 0, 15, fps);
    // Find the next serve by its reset ball, independent of slow-motion length.
    let ready = false;
    for (let i = 0; i < 500; i++) {
      step(1);
      const v = globalThis.view();
      if (v[8] + v[9] === 1 && v[7] === 0) {
        ready = true;
        break;
      }
    }
    check(ready, 'Missing second serve');
    send('start', 'pad', 1, 0, -1);
    send('start', 'power', 2);
    send('end', 'power');
    step(29);
    check(send('direction') === 1 && player()[1] === 244, 'Lost Ready input');
    step(1);
    check(player()[1] < 244 && !player()[2], 'Missed jump or replayed Power');
  }
  for (const op of ['end', 'cancelTouch', 'reset', 'move']) {
    send('restart', '', 0);
    send('start', 'pad', 1, 0, -1);
    step(55);
    send(op, 'pad', 1, -1, 0);
    step(17);
    check(player()[1] === 244, 'Replayed a cancelled jump');
    check((player()[0] < 396) === (op === 'move'), 'Ignored final direction');
  }
}

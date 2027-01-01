// Original procedural ambience. Build the graph only after a user gesture.
let ctx: AudioContext | undefined,
  master: GainNode,
  environment: GainNode,
  flow: GainNode,
  wind: GainNode,
  noise: AudioBuffer;
let nextBird = 0;
export function unlock() {
  if (!window.AudioContext) return;
  if (!ctx) {
    const c = (ctx = new AudioContext());
    master = c.createGain();
    master.gain.value = 0;
    master.connect(c.destination);
    environment = c.createGain();
    environment.connect(master);
    noise = c.createBuffer(2, c.sampleRate * 7, c.sampleRate);
    for (let i = 0; i < 2; i++) {
      const data = noise.getChannelData(i);
      for (let j = 0; j < data.length; j++) data[j] = Math.random() * 2 - 1;
    }
    function bed(hz: number, rate: number) {
      const src = c.createBufferSource(),
        filter = c.createBiquadFilter(),
        g = c.createGain();
      src.buffer = noise;
      src.loop = true;
      src.playbackRate.value = rate;
      filter.type = "lowpass";
      filter.frequency.value = hz;
      filter.Q.value = -3;
      src.connect(filter).connect(g).connect(environment);
      src.start();
      return g;
    }
    flow = bed(1450, 0.92);
    wind = bed(310, 0.63);
    nextBird = c.currentTime + 3;
  }
  void ctx.resume();
}
export function splash(side: number, strong = false) {
  if (!ctx) return;
  const c = ctx,
    t = c.currentTime,
    s = c.createBufferSource(),
    g = c.createGain(),
    pan = c.createStereoPanner(),
    f = c.createBiquadFilter();
  s.buffer = noise;
  pan.pan.value = side * 0.56;
  f.type = "bandpass";
  f.frequency.setValueAtTime(strong ? 480 : 2600, t);
  f.frequency.exponentialRampToValueAtTime(320, t + 0.39);
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(strong ? 0.42 : 0.19, t + 0.046);
  g.gain.exponentialRampToValueAtTime(0.001, t + 0.5);
  s.connect(f).connect(g).connect(pan).connect(master);
  s.start(t, Math.random() * 6, 0.52);
}
export function ambience(level: number, speed: number, env = 1) {
  if (!ctx) return;
  const c = ctx,
    t = c.currentTime;
  master.gain.setTargetAtTime(level, t, 0.09);
  environment.gain.setTargetAtTime(env, t, 0.09);
  flow.gain.setTargetAtTime(
    0.112 + 0.012 * speed + 0.018 * Math.sin(t * 1.34),
    t,
    0.25,
  );
  wind.gain.setTargetAtTime(0.2 + 0.064 * Math.sin(0.52 * t), t, 0.38);
  if (level && t > nextBird) {
    nextBird = t + 6 + Math.random() * 10;
    const pan = c.createStereoPanner();
    pan.pan.value = Math.random() * 1.8 - 0.9;
    pan.connect(environment);
    for (let i = 0; i < 3; i++) {
      const o = c.createOscillator(),
        g = c.createGain(),
        start = t + i * 0.17;
      o.frequency.setValueAtTime(2070 + i * 105, start);
      o.frequency.exponentialRampToValueAtTime(3210, start + 0.058);
      o.frequency.exponentialRampToValueAtTime(2280, start + 0.14);
      g.gain.setValueAtTime(0, start);
      g.gain.linearRampToValueAtTime(0.013, start + 0.04);
      g.gain.linearRampToValueAtTime(0, start + 0.14);
      o.connect(g).connect(pan);
      o.start(start);
      o.stop(start + 0.16);
    }
  }
}
export function closeSound() {
  void ctx?.close();
  ctx = undefined;
}

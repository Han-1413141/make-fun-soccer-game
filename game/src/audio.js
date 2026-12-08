// Pocket Derby — audio.js
// Every sound is synthesised with WebAudio at run time: no audio files.
// Whistles, boot-on-ball thumps and a crowd that swells when a goal goes in.
// The context only starts after a real user gesture, so loading the page
// never tries to play sound on its own.

export function createAudio() {
  const audio = {
    context: null,
    master: null,
    noiseBuffer: null,
  };

  // Call from a key or click handler. Safe to call repeatedly; it no-ops
  // once the context exists.
  audio.unlock = function unlock() {
    try {
      if (audio.context) {
        if (audio.context.state === 'suspended') void audio.context.resume();
        return;
      }
      const Ctor = window.AudioContext || window.webkitAudioContext;
      if (!Ctor) return;
      audio.context = new Ctor();
      audio.master = audio.context.createGain();
      audio.master.gain.value = 0.5;
      audio.master.connect(audio.context.destination);
      const length = audio.context.sampleRate * 2;
      audio.noiseBuffer = audio.context.createBuffer(1, length, audio.context.sampleRate);
      const data = audio.noiseBuffer.getChannelData(0);
      for (let i = 0; i < length; i++) data[i] = Math.random() * 2 - 1;
    } catch {
      audio.context = null;
    }
  };

  function ready() {
    return audio.context && audio.context.state === 'running';
  }

  // A short low thump: a sine that drops in pitch, like a boot on a ball.
  audio.kick = function kick(power) {
    if (!ready()) return;
    const t = audio.context.currentTime;
    const osc = audio.context.createOscillator();
    const gain = audio.context.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(170, t);
    osc.frequency.exponentialRampToValueAtTime(55, t + 0.12);
    gain.gain.setValueAtTime(0.5 * (0.4 + power), t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.14);
    osc.connect(gain);
    gain.connect(audio.master);
    osc.start(t);
    osc.stop(t + 0.16);
  };

  // A referee's whistle: a bright tone with a fast wobble, blown `blasts`
  // times. One blast for a goal, two for half-time, three for full-time.
  audio.whistle = function whistle(blasts) {
    if (!ready()) return;
    const t0 = audio.context.currentTime;
    for (let b = 0; b < blasts; b++) {
      const t = t0 + b * 0.45;
      const osc = audio.context.createOscillator();
      const wobble = audio.context.createOscillator();
      const wobbleGain = audio.context.createGain();
      const gain = audio.context.createGain();
      osc.type = 'square';
      osc.frequency.value = 2350;
      wobble.type = 'sine';
      wobble.frequency.value = 28;
      wobbleGain.gain.value = 140;
      wobble.connect(wobbleGain);
      wobbleGain.connect(osc.frequency);
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.exponentialRampToValueAtTime(0.12, t + 0.03);
      gain.gain.setValueAtTime(0.12, t + 0.3);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.38);
      osc.connect(gain);
      gain.connect(audio.master);
      osc.start(t);
      osc.stop(t + 0.4);
      wobble.start(t);
      wobble.stop(t + 0.4);
    }
  };

  // The crowd: filtered noise that swells for two seconds, then fades.
  audio.cheer = function cheer() {
    if (!ready()) return;
    const t = audio.context.currentTime;
    const source = audio.context.createBufferSource();
    source.buffer = audio.noiseBuffer;
    source.loop = true;
    const filter = audio.context.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 900;
    filter.Q.value = 0.6;
    const gain = audio.context.createGain();
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(0.5, t + 0.25);
    gain.gain.setValueAtTime(0.5, t + 1.1);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 2.4);
    source.connect(filter);
    filter.connect(gain);
    gain.connect(audio.master);
    source.start(t);
    source.stop(t + 2.5);
  };

  // A soft tick for menu keys.
  audio.click = function click() {
    if (!ready()) return;
    const t = audio.context.currentTime;
    const osc = audio.context.createOscillator();
    const gain = audio.context.createGain();
    osc.type = 'triangle';
    osc.frequency.value = 660;
    gain.gain.setValueAtTime(0.12, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.07);
    osc.connect(gain);
    gain.connect(audio.master);
    osc.start(t);
    osc.stop(t + 0.08);
  };

  return audio;
}

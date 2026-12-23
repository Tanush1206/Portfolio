import { clamp } from '../fx/whileSeen';
import soundUrl from './bullet.mp3';

/**
 * The sound of the bike: a real 1970 Royal Enfield Bullet, cut into single
 * beats and fired one at a time, so the engine speeds up and slows down with
 * him. A loop could only be played faster, like a tape.
 *
 * bullet.mp3 holds sixteen beats at idle, each in a slot of its own, then a
 * kick that comes to nothing and one that catches. All of these are seconds.
 * Where the recordings come from is in public/credits.txt.
 */
const BEATS = 16;
const SLOT = 0.34;
const LEAD = 0.02;
const KICK = { at: 5.44, long: 1 };
const CATCH = { at: 6.54, long: 1.747, bang: 0.11 };
/** When the first beat gets loud. Some browsers put a little silence before it. */
const LOUD = 0.0236;
/** Beats a second when standing still, and flat out. */
const IDLE = 4.4;
const FLAT_OUT = 24;

let context: AudioContext | null = null;
let sound: AudioBuffer | null = null;
let coming: Promise<AudioBuffer> | null = null;
/** Stops listening for the first touch. */
let settle: (() => void) | null = null;
let muffler: BiquadFilterNode | null = null;
let out: GainNode | null = null;
let late = 0;
let timer = 0;
/** Goes up with every start and stop, so that an old one knows it is over. */
let turn = 0;
let running = false;
let wanted = IDLE;
let revs = IDLE;
let load = 0;
let beat = 0;
let next = 0;

const wait = (seconds: number) => new Promise((done) => setTimeout(done, seconds * 1000));

const wake = () => {
  if (context) return context;
  context = new AudioContext();
  const level = context.createDynamicsCompressor();
  // Fuller, or a laptop would hardly play it: the curve rounds the peaks off instead of cutting them. The last number is the volume.
  const louder = new WaveShaperNode(context, {
    curve: Float32Array.from({ length: 1025 }, (_, n) => Math.tanh((n / 512 - 1) * 2.5) * 0.25),
  });
  muffler = context.createBiquadFilter();
  muffler.type = 'lowpass';
  muffler.frequency.value = 14000;
  muffler.connect(level).connect(louder).connect(context.destination);
  // Nobody wants an engine running in a tab they cannot see.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) void context?.suspend();
    else if (running) void context?.resume();
  });
  return context;
};

const fetchSound = async (at: AudioContext) => {
  const reply = await fetch(soundUrl);
  if (!reply.ok) throw new Error(`The engine sound answered ${reply.status}`);
  const heard = await at.decodeAudioData(await reply.arrayBuffer());
  const wave = heard.getChannelData(0);
  late = wave.findIndex((value) => Math.abs(value) > 0.2) / heard.sampleRate - LOUD;
  return heard;
};

const hear = (at: AudioContext) => {
  coming ??= fetchSound(at).catch((reason) => {
    coming = null;
    throw reason;
  });
  return coming;
};

const play = (from: number, long: number, when: number, loud: number, fade: number, pitch = 1) => {
  if (!context || !sound || !out) return;
  const source = new AudioBufferSourceNode(context, { buffer: sound, playbackRate: pitch });
  const gain = new GainNode(context, { gain: loud });
  gain.gain.setValueAtTime(loud, when + long - fade);
  gain.gain.linearRampToValueAtTime(0, when + long);
  source.connect(gain).connect(out);
  source.start(when, Math.max(from + late, 0));
  source.stop(when + long);
};

const fire = (when: number, loud: number, gap: number) => {
  const hard = clamp((revs - IDLE) / (FLAT_OUT - IDLE));
  const long = LEAD + Math.min(SLOT - 0.04, gap * 1.9 + 0.06);
  play((beat % BEATS) * SLOT, long, when, loud, long * 0.45, 1 + hard * 0.16);
  // In the order they were recorded while it idles, and mixed up at speed.
  beat += Math.random() < hard ? 2 : 1;
};

/** Keeps a tenth of a second of beats ahead of the clock. */
const tick = () => {
  if (!context) return;
  next = Math.max(next, context.currentTime);
  while (next < context.currentTime + 0.12) {
    const gap = 1 / revs;
    fire(next, 0.72 + load * 0.28, gap);
    next += gap * (1 + (Math.random() - 0.5) * 0.08);
    revs += (wanted - revs) * (1 - Math.exp(-gap / 0.22));
  }
};

/** Beats from `from` on, through a volume of their own: the last lot may still be dying away. */
const run = (at: AudioContext, into: AudioNode, from: number) => {
  out = new GainNode(at);
  out.connect(into);
  next = from;
  beat = 0;
  running = true;
  window.clearInterval(timer);
  timer = window.setInterval(tick, 40);
  return out;
};

export const engine = {
  /**
   * Calls `then` once the browser lets the page be heard. Some allow it
   * straight away, most only from the first tap, click or arrow key on the
   * page. Not from a link, which is on its way out, nor from the button that
   * switches the sound off.
   */
  whenAllowed: (then: () => void) => {
    const at = wake();
    const quiet = new AbortController();
    const { signal } = quiet;
    const off = () => quiet.abort();
    const look = () => {
      if (signal.aborted || document.hidden || at.state !== 'running') return;
      off();
      then();
    };
    const touched = (event: Event) => {
      const counts =
        event instanceof KeyboardEvent
          ? event.key.startsWith('Arrow')
          : !(event.target instanceof Element && event.target.closest('a, [aria-pressed]'));
      if (counts) void at.resume();
    };
    ['pointerup', 'click', 'keydown'].forEach((name) => window.addEventListener(name, touched, { signal }));
    at.addEventListener('statechange', look, { signal });
    document.addEventListener('visibilitychange', () => (document.hidden ? undefined : void at.resume().then(look)), { signal });
    settle = off;
    void hear(at).catch(() => undefined);
    void at.resume().then(look);
  },

  /**
   * One kick for nothing, a second that catches, and then it runs. `onKick`
   * is called with each. Settles once it has caught, or been stopped. Call it
   * from a click: browsers keep a page quiet until somebody has touched it.
   */
  start: async (onKick: () => void) => {
    const mine = ++turn;
    settle?.();
    // Switched off while the sound is still on its way, there is nothing to wait for.
    const dropped = new Promise<void>((resolve) => (settle = resolve));
    const at = wake();
    void at.resume();
    const heard = await Promise.race([hear(at), dropped]);
    if (!heard || mine !== turn || !muffler) return;
    sound = heard;
    const now = at.currentTime + 0.05;
    const second = now + KICK.long + 0.15;
    run(at, muffler, second + CATCH.long - LEAD);
    revs = 5;
    play(KICK.at, KICK.long, now, 0.7, 0.02);
    play(CATCH.at, CATCH.long + 0.02, second, 1, 0.02);
    await wait(0.24);
    if (mine === turn) onKick();
    await wait(second + CATCH.bang - now - 0.19);
    if (mine === turn) onKick();
  },

  /** Switched off, it coughs twice more. */
  stop: () => {
    const mine = ++turn;
    settle?.();
    window.clearInterval(timer);
    if (!context || !out || !running) return;
    running = false;
    const now = context.currentTime;
    next = Math.max(next, now);
    [0, 0.27].forEach((after, n) => fire(next + after, 0.6 - n * 0.25, 0.3));
    out.gain.setTargetAtTime(0, now + 0.45, 0.08);
    void wait(1.2).then(() => (mine === turn ? context?.suspend() : undefined));
  },

  /** Told every frame how he is riding: his speed, how hard he is pulling, and how far into space he is. */
  ride: (speed: number, pull: number, space: number) => {
    load = clamp(pull * 0.05);
    wanted = clamp(IDLE + Math.abs(speed) * 1.75 + clamp(pull * 0.15, 0, 5), IDLE, FLAT_OUT);
    // There is no air on the Moon to carry it, only the bike itself.
    if (muffler && running) muffler.frequency.value = 14000 * 0.03 ** space;
  },
};

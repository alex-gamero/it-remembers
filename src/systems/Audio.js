// All the music and sound effects. Nothing is loaded from files:
// every sound is built with the Web Audio API while the game runs.
//
// Use it like this:
//   audio.playMusic(1)      start the boss theme, phase 1
//   audio.toPhaseTwo()      switch to phase 2 on the next bar
//   audio.stopMusic()
//   audio.play('dash')      one sound effect (see SOUNDS below)
//   audio.talk('HELLO')     the boss's text blips
//   audio.toggleMute()      the M key
//
// Browsers only allow sound after the first key press or click.
// Until then nothing plays, and the music starts as soon as you press something.

import { AUDIO } from '../config.js';

let ctx = null;
let master;
let musicBus;
let sfxBus;
let echo;
let crunch;
let noiseBuffer;
const pulseWaves = {};

function setUp() {
  const AudioContext = window.AudioContext || window.webkitAudioContext;
  if (!AudioContext) return false;
  ctx = new AudioContext();

  master = ctx.createGain();
  master.gain.value = 1;
  const limiter = ctx.createDynamicsCompressor();
  limiter.threshold.value = -16;
  limiter.ratio.value = 4;
  master.connect(limiter);
  limiter.connect(ctx.destination);

  musicBus = ctx.createGain();
  sfxBus = ctx.createGain();
  musicBus.gain.value = AUDIO.music;
  sfxBus.gain.value = AUDIO.sfx;
  musicBus.connect(master);
  sfxBus.connect(master);

  // A short echo for the melody and arpeggios.
  echo = ctx.createDelay(1);
  echo.delayTime.value = 0.3;
  const feedback = ctx.createGain();
  feedback.gain.value = 0.28;
  const darken = ctx.createBiquadFilter();
  darken.type = 'lowpass';
  darken.frequency.value = 2400;
  const echoLevel = ctx.createGain();
  echoLevel.gain.value = 0.3;
  echo.connect(darken);
  darken.connect(feedback);
  feedback.connect(echo);
  darken.connect(echoLevel);
  echoLevel.connect(musicBus);

  // Distortion for the phase 2 bass and some boss sounds.
  crunch = ctx.createWaveShaper();
  const curve = new Float32Array(1024);
  for (let index = 0; index < curve.length; index += 1) {
    const x = index / 512 - 1;
    curve[index] = Math.tanh(x * 4) * 0.8;
  }
  crunch.curve = curve;
  const crunchLevel = ctx.createGain();
  crunchLevel.gain.value = 0.5;
  crunch.connect(crunchLevel);
  crunchLevel.connect(musicBus);

  // Pulse waves with thin duty cycles: the classic 8-bit sound.
  for (const duty of [0.125, 0.25, 0.5]) {
    const size = 32;
    const real = new Float32Array(size);
    const imag = new Float32Array(size);
    for (let k = 1; k < size; k += 1) imag[k] = (2 / (k * Math.PI)) * Math.sin(k * Math.PI * duty);
    pulseWaves[duty] = ctx.createPeriodicWave(real, imag);
  }

  noiseBuffer = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
  const data = noiseBuffer.getChannelData(0);
  for (let index = 0; index < data.length; index += 1) data[index] = Math.random() * 2 - 1;
  return true;
}

function ready() {
  return ctx && ctx.state === 'running';
}

const noteToHz = (midi) => 440 * Math.pow(2, (midi - 69) / 12);

function envelope(gain, start, attack, peak, hold, release) {
  const top = Math.max(peak, 0.0002);
  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.exponentialRampToValueAtTime(top, start + attack);
  gain.gain.setValueAtTime(top, start + attack + hold);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + attack + hold + release);
  return start + attack + hold + release;
}

// One tone. wave is a pulse duty (0.125, 0.25, 0.5) or 'sine', 'triangle', 'sawtooth'.
// f1 makes the pitch slide from f to f1. vibrato is [speed, depth].
function tone({ wave = 0.5, f, f1, at = 0, dur = 0.1, vol = 0.1, attack = 0.004, release = 0.05, out = sfxBus, toEcho = false, vibrato = null, detune = 0 }) {
  const start = ctx.currentTime + at;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  if (typeof wave === 'number') osc.setPeriodicWave(pulseWaves[wave]);
  else osc.type = wave;
  osc.frequency.setValueAtTime(f, start);
  if (f1) osc.frequency.exponentialRampToValueAtTime(f1, start + dur);
  osc.detune.value = detune;
  if (vibrato) {
    const lfo = ctx.createOscillator();
    const depth = ctx.createGain();
    lfo.frequency.value = vibrato[0];
    depth.gain.value = vibrato[1];
    lfo.connect(depth);
    depth.connect(osc.frequency);
    lfo.start(start);
    lfo.stop(start + dur + release + 0.05);
  }
  const end = envelope(gain, start, attack, vol, Math.max(0, dur - attack), release);
  osc.connect(gain);
  gain.connect(out);
  if (toEcho) gain.connect(echo);
  osc.start(start);
  osc.stop(end + 0.02);
}

// A burst of filtered noise. filter is 'lowpass', 'highpass' or 'bandpass'.
function hiss({ at = 0, dur = 0.1, vol = 0.1, filter = 'lowpass', f = 2000, f1, q = 0.8, out = sfxBus }) {
  const start = ctx.currentTime + at;
  const source = ctx.createBufferSource();
  source.buffer = noiseBuffer;
  const shape = ctx.createBiquadFilter();
  shape.type = filter;
  shape.Q.value = q;
  shape.frequency.setValueAtTime(f, start);
  if (f1) shape.frequency.exponentialRampToValueAtTime(f1, start + dur);
  const gain = ctx.createGain();
  const end = envelope(gain, start, 0.002, vol, dur * 0.3, dur * 0.7);
  source.connect(shape);
  shape.connect(gain);
  gain.connect(out);
  source.start(start, Math.random());
  source.stop(end + 0.02);
}

function glitch(at, vol, out) {
  for (let index = 0; index < 6; index += 1) {
    tone({ wave: 0.125, f: 300 + Math.random() * 2400, dur: 0.025, vol: vol * 0.5, at: at + index * 0.03, out });
  }
  hiss({ at, dur: 0.18, vol: vol * 0.4, filter: 'bandpass', f: 4000, f1: 300, out });
}

// ---------------------------------------------------------------- sound effects
// Each one is a short recipe of tones and noise. Tweak the numbers to change them.
const SOUNDS = {
  // the player
  shoot() {
    tone({ wave: 0.25, f: 1300, f1: 620, dur: 0.06, vol: 0.035 });
  },
  dash() {
    hiss({ dur: 0.16, vol: 0.18, filter: 'bandpass', f: 700, f1: 3800, q: 1.4 });
    tone({ wave: 'sine', f: 380, f1: 900, dur: 0.1, vol: 0.06 });
  },
  hurt() {
    tone({ wave: 0.5, f: 520, f1: 110, dur: 0.2, vol: 0.12 });
    hiss({ dur: 0.12, vol: 0.2, f: 3000, f1: 400 });
  },
  shield() {
    tone({ wave: 'sine', f: 1320, dur: 0.05, vol: 0.12, release: 0.4 });
    tone({ wave: 'sine', f: 1980, dur: 0.05, vol: 0.06, release: 0.3, at: 0.02 });
    hiss({ dur: 0.08, vol: 0.1, filter: 'highpass', f: 5000 });
  },
  shockwave() {
    tone({ wave: 'sine', f: 240, f1: 55, dur: 0.35, vol: 0.22 });
    hiss({ dur: 0.4, vol: 0.14, f: 5000, f1: 200 });
    tone({ wave: 0.125, f: 880, f1: 1760, dur: 0.15, vol: 0.04 });
  },
  death() {
    [76, 72, 69, 64, 57].forEach((note, index) => tone({ wave: 0.25, f: noteToHz(note), dur: 0.09, vol: 0.08, at: index * 0.09 }));
    tone({ wave: 'sine', f: 700, f1: 40, dur: 1.1, vol: 0.14, at: 0.45, release: 0.2 });
    hiss({ at: 0.45, dur: 0.9, vol: 0.1, filter: 'bandpass', f: 3000, f1: 150 });
  },

  // the boss
  bits() {
    for (let index = 0; index < 4; index += 1) {
      tone({ wave: 0.5, f: Math.random() < 0.5 ? 1046 : 1568, dur: 0.025, vol: 0.03, at: index * 0.022 });
    }
  },
  predictLock() {
    [880, 988, 1175].forEach((f, index) => tone({ wave: 0.25, f, dur: 0.05, vol: 0.07, at: index * 0.12 }));
    tone({ wave: 0.25, f: 1760, dur: 0.22, vol: 0.05, at: 0.38, vibrato: [18, 30] });
  },
  predictFire() {
    tone({ wave: 'sine', f: 180, f1: 50, dur: 0.25, vol: 0.25 });
    hiss({ dur: 0.25, vol: 0.14, f: 2500, f1: 300 });
  },
  slam() {
    tone({ wave: 'sine', f: 130, f1: 32, dur: 0.35, vol: 0.32 });
    hiss({ dur: 0.35, vol: 0.24, f: 1600, f1: 120 });
    tone({ wave: 0.5, f: 90, f1: 45, dur: 0.12, vol: 0.1 });
  },
  firewall() {
    tone({ wave: 'sawtooth', f: 55, f1: 110, dur: 0.6, vol: 0.12, attack: 0.15 });
    tone({ wave: 'sawtooth', f: 56, f1: 112, dur: 0.6, vol: 0.1, attack: 0.15 });
    for (let index = 0; index < 14; index += 1) {
      hiss({ at: index * 0.045, dur: 0.02, vol: 0.12, filter: 'bandpass', f: 1500 + Math.random() * 4000 });
    }
  },
  ramCharge() {
    tone({ wave: 'sawtooth', f: 70, f1: 420, dur: 0.75, vol: 0.12, attack: 0.05 });
  },
  ramCrash() {
    hiss({ dur: 0.45, vol: 0.35, f: 2400, f1: 100 });
    tone({ wave: 'sine', f: 110, f1: 30, dur: 0.3, vol: 0.35 });
    [1568, 1318, 1568, 1318, 1568].forEach((f, index) => tone({ wave: 'sine', f, dur: 0.06, vol: 0.06, release: 0.12, at: 0.3 + index * 0.12 }));
  },
  laserCharge() {
    tone({ wave: 'sawtooth', f: 150, f1: 1400, dur: 0.75, vol: 0.06, attack: 0.1 });
  },
  laserBeam() {
    tone({ wave: 0.5, f: 220, dur: 1.25, vol: 0.08, vibrato: [24, 18] });
    tone({ wave: 0.5, f: 331, dur: 1.25, vol: 0.06, vibrato: [24, 22] });
    hiss({ dur: 1.25, vol: 0.05, filter: 'highpass', f: 6000 });
  },
  popup() {
    tone({ wave: 0.5, f: 659, dur: 0.12, vol: 0.08 });
    tone({ wave: 0.5, f: 494, dur: 0.22, vol: 0.08, at: 0.13 });
    tone({ wave: 0.5, f: 466, dur: 0.22, vol: 0.05, at: 0.13, detune: 15 });
  },
  popupLand() {
    tone({ wave: 'sine', f: 160, f1: 60, dur: 0.12, vol: 0.16 });
    hiss({ dur: 0.08, vol: 0.08, f: 3000, f1: 600 });
  },
  virus() {
    for (let index = 0; index < 3; index += 1) {
      tone({ wave: 0.125, f: 1800 + Math.random() * 1600, f1: 900, dur: 0.03, vol: 0.04, at: index * 0.035 });
    }
  },
  bossHit() {
    hiss({ dur: 0.05, vol: 0.08, filter: 'highpass', f: 3500 });
    tone({ wave: 0.5, f: 320, f1: 180, dur: 0.05, vol: 0.04 });
  },
  phaseTwo() {
    tone({ wave: 'sine', f: 900, f1: 50, dur: 0.6, vol: 0.14 });
    for (let index = 0; index < 8; index += 1) {
      hiss({ at: index * 0.05, dur: 0.03, vol: 0.15, filter: 'bandpass', f: 800 + Math.random() * 5000 });
    }
    tone({ wave: 'sine', f: 55, f1: 30, dur: 0.8, vol: 0.4, at: 0.65 });
    for (const note of [45, 52, 58]) tone({ wave: 'sawtooth', f: noteToHz(note), dur: 0.7, vol: 0.06, at: 0.65, attack: 0.2, out: crunch });
  },
  bossDead() {
    glitch(0, 0.5, sfxBus);
    tone({ wave: 'sine', f: 1400, f1: 30, dur: 1.8, vol: 0.14, at: 0.25, release: 0.3 });
    hiss({ at: 0.25, dur: 1.6, vol: 0.12, filter: 'bandpass', f: 5000, f1: 200 });
    tone({ wave: 'sine', f: 9000, dur: 0.02, vol: 0.05, at: 2.2 });
    hiss({ at: 2.2, dur: 0.05, vol: 0.2, f: 900 });
  },

  // the cards
  deal() {
    [0, 0.12, 0.24].forEach((at, index) => {
      hiss({ at, dur: 0.06, vol: 0.12, filter: 'highpass', f: 2500, f1: 7000 });
      tone({ wave: 0.25, f: noteToHz(69 + index * 4), dur: 0.05, vol: 0.05, at: at + 0.03 });
    });
  },
  move() {
    tone({ wave: 0.125, f: 1320, dur: 0.03, vol: 0.06 });
  },
  pick() {
    [72, 76, 79, 84].forEach((note, index) => tone({ wave: 0.25, f: noteToHz(note), dur: 0.05, vol: 0.07, at: index * 0.05 }));
    tone({ wave: 'sine', f: noteToHz(96), dur: 0.02, vol: 0.06, release: 0.6, at: 0.2 });
  },
  jackpot() {
    [69, 73, 76, 81].forEach((note, index) => tone({ wave: 0.25, f: noteToHz(note), dur: 0.09, vol: 0.08, at: 0.25 + index * 0.08 }));
  },
  badLuck() {
    tone({ wave: 'sawtooth', f: 110, f1: 70, dur: 0.5, vol: 0.12, at: 0.25 });
    tone({ wave: 'sawtooth', f: 116, f1: 73, dur: 0.5, vol: 0.1, at: 0.25 });
  },

  // jingles
  fightStart() {
    tone({ wave: 'sine', f: 60, f1: 120, dur: 0.6, vol: 0.2, attack: 0.3 });
    hiss({ dur: 0.6, vol: 0.06, filter: 'bandpass', f: 300, f1: 3000 });
    tone({ wave: 0.5, f: 1760, dur: 0.04, vol: 0.06, at: 0.65 });
    tone({ wave: 0.25, f: noteToHz(57), dur: 0.5, vol: 0.1, at: 0.7, vibrato: [6, 2] });
    tone({ wave: 0.25, f: noteToHz(64), dur: 0.5, vol: 0.06, at: 0.7 });
  },
  gameOver() {
    [[76, 0], [74, 0.28], [72, 0.56], [71, 0.84], [69, 1.12]].forEach(([note, at], index) => {
      tone({ wave: 0.25, f: noteToHz(note), dur: index === 4 ? 0.9 : 0.24, vol: 0.08, at, vibrato: [5, 3] });
    });
    [[45, 0], [41, 0.56], [40, 0.84], [33, 1.12]].forEach(([note, at], index) => {
      tone({ wave: 'triangle', f: noteToHz(note), dur: index === 3 ? 0.9 : 0.26, vol: 0.18, at });
    });
  },
  victory() {
    [[69, 0], [73, 0.12], [76, 0.24], [81, 0.36], [76, 0.6], [81, 0.72]].forEach(([note, at], index) => {
      tone({ wave: 0.25, f: noteToHz(note), dur: index === 5 ? 0.8 : 0.1, vol: 0.08, at, vibrato: index === 5 ? [6, 4] : null });
    });
    [[45, 0], [52, 0.36], [57, 0.72]].forEach(([note, at]) => tone({ wave: 'triangle', f: noteToHz(note), dur: 0.34, vol: 0.18, at }));
    tone({ wave: 'sine', f: noteToHz(93), dur: 0.02, vol: 0.05, release: 1, at: 0.72 });
  },
};

// Sounds that can fire many times a second only play this often (milliseconds).
const MIN_GAP = { shoot: 60, bits: 90, bossHit: 50, slam: 70, popupLand: 60, virus: 80 };
const lastPlayed = {};

// ---------------------------------------------------------------- the boss theme
// Bars: Am Am F G Am Am Bb E. Each bar is 16 steps.
const ROOTS = [45, 45, 41, 43, 45, 45, 46, 40];
const CHORDS = [[0, 3, 7], [0, 3, 7], [0, 4, 7], [0, 4, 7], [0, 3, 7], [0, 3, 7], [0, 4, 7], [0, 4, 7]];
const NOTE_NAMES = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const MELODY_TEXT = `
  E5 - - E5 F5 - E5 - D5 - C5 - D5 - - -
  C5 - - - A4 - - - B4 - C5 - B4 - G#4 -
  A4 - - A4 C5 - F5 - E5 - - - C5 - - -
  D5 - - - B4 - G4 - B4 - D5 - G5 - F5 -
  E5 - - E5 F5 - E5 - D5 - C5 - D5 - E5 -
  A5 - - - G5 - E5 - C5 - - - E5 - - -
  F5 - - - D5 - Bb4 - D5 - F5 - Bb5 - A5 -
  G#5 - - - E5 - - - B4 - - - G#4 - B4 -`;

function noteNumber(name) {
  const match = /^([A-G])([#b]?)(\d)$/.exec(name);
  const sharpOrFlat = match[2] === '#' ? 1 : match[2] === 'b' ? -1 : 0;
  return 12 * (Number(match[3]) + 1) + NOTE_NAMES[match[1]] + sharpOrFlat;
}

// "-" holds the note before it. Each step becomes { note, length } or null.
const MELODY = (() => {
  const tokens = MELODY_TEXT.trim().split(/\s+/);
  return tokens.map((token, index) => {
    if (token === '-') return null;
    let length = 1;
    while (tokens[index + length] === '-') length += 1;
    return { note: noteNumber(token), length };
  });
})();

const BPM = { 1: 128, 2: 152 };

function kick(at, vol) {
  tone({ wave: 'sine', f: 150, f1: 38, dur: 0.12, vol, release: 0.08, at, out: musicBus });
}
function snare(at, vol) {
  hiss({ at, dur: 0.14, vol: vol * 0.7, filter: 'bandpass', f: 1900, out: musicBus });
  tone({ wave: 'triangle', f: 220, f1: 140, dur: 0.05, vol: vol * 0.4, at, out: musicBus });
}
function hat(at, vol, open) {
  hiss({ at, dur: open ? 0.16 : 0.035, vol: vol * 0.3, filter: 'highpass', f: 7500, out: musicBus });
}

// Plays one 16th-note step of the song. at is seconds from now, step is its length.
function playStep(phase, stepNumber, at, step) {
  const bar = Math.floor(stepNumber / 16) % 8;
  const beat = stepNumber % 16;
  const root = ROOTS[bar];
  const chord = CHORDS[bar];
  const melody = MELODY[stepNumber % MELODY.length];

  if (phase === 1) {
    if (beat % 2 === 0) tone({ wave: 'triangle', f: noteToHz(root + (beat % 4 ? 12 : 0)), dur: step * 1.6, vol: 0.2, release: 0.04, at, out: musicBus });
    const arpeggio = [0, 1, 2, 1][beat % 4];
    const octave = beat >= 8 ? 36 : 24;
    tone({ wave: 0.125, f: noteToHz(root + octave + chord[arpeggio]), dur: step * 0.6, vol: 0.03, release: 0.12, at, out: musicBus, toEcho: true });
    if (melody) {
      const hz = noteToHz(melody.note);
      tone({ wave: 0.25, f: hz, dur: melody.length * step - 0.03, vol: 0.075, release: 0.08, at, out: musicBus, toEcho: true, vibrato: [5.5, hz * 0.006] });
    }
    if (beat === 0 || beat === 8 || (beat === 10 && bar % 4 === 3)) kick(at, 0.55);
    if (beat === 4 || beat === 12) snare(at, 0.35);
    if (beat % 2 === 0) hat(at, 0.35, false);
    return;
  }

  // Phase 2: faster, distorted bass, busier drums, glitches every 4 bars.
  const bassJump = [0, 0, 12, 0, 0, 12, 0, 7][beat % 8];
  tone({ wave: 'sawtooth', f: noteToHz(root + bassJump), dur: step * 0.8, vol: 0.12, release: 0.03, at, out: crunch });
  tone({ wave: 'triangle', f: noteToHz(root + bassJump - 12), dur: step * 0.8, vol: 0.14, release: 0.03, at, out: musicBus });
  const arpeggio = [0, 1, 2, 3, 2, 1][beat % 6];
  const interval = arpeggio === 3 ? 12 : chord[arpeggio];
  tone({ wave: 0.25, f: noteToHz(root + 36 + interval), dur: step * 0.5, vol: 0.026, release: 0.06, at, out: musicBus, toEcho: true });
  if (melody) {
    const hz = noteToHz(melody.note);
    tone({ wave: 0.25, f: hz, dur: melody.length * step - 0.02, vol: 0.07, release: 0.06, at, out: musicBus, toEcho: true, vibrato: [6.5, hz * 0.01] });
    tone({ wave: 'sawtooth', f: hz, dur: melody.length * step - 0.02, vol: 0.03, release: 0.06, at, out: crunch, detune: 9 });
  }
  if (beat % 4 === 0 || beat === 14) kick(at, 0.6);
  if (beat === 4 || beat === 12 || (bar === 7 && beat >= 12)) snare(at, 0.4);
  hat(at, beat % 4 === 2 ? 0.45 : 0.25, beat % 4 === 2);
  if (bar % 4 === 3 && beat === 14) glitch(at, 0.35, musicBus);
}

// ---------------------------------------------------------------- the public part
class GameAudio {
  constructor() {
    this.muted = false;
    this.wantedPhase = 0; // the music that should be playing (0 = none)
    this.phase = 0; // the music that is playing
    this.switchTo = 0;
    this.timer = null;
    this.waitingForUnlock = false;
  }

  // Call once. The first key press or click turns sound on.
  listenForUnlock() {
    if (this.waitingForUnlock) return;
    this.waitingForUnlock = true;
    const unlock = () => {
      if (!ctx && !setUp()) return;
      ctx.resume().then(() => {
        window.removeEventListener('keydown', unlock);
        window.removeEventListener('pointerdown', unlock);
        if (this.wantedPhase && !this.timer) this.startLoop(this.wantedPhase);
      });
    };
    window.addEventListener('keydown', unlock);
    window.addEventListener('pointerdown', unlock);
    window.addEventListener('keydown', (event) => {
      if (event.code === 'KeyM' && !event.repeat) this.toggleMute();
    });
  }

  play(name) {
    if (this.muted || !ready() || !SOUNDS[name]) return;
    const now = performance.now();
    if (MIN_GAP[name] && now - (lastPlayed[name] || 0) < MIN_GAP[name]) return;
    lastPlayed[name] = now;
    SOUNDS[name]();
  }

  // One blip per letter, like the boss is typing.
  talk(line) {
    if (this.muted || !ready()) return;
    const letters = line.replace(/\s/g, '').slice(0, 24);
    for (let index = 0; index < letters.length; index += 1) {
      const low = letters[index] === '.' ? -40 : 0;
      tone({ wave: 0.5, f: 150 + Math.random() * 40 + low, dur: 0.035, vol: 0.06, release: 0.02, at: index * 0.05 });
    }
  }

  playMusic(phase) {
    this.wantedPhase = phase;
    this.stopLoop();
    if (ready()) this.startLoop(phase);
  }

  // Phase 2 starts at the next bar, so the beat never stumbles.
  toPhaseTwo() {
    this.wantedPhase = 2;
    if (this.timer) this.switchTo = 2;
  }

  stopMusic() {
    this.wantedPhase = 0;
    this.stopLoop();
  }

  toggleMute() {
    this.muted = !this.muted;
    if (ctx) master.gain.setTargetAtTime(this.muted ? 0 : 1, ctx.currentTime, 0.03);
    return this.muted;
  }

  startLoop(phase) {
    this.phase = phase;
    this.switchTo = 0;
    let stepNumber = 0;
    let nextAt = ctx.currentTime + 0.08;
    // Schedules a little ahead every 25 ms, so timing stays tight even if a frame is slow.
    this.timer = setInterval(() => {
      while (nextAt < ctx.currentTime + 0.12) {
        if (this.switchTo && stepNumber % 16 === 0) {
          this.phase = this.switchTo;
          this.switchTo = 0;
          stepNumber = 0;
        }
        const step = 60 / BPM[this.phase] / 4;
        playStep(this.phase, stepNumber, nextAt - ctx.currentTime, step);
        stepNumber += 1;
        nextAt += step;
      }
    }, 25);
  }

  stopLoop() {
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
    this.phase = 0;
    this.switchTo = 0;
  }
}

export const audio = new GameAudio();

// Lets you test sounds from the browser console: audio.play('slam')
window.audio = audio;

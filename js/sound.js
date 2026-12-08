(function (global) {
  'use strict';

  const AudioCtor = global.AudioContext || global.webkitAudioContext;

  let enabled = true;
  let ctx = null;

  const SOUNDS = {
    move: [
      { freq: 520, end: 660, duration: 0.07, type: 'triangle', gain: 0.14 }
    ],
    turn: [
      { freq: 360, end: 300, duration: 0.06, type: 'sine', gain: 0.12 }
    ],
    collision: [
      { freq: 170, end: 90, duration: 0.18, type: 'sawtooth', gain: 0.16 }
    ],
    win: [
      { freq: 523, duration: 0.12, type: 'triangle', gain: 0.16, delay: 0 },
      { freq: 659, duration: 0.12, type: 'triangle', gain: 0.16, delay: 0.1 },
      { freq: 784, duration: 0.12, type: 'triangle', gain: 0.16, delay: 0.2 },
      { freq: 1047, duration: 0.24, type: 'triangle', gain: 0.18, delay: 0.3 }
    ],
    add: [
      { freq: 600, end: 760, duration: 0.05, type: 'square', gain: 0.08 }
    ],
    remove: [
      { freq: 320, end: 220, duration: 0.05, type: 'square', gain: 0.08 }
    ]
  };

  function ensureContext() {
    if (!AudioCtor) return null;
    if (!ctx) {
      try {
        ctx = new AudioCtor();
      } catch (error) {
        ctx = null;
      }
    }
    if (ctx && ctx.state === 'suspended' && ctx.resume) {
      ctx.resume().catch(() => {});
    }
    return ctx;
  }

  function unlock() {
    ensureContext();
  }

  function playTone(audio, { freq, end, duration, type, gain, delay = 0 }) {
    const startAt = audio.currentTime + delay;
    const osc = audio.createOscillator();
    const volume = audio.createGain();

    osc.type = type || 'sine';
    osc.frequency.setValueAtTime(freq, startAt);
    if (end) osc.frequency.exponentialRampToValueAtTime(end, startAt + duration);

    volume.gain.setValueAtTime(0.0001, startAt);
    volume.gain.exponentialRampToValueAtTime(gain, startAt + 0.01);
    volume.gain.exponentialRampToValueAtTime(0.0001, startAt + duration);

    osc.connect(volume);
    volume.connect(audio.destination);
    osc.start(startAt);
    osc.stop(startAt + duration + 0.02);
  }

  function play(name) {
    if (!enabled) return;
    const tones = SOUNDS[name];
    if (!tones) return;

    const audio = ensureContext();
    if (!audio) return;

    try {
      for (const tone of tones) playTone(audio, tone);
    } catch (error) {
      // 소리는 부가 기능이므로 실패해도 게임은 계속된다.
    }
  }

  function setEnabled(value) {
    enabled = Boolean(value);
    if (enabled) unlock();
  }

  function isEnabled() {
    return enabled;
  }

  const api = { play, unlock, setEnabled, isEnabled };

  if (typeof module === 'object' && module.exports) module.exports = api;
  else (global.BlockMaze = global.BlockMaze || {}).sound = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);

/* Emberbound Deck - Web Audio procedural SFX synthesizer (no external assets) */
var EB = (typeof globalThis !== 'undefined' && globalThis.EB) || {};
if (typeof globalThis !== 'undefined') globalThis.EB = EB;

(function (EB) {
  'use strict';

  var ctx = null;
  var muted = false;

  function ensureCtx() {
    if (muted || typeof window === 'undefined') return null;
    if (!ctx) {
      var AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      try {
        ctx = new AC();
      } catch (e) {
        return null;
      }
    }
    if (ctx && ctx.state === 'suspended' && ctx.resume) {
      try {
        ctx.resume();
      } catch (e2) {}
    }
    return ctx;
  }

  function tone(freq, endFreq, dur, type, gainVal, delay) {
    var ac = ensureCtx();
    if (!ac) return;
    var t0 = ac.currentTime + (delay || 0);
    var osc = ac.createOscillator();
    var g = ac.createGain();
    osc.type = type || 'triangle';
    osc.frequency.setValueAtTime(freq, t0);
    if (endFreq && endFreq !== freq) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(30, endFreq), t0 + dur);
    }
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.linearRampToValueAtTime(gainVal || 0.12, t0 + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(g);
    g.connect(ac.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  function play(kind) {
    if (muted) return;
    if (kind === 'click') {
      tone(520, 680, 0.06, 'sine', 0.08);
    } else if (kind === 'card') {
      tone(340, 620, 0.09, 'triangle', 0.11);
    } else if (kind === 'hit') {
      tone(190, 65, 0.14, 'sawtooth', 0.14);
      tone(420, 140, 0.08, 'triangle', 0.08);
    } else if (kind === 'block') {
      tone(480, 720, 0.12, 'triangle', 0.11);
    } else if (kind === 'buff') {
      tone(440, 880, 0.16, 'sine', 0.1);
    } else if (kind === 'turn') {
      tone(330, 260, 0.14, 'triangle', 0.1);
      tone(260, 196, 0.18, 'sine', 0.09, 0.08);
    } else if (kind === 'coin') {
      tone(784, 1046, 0.09, 'sine', 0.11);
      tone(1046, 1318, 0.14, 'sine', 0.1, 0.06);
    } else if (kind === 'win') {
      tone(440, 440, 0.14, 'triangle', 0.11, 0);
      tone(554, 554, 0.14, 'triangle', 0.11, 0.1);
      tone(659, 659, 0.18, 'triangle', 0.12, 0.2);
      tone(880, 880, 0.32, 'sine', 0.13, 0.32);
    } else if (kind === 'lose') {
      tone(260, 180, 0.24, 'sawtooth', 0.1, 0);
      tone(180, 110, 0.36, 'triangle', 0.12, 0.18);
    }
  }

  function toggleMute() {
    muted = !muted;
    if (!muted) play('click');
    return muted;
  }

  function isMuted() {
    return muted;
  }

  EB.Audio = {
    play: play,
    toggleMute: toggleMute,
    isMuted: isMuted
  };
})(EB);

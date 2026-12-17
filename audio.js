// Short original cues synthesized locally. No audio downloads or background music.
(function () {
  "use strict";

  let context, master;
  let enabled = false;
  let volume = 40;
  const cues = {
    draw: [430, 680],
    pulse: [92, 73],
    land: [350, 523],
    stay: [784, 1047],
    bust: [294, 220, 147, 98],
    freeze: [1319, 1760, 1568, 2093],
    lucky: [523, 659, 784, 1047, 1319, 1568, 2093],
    win: [392, 523, 659, 784, 659, 784, 1047],
    tick: [660],
    time: [880, 660, 880],
  };

  function configure(on, level) {
    enabled = on;
    volume = level;
    if (master) master.gain.value = enabled ? volume / 100 : 0;
  }

  // Create or resume the context only from a user gesture.
  function unlock() {
    if (!enabled) return;
    try {
      if (!context) {
        const Audio = window.AudioContext || window.webkitAudioContext;
        if (!Audio) return;
        context = new Audio();
        master = context.createGain();
        master.gain.value = volume / 100;
        master.connect(context.destination);
      }
      if (context.state === "suspended") context.resume().catch(() => {});
    } catch {
      /* Continue silently if the browser blocks audio. */
    }
  }

  function play(name) {
    if (!enabled || !context || !master || document.hidden || !cues[name])
      return;
    const step =
      {
        pulse: 0.19,
        land: 0.04,
        draw: 0.034,
        win: 0.135,
        freeze: 0.065,
        lucky: 0.085,
      }[name] || 0.105;
    const length =
      {
        pulse: 0.17,
        land: 0.09,
        draw: 0.055,
        tick: 0.045,
        win: 0.31,
        freeze: 0.22,
      }[name] || 0.16;
    const now = context.currentTime;
    cues[name].forEach((frequency, index) => {
      const start = now + index * step;
      const osc = context.createOscillator();
      const gain = context.createGain();
      osc.type = name === "bust" || name === "draw" ? "triangle" : "sine";
      osc.frequency.value = frequency;
      gain.gain.setValueAtTime(0, start);
      gain.gain.linearRampToValueAtTime(
        name === "tick" || name === "pulse" ? 0.09 : 0.22,
        start + 0.006,
      );
      gain.gain.exponentialRampToValueAtTime(0.0001, start + length);
      osc.connect(gain).connect(master);
      osc.start(start);
      osc.stop(start + length + 0.01);
    });
  }

  window.Lucky7Audio = { configure, unlock, play };
})();

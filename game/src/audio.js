// Sound, all of it synthesised: a few oscillators, no audio files to load.
// The context starts on the first gesture, so the title screen stays silent.

/** Builds the sound board; every call is safe before the first gesture. */
export function createAudio() {
  let context = null;
  let master = null;
  let thrustNodes = null;

  function ensure() {
    if (context) return true;
    try {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (!AudioContext) return false;
      context = new AudioContext();
      master = context.createGain();
      master.gain.value = 0.16;
      master.connect(context.destination);
      return true;
    } catch {
      return false;
    }
  }

  function tone(freq, seconds, type, slideTo) {
    if (!ensure()) return;
    try {
      if (context.state === 'suspended') void context.resume();
      const osc = context.createOscillator();
      const gain = context.createGain();
      osc.type = type || 'sine';
      osc.frequency.setValueAtTime(freq, context.currentTime);
      if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, context.currentTime + seconds);
      gain.gain.setValueAtTime(0.6, context.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, context.currentTime + seconds);
      osc.connect(gain);
      gain.connect(master);
      osc.start();
      osc.stop(context.currentTime + seconds);
    } catch {
      // Sound is garnish: a failure here never stops the game.
    }
  }

  return {
    /** The scan's answering ping, high then higher. */
    scanPing() {
      tone(880, 0.18, 'sine', 1320);
    },
    /** A discovery lands: three rising notes. */
    discoveryChime() {
      tone(523, 0.16, 'triangle');
      setTimeout(() => tone(659, 0.16, 'triangle'), 110);
      setTimeout(() => tone(784, 0.3, 'triangle'), 220);
    },
    /** Docking clunks, softly. */
    dockClunk() {
      tone(140, 0.12, 'square', 90);
    },
    /** A credit ticks in while harvesting. */
    harvestTick() {
      tone(1200, 0.05, 'sine');
    },
    /** The mission ends: two low notes. */
    missionEnd() {
      tone(330, 0.3, 'sawtooth', 220);
      setTimeout(() => tone(220, 0.5, 'sawtooth', 147), 280);
    },
    /** The engine's hum while thrusting; call thrustStop when it ends. */
    thrustStart() {
      if (!ensure() || thrustNodes) return;
      try {
        if (context.state === 'suspended') void context.resume();
        const osc = context.createOscillator();
        const gain = context.createGain();
        osc.type = 'sawtooth';
        osc.frequency.value = 55;
        gain.gain.value = 0.05;
        osc.connect(gain);
        gain.connect(master);
        osc.start();
        thrustNodes = { osc, gain };
      } catch {
        thrustNodes = null;
      }
    },
    thrustStop() {
      if (!thrustNodes) return;
      try {
        thrustNodes.gain.gain.setTargetAtTime(0, context.currentTime, 0.05);
        thrustNodes.osc.stop(context.currentTime + 0.2);
      } catch {
        // Already stopped.
      }
      thrustNodes = null;
    },
  };
}

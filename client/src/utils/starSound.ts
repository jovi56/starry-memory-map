// Pure frontend Web Audio synthesizer for starry music-box chimes, cosmic ambient pad,
// wheel ticks, and capsule unlock fanfares — zero external audio files, works offline & in WeChat H5.

let sharedAudioCtx: AudioContext | null = null;

function getAudioCtx(): AudioContext | null {
  try {
    const Ctx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctx) return null;
    if (!sharedAudioCtx) {
      sharedAudioCtx = new Ctx();
    }
    if (sharedAudioCtx.state === 'suspended') {
      sharedAudioCtx.resume().catch(() => {});
    }
    return sharedAudioCtx;
  } catch {
    return null;
  }
}

// Dreamy pentatonic scale (C5, D5, E5, G5, A5, C6, D6, E6, G6)
const PENTATONIC_HZ = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5, 1174.66, 1318.51, 1567.98];

export function playStarChime(stepIndex = 0, volume = 0.14) {
  const ctx = getAudioCtx();
  if (!ctx) return;

  const now = ctx.currentTime;
  const freq = PENTATONIC_HZ[Math.abs(stepIndex) % PENTATONIC_HZ.length];

  // Primary bell sine + sparkling octave overtone
  const osc1 = ctx.createOscillator();
  const osc2 = ctx.createOscillator();
  const gain = ctx.createGain();
  const overtoneGain = ctx.createGain();

  osc1.type = 'sine';
  osc1.frequency.setValueAtTime(freq, now);

  osc2.type = 'triangle';
  osc2.frequency.setValueAtTime(freq * 2, now);

  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.exponentialRampToValueAtTime(volume, now + 0.018);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + 1.55);

  overtoneGain.gain.setValueAtTime(0.0001, now);
  overtoneGain.gain.exponentialRampToValueAtTime(volume * 0.25, now + 0.012);
  overtoneGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.65);

  osc1.connect(gain);
  osc2.connect(overtoneGain);
  overtoneGain.connect(gain);
  gain.connect(ctx.destination);

  osc1.start(now);
  osc2.start(now);
  osc1.stop(now + 1.65);
  osc2.stop(now + 0.72);
}

export function playConstellationChord(volume = 0.12) {
  const ctx = getAudioCtx();
  if (!ctx) return;
  const notes = [523.25, 659.25, 783.99, 1046.5, 1318.51]; // Cmaj9 starry shimmer
  notes.forEach((hz, idx) => {
    const start = ctx.currentTime + idx * 0.095;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = idx % 2 === 0 ? 'sine' : 'triangle';
    osc.frequency.setValueAtTime(hz, start);

    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(volume * (1 - idx * 0.1), start + 0.025);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + 2.1);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(start);
    osc.stop(start + 2.2);
  });
}

export function playWheelTick() {
  const ctx = getAudioCtx();
  if (!ctx) return;
  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'triangle';
  osc.frequency.setValueAtTime(920, now);
  osc.frequency.exponentialRampToValueAtTime(420, now + 0.035);
  gain.gain.setValueAtTime(0.08, now);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.045);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + 0.05);
}

export function playWinFanfare() {
  playConstellationChord(0.15);
}

// Gentle warm cosmic pad controller for Star-Trail Replay
export class CosmicAmbientPad {
  private oscs: OscillatorNode[] = [];
  private masterGain: GainNode | null = null;
  private running = false;

  start() {
    if (this.running) return;
    const ctx = getAudioCtx();
    if (!ctx) return;
    this.running = true;

    const master = ctx.createGain();
    master.gain.setValueAtTime(0.0001, ctx.currentTime);
    master.gain.linearRampToValueAtTime(0.035, ctx.currentTime + 1.4);

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(620, ctx.currentTime);

    filter.connect(master);
    master.connect(ctx.destination);

    // Warm C3 + G3 + D4 open cosmic fifth pad
    const freqs = [130.81, 196.0, 293.66];
    this.oscs = freqs.map((f, idx) => {
      const osc = ctx.createOscillator();
      osc.type = idx === 0 ? 'sine' : 'triangle';
      osc.frequency.setValueAtTime(f, ctx.currentTime);
      osc.connect(filter);
      osc.start();
      return osc;
    });
    this.masterGain = master;
  }

  stop() {
    if (!this.running) return;
    this.running = false;
    const ctx = sharedAudioCtx;
    if (this.masterGain && ctx) {
      const now = ctx.currentTime;
      this.masterGain.gain.cancelScheduledValues(now);
      this.masterGain.gain.setTargetAtTime(0.0001, now, 0.25);
    }
    const oldOscs = this.oscs;
    this.oscs = [];
    this.masterGain = null;
    setTimeout(() => {
      oldOscs.forEach((o) => {
        try {
          o.stop();
          o.disconnect();
        } catch {
          // ignore
        }
      });
    }, 650);
  }
}

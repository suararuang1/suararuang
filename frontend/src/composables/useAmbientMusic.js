import { onUnmounted, ref } from "vue";

// Singleton state agar musik piano tetap konsisten saat berpindah halaman
const isPlaying = ref(false);
const userTurnedOff = ref(false);

let audioCtx = null;
let masterGain = null;
let loopTimer = null;
let barIndex = 0;
let autoUnlockBound = false;

// Pola musik piano tenang (4 bar, masing-masing 4 ketuk @ 75 BPM = 3200ms per bar)
// Setiap event: [beatOffset (0..4), freqHz, durationSec, velocity]
const PIANO_BARS = [
  // Bar 1: Cmaj7 (tangan kiri arpeggio + melodi kanan)
  [
    [0.0, 130.81, 2.8, 0.72], // C3
    [0.0, 523.25, 1.8, 0.92], // C5
    [0.5, 196.0, 1.8, 0.58],  // G3
    [1.0, 329.63, 1.6, 0.65], // E4
    [1.0, 659.25, 1.6, 0.95], // E5
    [1.5, 392.0, 1.5, 0.6],   // G4
    [2.0, 783.99, 1.8, 1.0],  // G5
    [2.5, 329.63, 1.4, 0.58], // E4
    [3.0, 659.25, 1.6, 0.88], // E5
    [3.5, 587.33, 1.4, 0.82]  // D5
  ],
  // Bar 2: Am7
  [
    [0.0, 110.0, 2.8, 0.72],  // A2
    [0.0, 523.25, 1.8, 0.92], // C5
    [0.5, 164.81, 1.8, 0.58], // E3
    [1.0, 261.63, 1.6, 0.65], // C4
    [1.0, 440.0, 1.7, 0.88],  // A4
    [1.5, 329.63, 1.5, 0.6],  // E4
    [2.0, 523.25, 1.8, 0.95], // C5
    [2.5, 261.63, 1.4, 0.58], // C4
    [3.0, 493.88, 1.5, 0.86], // B4
    [3.5, 440.0, 1.5, 0.82]   // A4
  ],
  // Bar 3: Fmaj7
  [
    [0.0, 87.31, 2.8, 0.72],  // F2
    [0.0, 349.23, 1.8, 0.9],  // F4
    [0.5, 174.61, 1.8, 0.58], // F3
    [1.0, 220.0, 1.6, 0.65],  // A3
    [1.0, 440.0, 1.6, 0.9],   // A4
    [1.5, 261.63, 1.5, 0.6],  // C4
    [2.0, 523.25, 1.9, 0.98], // C5
    [2.5, 329.63, 1.4, 0.6],  // E4
    [3.0, 587.33, 1.6, 0.9],  // D5
    [3.5, 523.25, 1.4, 0.84]  // C5
  ],
  // Bar 4: G6 -> G
  [
    [0.0, 98.0, 2.8, 0.72],   // G2
    [0.0, 493.88, 1.8, 0.92], // B4
    [0.5, 196.0, 1.8, 0.58],  // G3
    [1.0, 293.66, 1.6, 0.65], // D4
    [1.0, 392.0, 1.6, 0.88],  // G4
    [1.5, 329.63, 1.5, 0.6],  // E4
    [2.0, 587.33, 2.2, 0.96], // D5
    [2.5, 293.66, 1.4, 0.58], // D4
    [3.0, 493.88, 1.6, 0.85], // B4
    [3.5, 392.0, 1.6, 0.82]   // G4
  ]
];

const BEAT_SEC = 0.8; // 75 BPM -> 1 bar (4 beat) = 3.2 detik

function ensureAudioContext() {
  if (audioCtx) return audioCtx;
  const AudioCtx = window.AudioContext || window.webkitAudioContext;
  if (!AudioCtx) return null;

  audioCtx = new AudioCtx();
  masterGain = audioCtx.createGain();
  masterGain.gain.value = 0.0001;

  const compressor = audioCtx.createDynamicsCompressor();
  compressor.threshold.value = -12;
  compressor.knee.value = 16;
  compressor.ratio.value = 3.5;
  compressor.attack.value = 0.005;
  compressor.release.value = 0.2;

  masterGain.connect(compressor);
  compressor.connect(audioCtx.destination);
  return audioCtx;
}

/**
 * Mensintesis 1 tuts piano akustik (serangan palu cepat + peluruhan harmonik alami).
 */
function playPianoNote(startOffsetSec, freq, durationSec, velocity = 0.85) {
  if (!audioCtx || !masterGain || audioCtx.state !== "running") return;

  const now = audioCtx.currentTime + startOffsetSec;

  // Filter per nada: cerah sesaat saat tuts dipukul, lalu hangat memudar
  const toneFilter = audioCtx.createBiquadFilter();
  toneFilter.type = "lowpass";
  toneFilter.frequency.setValueAtTime(Math.min(4200, freq * 6), now);
  toneFilter.frequency.exponentialRampToValueAtTime(Math.max(480, freq * 2.1), now + 0.55);

  const noteGain = audioCtx.createGain();
  const peak = 0.32 * velocity;
  noteGain.gain.setValueAtTime(0.0001, now);
  noteGain.gain.linearRampToValueAtTime(peak, now + 0.012); // Attack tuts piano cepat (12ms)
  noteGain.gain.exponentialRampToValueAtTime(peak * 0.36, now + 0.28);
  noteGain.gain.exponentialRampToValueAtTime(0.0001, now + durationSec);

  // Fundamental (triangle) + harmonik oktaf 2x & 3x (sine)
  const osc1 = audioCtx.createOscillator();
  osc1.type = "triangle";
  osc1.frequency.setValueAtTime(freq, now);

  const osc2 = audioCtx.createOscillator();
  osc2.type = "sine";
  osc2.frequency.setValueAtTime(freq * 2, now);
  const g2 = audioCtx.createGain();
  g2.gain.setValueAtTime(0.38, now);
  g2.gain.exponentialRampToValueAtTime(0.05, now + 0.6);

  const osc3 = audioCtx.createOscillator();
  osc3.type = "sine";
  osc3.frequency.setValueAtTime(freq * 3, now);
  const g3 = audioCtx.createGain();
  g3.gain.setValueAtTime(0.14, now);
  g3.gain.exponentialRampToValueAtTime(0.01, now + 0.3);

  osc1.connect(toneFilter);
  osc2.connect(g2);
  g2.connect(toneFilter);
  osc3.connect(g3);
  g3.connect(toneFilter);

  toneFilter.connect(noteGain);
  noteGain.connect(masterGain);

  const stopTime = now + durationSec + 0.05;
  osc1.start(now);
  osc2.start(now);
  osc3.start(now);
  osc1.stop(stopTime);
  osc2.stop(stopTime);
  osc3.stop(stopTime);
}

function playCurrentBar() {
  if (!audioCtx || !masterGain || audioCtx.state !== "running") return;
  const bar = PIANO_BARS[barIndex % PIANO_BARS.length];
  barIndex++;

  for (const [beat, freq, dur, vel] of bar) {
    playPianoNote(beat * BEAT_SEC, freq, dur, vel);
  }
}

function startScheduler() {
  if (loopTimer) return;
  playCurrentBar();
  loopTimer = setInterval(playCurrentBar, 4 * BEAT_SEC * 1000);
}

function stopScheduler() {
  if (loopTimer) {
    clearInterval(loopTimer);
    loopTimer = null;
  }
}

async function startMusic() {
  const ctx = ensureAudioContext();
  if (!ctx) return false;

  if (ctx.state === "suspended") {
    try {
      await Promise.race([
        ctx.resume(),
        new Promise((resolve) => setTimeout(resolve, 150))
      ]);
    } catch {
      return false;
    }
  }

  if (ctx.state !== "running") return false;

  const now = ctx.currentTime;
  masterGain.gain.cancelScheduledValues(now);
  masterGain.gain.setValueAtTime(Math.max(masterGain.gain.value, 0.0001), now);
  masterGain.gain.linearRampToValueAtTime(0.95, now + 0.25);

  startScheduler();
  isPlaying.value = true;
  return true;
}

async function stopMusic() {
  if (!audioCtx || !masterGain) {
    isPlaying.value = false;
    return;
  }

  const now = audioCtx.currentTime;
  masterGain.gain.cancelScheduledValues(now);
  masterGain.gain.setValueAtTime(Math.max(masterGain.gain.value, 0.0001), now);
  masterGain.gain.linearRampToValueAtTime(0.0001, now + 0.3);

  stopScheduler();
  isPlaying.value = false;

  setTimeout(() => {
    if (!isPlaying.value && audioCtx && audioCtx.state === "running") {
      audioCtx.suspend().catch(() => {});
    }
  }, 350);
}

export function useAmbientMusic() {
  async function toggleMusic() {
    if (isPlaying.value) {
      userTurnedOff.value = true;
      await stopMusic();
    } else {
      userTurnedOff.value = false;
      await startMusic();
    }
  }

  async function initAutoplay() {
    if (userTurnedOff.value || isPlaying.value) return;
    const started = await startMusic();

    if (!started && !autoUnlockBound) {
      autoUnlockBound = true;
      const events = ["click", "touchend", "keydown"];

      const removeListeners = () => {
        events.forEach((ev) => document.removeEventListener(ev, unlock));
        autoUnlockBound = false;
      };

      const unlock = async (e) => {
        if (e.target?.closest?.(".music-toggle")) {
          removeListeners();
          return;
        }
        if (userTurnedOff.value || isPlaying.value) {
          removeListeners();
          return;
        }
        const ok = await startMusic();
        if (ok) {
          removeListeners();
        }
      };

      events.forEach((ev) => document.addEventListener(ev, unlock, { passive: true }));
    }
  }

  onUnmounted(() => {
    // Tetap biarkan musik berjalan saat berpindah halaman kecuali dimatikan
  });

  return {
    isPlaying,
    toggleMusic,
    initAutoplay
  };
}

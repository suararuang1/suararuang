import { onUnmounted, ref } from "vue";

// Singleton state agar musik tetap konsisten saat berpindah halaman
const isPlaying = ref(false);
const userTurnedOff = ref(false);

let audioCtx = null;
let masterGain = null;
let noiseSource = null;
let chordTimer = null;
let chordIndex = 0;
let autoUnlockBound = false;

// Progresi akor ambient hangat (Cmaj9 -> Am9 -> Fmaj9 -> G6)
const CHORDS = [
  [261.63, 329.63, 392.0, 493.88, 587.33], // Cmaj9
  [220.0, 261.63, 329.63, 392.0, 493.88],  // Am9
  [174.61, 220.0, 261.63, 329.63, 392.0],  // Fmaj9
  [196.0, 246.94, 293.66, 329.63, 440.0]   // G6
];

function ensureAudioContext() {
  if (audioCtx) return audioCtx;
  const AudioCtx = window.AudioContext || window.webkitAudioContext;
  if (!AudioCtx) return null;

  audioCtx = new AudioCtx();
  masterGain = audioCtx.createGain();
  masterGain.gain.value = 0.0001;

  // Low-pass filter hangat agar suara lembut seperti ruang baca
  const warmthFilter = audioCtx.createBiquadFilter();
  warmthFilter.type = "lowpass";
  warmthFilter.frequency.value = 540;
  warmthFilter.Q.value = 0.7;

  masterGain.connect(warmthFilter);
  warmthFilter.connect(audioCtx.destination);
  return audioCtx;
}

function startGentleAmbience() {
  if (!audioCtx || noiseSource) return;

  // Lapisan udara ruangan lembut (brownish noise volume sangat rendah)
  const bufferSize = audioCtx.sampleRate * 3;
  const buffer = audioCtx.createBuffer(1, bufferSize, audioCtx.sampleRate);
  const data = buffer.getChannelData(0);
  let lastOut = 0;
  for (let i = 0; i < bufferSize; i++) {
    const white = Math.random() * 2 - 1;
    data[i] = (lastOut + 0.02 * white) / 1.02;
    lastOut = data[i];
    data[i] *= 0.8;
  }

  noiseSource = audioCtx.createBufferSource();
  noiseSource.buffer = buffer;
  noiseSource.loop = true;

  const noiseFilter = audioCtx.createBiquadFilter();
  noiseFilter.type = "lowpass";
  noiseFilter.frequency.value = 260;

  const noiseGain = audioCtx.createGain();
  noiseGain.gain.value = 0.035;

  noiseSource.connect(noiseFilter);
  noiseFilter.connect(noiseGain);
  noiseGain.connect(masterGain);
  noiseSource.start();
}

function playPadChord() {
  if (!audioCtx || !masterGain || audioCtx.state !== "running") return;

  const now = audioCtx.currentTime;
  const notes = CHORDS[chordIndex % CHORDS.length];
  chordIndex++;

  notes.forEach((freq, idx) => {
    const osc = audioCtx.createOscillator();
    const noteGain = audioCtx.createGain();

    osc.type = idx % 2 === 0 ? "sine" : "triangle";
    osc.frequency.setValueAtTime(freq, now);
    // Sedikit detune agar terdengar seperti pad akustik hangat
    osc.detune.setValueAtTime(idx % 2 === 0 ? -4 : 4, now);

    const peak = idx === 0 ? 0.09 : 0.045;
    noteGain.gain.setValueAtTime(0.0001, now);
    noteGain.gain.linearRampToValueAtTime(peak, now + 1.2);
    noteGain.gain.exponentialRampToValueAtTime(0.0001, now + 4.4);

    osc.connect(noteGain);
    noteGain.connect(masterGain);

    osc.start(now);
    osc.stop(now + 4.6);
  });
}

function startScheduler() {
  if (chordTimer) return;
  playPadChord();
  chordTimer = setInterval(playPadChord, 4000);
}

function stopScheduler() {
  if (chordTimer) {
    clearInterval(chordTimer);
    chordTimer = null;
  }
}

async function startMusic() {
  const ctx = ensureAudioContext();
  if (!ctx) return false;

  if (ctx.state === "suspended") {
    try {
      await ctx.resume();
    } catch {
      return false;
    }
  }

  if (ctx.state !== "running") return false;

  startGentleAmbience();
  const now = ctx.currentTime;
  masterGain.gain.cancelScheduledValues(now);
  masterGain.gain.setValueAtTime(Math.max(masterGain.gain.value, 0.0001), now);
  masterGain.gain.linearRampToValueAtTime(0.28, now + 1.0);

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
  masterGain.gain.linearRampToValueAtTime(0.0001, now + 0.45);

  stopScheduler();
  isPlaying.value = false;

  setTimeout(() => {
    if (!isPlaying.value && audioCtx && audioCtx.state === "running") {
      audioCtx.suspend().catch(() => {});
    }
  }, 500);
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
      const unlock = async () => {
        document.removeEventListener("pointerdown", unlock);
        document.removeEventListener("keydown", unlock);
        autoUnlockBound = false;
        if (!userTurnedOff.value && !isPlaying.value) {
          await startMusic();
        }
      };
      document.addEventListener("pointerdown", unlock, { once: true });
      document.addEventListener("keydown", unlock, { once: true });
    }
  }

  onUnmounted(() => {
    // Tetap biarkan musik berjalan saat user berpindah halaman kecuali dimatikan
  });

  return {
    isPlaying,
    toggleMusic,
    initAutoplay
  };
}

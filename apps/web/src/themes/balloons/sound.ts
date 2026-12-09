import { useSettingsStore } from '../../stores/settingsStore';

// OPEN-QUESTION Q12: sounds are synthesised in code, so there is no third-party asset to license.
// If recorded sounds are wanted later, add them to public/sounds/balloons/ with a LICENSES.md.

/** The sounds this theme can make. */
export type SoundName = 'pop' | 'win';

const POP_NOISE_SECONDS = 0.07;
const POP_THUMP_SECONDS = 0.09;
const WIN_NOTES_HZ = [523.25, 659.25, 783.99];
const WIN_NOTE_SECONDS = 0.14;
const MASTER_GAIN = 0.25;
const SILENT_GAIN = 0.001;

let audioContext: AudioContext | null = null;

/** Created on the first sound, which only happens after a player action (autoplay rules). */
function getAudioContext(): AudioContext | null {
  if (audioContext === null && typeof AudioContext !== 'undefined') {
    audioContext = new AudioContext();
  }
  return audioContext;
}

function playPop(context: AudioContext): void {
  const now = context.currentTime;
  const noiseLength = Math.ceil(context.sampleRate * POP_NOISE_SECONDS);
  const noiseBuffer = context.createBuffer(1, noiseLength, context.sampleRate);
  const samples = noiseBuffer.getChannelData(0);
  for (let i = 0; i < noiseLength; i++) {
    samples[i] = Math.random() * 2 - 1;
  }
  const noise = context.createBufferSource();
  noise.buffer = noiseBuffer;
  const noiseGain = context.createGain();
  noiseGain.gain.setValueAtTime(MASTER_GAIN, now);
  noiseGain.gain.exponentialRampToValueAtTime(SILENT_GAIN, now + POP_NOISE_SECONDS);
  noise.connect(noiseGain).connect(context.destination);
  noise.start(now);

  const thump = context.createOscillator();
  thump.frequency.setValueAtTime(420, now);
  thump.frequency.exponentialRampToValueAtTime(90, now + POP_THUMP_SECONDS);
  const thumpGain = context.createGain();
  thumpGain.gain.setValueAtTime(MASTER_GAIN, now);
  thumpGain.gain.exponentialRampToValueAtTime(SILENT_GAIN, now + POP_THUMP_SECONDS);
  thump.connect(thumpGain).connect(context.destination);
  thump.start(now);
  thump.stop(now + POP_THUMP_SECONDS);
}

function playWin(context: AudioContext): void {
  const now = context.currentTime;
  WIN_NOTES_HZ.forEach((frequency, index) => {
    const start = now + index * WIN_NOTE_SECONDS;
    const end = start + WIN_NOTE_SECONDS * 1.5;
    const oscillator = context.createOscillator();
    oscillator.frequency.value = frequency;
    const gain = context.createGain();
    gain.gain.setValueAtTime(MASTER_GAIN, start);
    gain.gain.exponentialRampToValueAtTime(SILENT_GAIN, end);
    oscillator.connect(gain).connect(context.destination);
    oscillator.start(start);
    oscillator.stop(end);
  });
}

/** Returns a function that plays a sound, but only while the "sound" setting is on. */
export function useSound(): (name: SoundName) => void {
  const { settings } = useSettingsStore();

  return (name) => {
    if (!settings.sound) {
      return;
    }
    const context = getAudioContext();
    if (context === null) {
      return;
    }
    void context.resume();
    if (name === 'pop') {
      playPop(context);
    } else {
      playWin(context);
    }
  };
}

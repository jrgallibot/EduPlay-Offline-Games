import { Platform } from 'react-native';
import * as Haptics from 'expo-haptics';
import { Audio } from 'expo-av';
import * as Speech from 'expo-speech';
import * as FileSystem from 'expo-file-system/legacy';
import { getNoteFrequency } from './tonePlayer';
import { getWavBase64 } from './wavTone';
import { animalSoundAssets } from './animalSoundAssets';
import { getSetting, setSetting } from '../database/db';

let backgroundMusic: Audio.Sound | null = null;
let winSound: Audio.Sound | null = null;
let loseSound: Audio.Sound | null = null;
let isMusicEnabled = true;
let musicPlaying = false;
let musicLoopTimeout: ReturnType<typeof setTimeout> | null = null;
let pendingResumeTimeout: ReturnType<typeof setTimeout> | null = null;
let lastFailureTime = 0;
const FAILURE_MUSIC_COOLDOWN = 2500;

// Shared Web Audio API context for crisp, zero-latency musical tones on web
let webAudioCtx: AudioContext | null = null;

function getWebAudioContext(): AudioContext | null {
  if (Platform.OS !== 'web' || typeof window === 'undefined') return null;
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;
    if (!webAudioCtx) {
      webAudioCtx = new AudioCtx();
    }
    if (webAudioCtx.state === 'suspended') {
      webAudioCtx.resume().catch(() => {});
    }
    return webAudioCtx;
  } catch {
    return null;
  }
}

function playWebTone(frequency: number, durationMs: number, volume: number = 0.14): boolean {
  const ctx = getWebAudioContext();
  if (!ctx) return false;
  try {
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(frequency, now);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(volume, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + Math.max(0.06, durationMs / 1000));
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + Math.max(0.07, durationMs / 1000 + 0.02));
    return true;
  } catch {
    return false;
  }
}

function clearScheduledAudioTimers() {
  if (musicLoopTimeout) {
    clearTimeout(musicLoopTimeout);
    musicLoopTimeout = null;
  }
  if (pendingResumeTimeout) {
    clearTimeout(pendingResumeTimeout);
    pendingResumeTimeout = null;
  }
}

export const loadSoundSetting = () => {
  try {
    const saved = getSetting('sound_enabled');
    isMusicEnabled = saved !== '0';
  } catch {
    isMusicEnabled = true;
  }
};

export const getSoundEnabled = (): boolean => isMusicEnabled;

export const initializeAudio = async () => {
  if (Platform.OS === 'web') return;
  try {
    await Audio.setAudioModeAsync({
      playsInSilentModeIOS: true,
      staysActiveInBackground: false,
      shouldDuckAndroid: true,
      allowsRecordingIOS: false,
      interruptionModeIOS: 1,
      interruptionModeAndroid: 1,
      playThroughEarpieceAndroid: false,
    });
  } catch (error) {
    console.log('Audio initialization error:', error);
  }
};

const playNote = async (
  note: string,
  octave: number,
  duration: number = 200,
  syllable: string = 'e',
  forcePlay?: boolean
) => {
  if (!forcePlay && !isMusicEnabled) return;
  try {
    const frequency = getNoteFrequency(note, octave);

    if (Platform.OS === 'web') {
      playWebTone(frequency, duration, 0.14);
      return;
    }

    const pitch = Math.max(0.6, Math.min(2.0, 1.0 + (frequency - 440) / 2200));
    const stopAt = Math.min(duration, 220);
    try {
      await Speech.speak(syllable, {
        pitch,
        rate: syllable === 'la' ? 1.4 : 2.2,
        volume: 1.0,
        language: 'en',
      });
      setTimeout(() => {
        try {
          Speech.stop();
        } catch {}
      }, stopAt);
    } catch {
      // fallback: haptic only
    }
    try {
      await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    } catch {}
  } catch {
    try {
      await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    } catch {}
  }
};

export const playGameNote = async (note: string, octave: number = 5, duration: number = 180) => {
  await playNote(note, octave, duration);
};

export const startBackgroundMusic = async () => {
  try {
    if (!isMusicEnabled || musicPlaying) return;

    await stopBackgroundMusic();
    await initializeAudio();
    musicPlaying = true;

    // Gentle cheerful melody loop
    const ringtoneMelody = [
      { note: 'C', octave: 4, duration: 300 },
      { note: 'E', octave: 4, duration: 300 },
      { note: 'G', octave: 4, duration: 300 },
      { note: 'E', octave: 4, duration: 300 },
      { note: 'A', octave: 4, duration: 320 },
      { note: 'G', octave: 4, duration: 400 },
      { note: 'F', octave: 4, duration: 300 },
      { note: 'E', octave: 4, duration: 300 },
      { note: 'D', octave: 4, duration: 300 },
      { note: 'C', octave: 4, duration: 450 },
    ];

    const PAUSE_BETWEEN_LOOPS = 3000;

    const playMusicLoop = async () => {
      if (!isMusicEnabled || !musicPlaying) return;
      try {
        for (const n of ringtoneMelody) {
          if (!isMusicEnabled || !musicPlaying) return;
          if (Platform.OS === 'web') {
            playWebTone(getNoteFrequency(n.note, n.octave), n.duration, 0.05);
            await new Promise((resolve) => setTimeout(resolve, n.duration + 90));
          } else {
            await playNote(n.note, n.octave, n.duration, 'la');
            await new Promise((resolve) => setTimeout(resolve, 60));
          }
        }
        if (isMusicEnabled && musicPlaying) {
          musicLoopTimeout = setTimeout(() => {
            musicLoopTimeout = null;
            playMusicLoop();
          }, PAUSE_BETWEEN_LOOPS);
        }
      } catch {
        // stop quietly
      }
    };

    // On web, wait slightly so user interaction unlocks AudioContext cleanly
    musicLoopTimeout = setTimeout(() => {
      musicLoopTimeout = null;
      playMusicLoop();
    }, 600);
  } catch (error) {
    console.log('Error starting background music:', error);
    musicPlaying = false;
  }
};

export const stopBackgroundMusic = async () => {
  try {
    musicPlaying = false;
    clearScheduledAudioTimers();

    try {
      await Speech.stop();
    } catch {}

    if (backgroundMusic) {
      await backgroundMusic.stopAsync();
      await backgroundMusic.unloadAsync();
      backgroundMusic = null;
    }
  } catch (error) {
    console.log('Error stopping background music:', error);
  }
};

export const playWinMusic = async () => {
  try {
    await stopBackgroundMusic();
    if (winSound) {
      await winSound.unloadAsync();
      winSound = null;
    }
    if (!isMusicEnabled) return;
    const victoryNotes = [
      { note: 'C', octave: 5, duration: 180 },
      { note: 'E', octave: 5, duration: 180 },
      { note: 'G', octave: 5, duration: 180 },
      { note: 'C', octave: 6, duration: 420 },
    ];
    for (const note of victoryNotes) {
      await playNote(note.note, note.octave, note.duration);
      await new Promise((resolve) => setTimeout(resolve, 140));
    }
    pendingResumeTimeout = setTimeout(() => {
      pendingResumeTimeout = null;
      startBackgroundMusic();
    }, 2200);
  } catch (error) {
    console.log('Error playing win music:', error);
  }
};

export const playLoseMusic = async () => {
  try {
    const now = Date.now();
    if (now - lastFailureTime < FAILURE_MUSIC_COOLDOWN) return;
    lastFailureTime = now;
    await stopBackgroundMusic();
    if (loseSound) {
      await loseSound.unloadAsync();
      loseSound = null;
    }
    if (!isMusicEnabled) return;
    const failureNotes = [
      { note: 'C', octave: 4, duration: 200 },
      { note: 'A', octave: 3, duration: 200 },
      { note: 'F', octave: 3, duration: 300 },
    ];
    for (const note of failureNotes) {
      await playNote(note.note, note.octave, note.duration);
      await new Promise((resolve) => setTimeout(resolve, 160));
    }
    pendingResumeTimeout = setTimeout(() => {
      pendingResumeTimeout = null;
      startBackgroundMusic();
    }, 1500);
  } catch (error) {
    console.log('Error playing lose music:', error);
  }
};

const ANIMAL_TONES: Record<string, { note: string; octave: number; duration: number }[]> = {
  cow: [
    { note: 'G', octave: 2, duration: 450 },
    { note: 'C', octave: 2, duration: 500 },
  ],
  dog: [
    { note: 'C', octave: 3, duration: 120 },
    { note: 'C', octave: 3, duration: 140 },
  ],
  cat: [
    { note: 'E', octave: 4, duration: 160 },
    { note: 'G', octave: 4, duration: 160 },
    { note: 'A', octave: 4, duration: 280 },
  ],
  pig: [
    { note: 'G', octave: 2, duration: 220 },
    { note: 'C', octave: 3, duration: 200 },
  ],
  chicken: [
    { note: 'A', octave: 4, duration: 100 },
    { note: 'G', octave: 4, duration: 100 },
  ],
  sheep: [{ note: 'E', octave: 3, duration: 500 }],
  duck: [
    { note: 'A', octave: 5, duration: 120 },
    { note: 'A', octave: 5, duration: 120 },
  ],
  frog: [
    { note: 'C', octave: 3, duration: 140 },
    { note: 'G', octave: 4, duration: 120 },
    { note: 'C', octave: 3, duration: 160 },
  ],
};

export const playAnimalSound = async (animalKey: string) => {
  const key = animalKey.toLowerCase();
  try {
    await Speech.stop();
  } catch {}

  const asset = animalSoundAssets[key];
  if (asset != null) {
    try {
      const { sound } = await Audio.Sound.createAsync(asset);
      await sound.playAsync();
      await new Promise((r) => setTimeout(r, 1400));
      await sound.unloadAsync();
      return;
    } catch {
      // fall through to tone fallback
    }
  }

  const sequence = ANIMAL_TONES[key];
  if (!sequence) return;

  if (Platform.OS === 'web') {
    for (const item of sequence) {
      playWebTone(getNoteFrequency(item.note, item.octave), item.duration, 0.2);
      await new Promise((r) => setTimeout(r, item.duration + 80));
    }
    return;
  }

  const useDataUri = !FileSystem.cacheDirectory;
  try {
    for (let i = 0; i < sequence.length; i++) {
      const { note, octave, duration } = sequence[i];
      const frequency = getNoteFrequency(note, octave);
      const base64 = getWavBase64(frequency, duration, 0.3);
      const uri = useDataUri
        ? `data:audio/wav;base64,${base64}`
        : `${FileSystem.cacheDirectory}animal_tone_${Date.now()}_${i}.wav`;
      if (!useDataUri) {
        await FileSystem.writeAsStringAsync(uri, base64, {
          encoding: FileSystem.EncodingType.Base64,
        });
      }
      const { sound } = await Audio.Sound.createAsync({ uri });
      await sound.playAsync();
      await new Promise((r) => setTimeout(r, duration + 80));
      await sound.unloadAsync();
      if (i < sequence.length - 1) {
        await new Promise((r) => setTimeout(r, 80));
      }
    }
  } catch {
    // ignore
  }
};

export const playSoundEffect = async (type: 'correct' | 'wrong' | 'win' | 'click') => {
  if (!isMusicEnabled) return;
  try {
    switch (type) {
      case 'correct':
        await playNote('E', 5, 110);
        if (Platform.OS === 'web') {
          setTimeout(() => playWebTone(getNoteFrequency('G', 5), 140, 0.14), 90);
        } else {
          await playNote('G', 5, 120);
        }
        break;
      case 'wrong':
        await playNote('C', 3, 180);
        break;
      case 'win':
        await playNote('C', 6, 220);
        break;
      case 'click':
        await playNote('C', 5, 75);
        break;
      default:
        await playNote('C', 4, 80);
    }
  } catch {
    try {
      await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    } catch {}
  }
};

export const setMusicEnabled = (enabled: boolean) => {
  isMusicEnabled = enabled;
  setSetting('sound_enabled', enabled ? '1' : '0');
  if (!enabled) {
    stopBackgroundMusic();
  }
};

export const cleanupAudio = async () => {
  clearScheduledAudioTimers();
  try {
    await Speech.stop();
  } catch {}
  await stopBackgroundMusic();
  if (winSound) {
    try {
      await winSound.unloadAsync();
    } catch {}
    winSound = null;
  }
  if (loseSound) {
    try {
      await loseSound.unloadAsync();
    } catch {}
    loseSound = null;
  }
};

let soundObjects: { [key: string]: Audio.Sound } = {};

export const loadSound = async (key: string, source: any) => {
  try {
    const { sound } = await Audio.Sound.createAsync(source);
    soundObjects[key] = sound;
  } catch (error) {
    console.error(`Error loading sound ${key}:`, error);
  }
};

export const playSound = async (key: string) => {
  try {
    const sound = soundObjects[key];
    if (sound) {
      await sound.replayAsync();
    }
  } catch (error) {
    console.error(`Error playing sound ${key}:`, error);
  }
};

export const stopSound = async (key: string) => {
  try {
    const sound = soundObjects[key];
    if (sound) {
      await sound.stopAsync();
    }
  } catch (error) {
    console.error(`Error stopping sound ${key}:`, error);
  }
};

export const unloadAllSounds = async () => {
  try {
    for (const key in soundObjects) {
      await soundObjects[key].unloadAsync();
    }
    soundObjects = {};
  } catch (error) {
    console.error('Error unloading sounds:', error);
  }
};

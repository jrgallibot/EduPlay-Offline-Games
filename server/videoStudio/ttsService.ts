/**
 * Multi-Provider AI Voice Narration (TTS) Adapter & Background Music Generator.
 * Priority when provider = 'auto':
 *  1. OpenAI TTS (tts-1-hd) if OPENAI_API_KEY is configured
 *  2. ElevenLabs (eleven_multilingual_v2) if ELEVENLABS_API_KEY is configured
 *  3. Microsoft Azure Neural TTS (msedge-tts) — ultra-realistic human neural voices
 *     (en-US-AvaMultilingualNeural, en-US-AndrewMultilingualNeural, fil-PH-BlessicaNeural,
 *      fil-PH-AngeloNeural) — zero API keys required!
 *  4. Local Windows SAPI SpeechSynthesizer (offline fallback only)
 */
import fs from 'fs';
import path from 'path';
import { execFile } from 'child_process';
import { promisify } from 'util';
import { MsEdgeTTS, OUTPUT_FORMAT } from 'msedge-tts';
import { LanguageCode, TtsProvider, VoiceGender } from '../../src/types/videoStudio';
import { addLog, getStoragePaths } from './db';

const execFileAsync = promisify(execFile);

export function resolveTtsProvider(
  requested: TtsProvider = 'auto'
): 'openai' | 'elevenlabs' | 'edge_neural' | 'local' {
  const envPref = (process.env.TTS_PROVIDER || 'auto').toLowerCase();
  const choice = requested !== 'auto' ? requested : (envPref as TtsProvider);

  if (choice === 'openai' && process.env.OPENAI_API_KEY) return 'openai';
  if (choice === 'elevenlabs' && process.env.ELEVENLABS_API_KEY) return 'elevenlabs';
  if (choice === 'edge_neural') return 'edge_neural';
  if (choice === 'local') return 'local';

  // Auto priority: Paid cloud keys -> Ultra-realistic Edge Neural Voices -> Offline SAPI
  if (process.env.OPENAI_API_KEY) return 'openai';
  if (process.env.ELEVENLABS_API_KEY) return 'elevenlabs';
  return 'edge_neural';
}

/** Reads exact duration in seconds from a standard RIFF WAV header. */
function measureWavDurationSeconds(filePath: string): number {
  try {
    const buf = fs.readFileSync(filePath);
    if (buf.length < 44 || buf.toString('ascii', 0, 4) !== 'RIFF') return 5;
    let offset = 12;
    let byteRate = 0;
    let dataSize = 0;
    while (offset + 8 <= buf.length) {
      const id = buf.toString('ascii', offset, offset + 4);
      const size = buf.readUInt32LE(offset + 4);
      if (id === 'fmt ' && offset + 16 <= buf.length) {
        byteRate = buf.readUInt32LE(offset + 16);
      } else if (id === 'data') {
        dataSize = size;
      }
      offset += 8 + size + (size % 2);
    }
    if (byteRate > 0 && dataSize > 0) {
      return Math.max(2.5, Math.round((dataSize / byteRate) * 100) / 100);
    }
  } catch {}
  return 5;
}

/** Measures exact audio duration for MP3/WAV using music-metadata. */
async function measureAudioDurationSeconds(filePath: string, fallbackText: string): Promise<number> {
  try {
    const mm = await import('music-metadata');
    const meta = await mm.parseFile(filePath);
    if (meta.format.duration && Number.isFinite(meta.format.duration) && meta.format.duration > 0.5) {
      return Math.round(meta.format.duration * 100) / 100;
    }
  } catch {}
  if (filePath.toLowerCase().endsWith('.wav')) {
    return measureWavDurationSeconds(filePath);
  }
  const words = fallbackText.trim().split(/\s+/).filter(Boolean).length;
  return Math.max(3, Math.round((words / 2.4) * 10) / 10);
}

/** Picks the most natural Microsoft Azure Neural voice for language & gender. */
function pickNeuralVoice(language: LanguageCode, gender: VoiceGender, voiceName?: string): string {
  if (voiceName && voiceName.includes('Neural')) return voiceName;
  if (language === 'fil' || language === 'ceb') {
    return gender === 'male' ? 'fil-PH-AngeloNeural' : 'fil-PH-BlessicaNeural';
  }
  return gender === 'male' ? 'en-US-AndrewMultilingualNeural' : 'en-US-AvaMultilingualNeural';
}

/** Synthesizes ultra-realistic human neural MP3 via Microsoft Azure Neural TTS (msedge-tts). */
async function synthesizeEdgeNeuralTts(
  text: string,
  outPath: string,
  language: LanguageCode,
  gender: VoiceGender,
  voiceName: string,
  speed: number
): Promise<{ durationSeconds: number; chosenVoice: string }> {
  const chosenVoice = pickNeuralVoice(language, gender, voiceName);
  const cleanText = text
    .replace(/[\r\n]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  const ratePct = Math.max(-25, Math.min(35, Math.round(((speed || 1.0) - 1.0) * 100)));
  const rateStr = `${ratePct >= 0 ? '+' : ''}${ratePct}%`;

  const tts = new MsEdgeTTS();
  await tts.setMetadata(chosenVoice, OUTPUT_FORMAT.AUDIO_24KHZ_96KBITRATE_MONO_MP3);
  const { audioStream } = tts.toStream(cleanText, { rate: rateStr });

  const chunks: Buffer[] = [];
  for await (const chunk of audioStream) {
    chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
  }
  const fullBuf = Buffer.concat(chunks);
  if (fullBuf.length < 1000) {
    throw new Error('Neural TTS returned empty audio stream.');
  }
  fs.writeFileSync(outPath, fullBuf);
  const durationSeconds = await measureAudioDurationSeconds(outPath, cleanText);
  return { durationSeconds, chosenVoice };
}

/** Synthesizes spoken WAV audio locally using Windows SAPI SpeechSynthesizer (offline fallback). */
async function synthesizeWindowsSapiWav(
  text: string,
  outPath: string,
  gender: VoiceGender,
  speed: number
): Promise<number> {
  const sapiRate = Math.max(-4, Math.min(4, Math.round((speed - 1.0) * 6)));
  const normalizedText = text
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/[\u2013\u2014]/g, ', ')
    .replace(/[\r\n]+/g, ' ')
    .trim();
  const textB64 = Buffer.from(normalizedText, 'utf8').toString('base64');
  const preferredGender = gender === 'male' ? 'Male' : 'Female';

  const psScript = [
    'Add-Type -AssemblyName System.Speech',
    '$synth = New-Object System.Speech.Synthesis.SpeechSynthesizer',
    '$voices = $synth.GetInstalledVoices() | Where-Object { $_.Enabled }',
    `$pick = $voices | Where-Object { $_.VoiceInfo.Gender -eq '${preferredGender}' } | Select-Object -First 1`,
    'if ($pick) { $synth.SelectVoice($pick.VoiceInfo.Name) }',
    `$synth.Rate = ${sapiRate}`,
    '$synth.Volume = 100',
    '$txt = [System.Text.Encoding]::UTF8.GetString([System.Convert]::FromBase64String($env:EDUPLAY_TTS_B64))',
    '$synth.SetOutputToWaveFile($env:EDUPLAY_TTS_OUT)',
    '$synth.Speak($txt)',
    '$synth.Dispose()',
  ].join('; ');

  await execFileAsync(
    'powershell',
    ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-Command', psScript],
    {
      timeout: 60_000,
      env: {
        ...process.env,
        EDUPLAY_TTS_B64: textB64,
        EDUPLAY_TTS_OUT: outPath,
      },
    }
  );

  return measureWavDurationSeconds(outPath);
}

/** Synthesizes spoken WAV via OpenAI Audio Speech API. */
async function synthesizeOpenAiTts(
  text: string,
  outPath: string,
  gender: VoiceGender,
  voiceName: string,
  speed: number
): Promise<number> {
  const validVoices = ['alloy', 'echo', 'fable', 'onyx', 'nova', 'shimmer'];
  const chosenVoice = validVoices.includes(voiceName)
    ? voiceName
    : gender === 'male'
    ? 'onyx'
    : 'nova';

  const resp = await fetch('https://api.openai.com/v1/audio/speech', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${process.env.OPENAI_API_KEY}`,
    },
    body: JSON.stringify({
      model: process.env.OPENAI_TTS_MODEL || 'tts-1-hd',
      voice: chosenVoice,
      input: text,
      speed: Math.max(0.75, Math.min(1.5, speed || 1.0)),
      response_format: 'wav',
    }),
  });

  if (!resp.ok) {
    throw new Error(`OpenAI TTS HTTP ${resp.status}`);
  }
  const arrayBuf = await resp.arrayBuffer();
  fs.writeFileSync(outPath, Buffer.from(arrayBuf));
  return measureWavDurationSeconds(outPath);
}

/** Synthesizes spoken MP3 via ElevenLabs API. */
async function synthesizeElevenLabsTts(
  text: string,
  outPath: string,
  gender: VoiceGender
): Promise<number> {
  const voiceId =
    gender === 'male'
      ? process.env.ELEVENLABS_VOICE_ID_MALE || 'TxGEqnHWrfWFTfGW9XjX'
      : process.env.ELEVENLABS_VOICE_ID_FEMALE || '21m00Tcm4TlvDq8ikWAM';

  const resp = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${voiceId}`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'xi-api-key': process.env.ELEVENLABS_API_KEY || '',
    },
    body: JSON.stringify({
      text,
      model_id: 'eleven_multilingual_v2',
      voice_settings: { stability: 0.55, similarity_boost: 0.75 },
    }),
  });

  if (!resp.ok) {
    throw new Error(`ElevenLabs TTS HTTP ${resp.status}`);
  }
  const arrayBuf = await resp.arrayBuffer();
  fs.writeFileSync(outPath, Buffer.from(arrayBuf));
  return measureAudioDurationSeconds(outPath, text);
}

export async function generateSceneVoiceover(params: {
  projectId: number;
  sceneNumber: number;
  text: string;
  provider: TtsProvider;
  gender: VoiceGender;
  voiceName: string;
  language: LanguageCode;
  speed: number;
}): Promise<{
  provider: string;
  voiceName: string;
  filePath: string;
  publicUrl: string;
  durationSeconds: number;
}> {
  const paths = getStoragePaths();
  const active = resolveTtsProvider(params.provider);
  const stamp = Date.now();
  const ext = active === 'elevenlabs' || active === 'edge_neural' ? 'mp3' : 'wav';
  const fileName = `proj_${params.projectId}_scene_${params.sceneNumber}_${stamp}.${ext}`;
  const outPath = path.join(paths.audio, fileName);
  const publicUrl = `/api/video-studio/media/audio/${fileName}`;

  try {
    if (active === 'openai') {
      const dur = await synthesizeOpenAiTts(
        params.text,
        outPath,
        params.gender,
        params.voiceName,
        params.speed
      );
      return {
        provider: 'openai',
        voiceName: params.voiceName || (params.gender === 'male' ? 'onyx' : 'nova'),
        filePath: outPath,
        publicUrl,
        durationSeconds: dur,
      };
    }

    if (active === 'elevenlabs') {
      const dur = await synthesizeElevenLabsTts(params.text, outPath, params.gender);
      return {
        provider: 'elevenlabs',
        voiceName: params.gender === 'male' ? 'ElevenLabs Male' : 'ElevenLabs Female',
        filePath: outPath,
        publicUrl,
        durationSeconds: dur,
      };
    }

    if (active === 'edge_neural') {
      const { durationSeconds, chosenVoice } = await synthesizeEdgeNeuralTts(
        params.text,
        outPath,
        params.language,
        params.gender,
        params.voiceName,
        params.speed
      );
      return {
        provider: 'edge_neural',
        voiceName: chosenVoice,
        filePath: outPath,
        publicUrl,
        durationSeconds,
      };
    }
  } catch (err) {
    addLog(
      'voiceover',
      `Primary TTS (${active}) failed, falling back to offline Windows SAPI: ${(err as Error).message}`,
      'warn',
      params.projectId
    );
  }

  // Offline fallback: Local Windows SAPI
  const wavFileName = `proj_${params.projectId}_scene_${params.sceneNumber}_${stamp}.wav`;
  const wavPath = path.join(paths.audio, wavFileName);
  const wavUrl = `/api/video-studio/media/audio/${wavFileName}`;
  const dur = await synthesizeWindowsSapiWav(params.text, wavPath, params.gender, params.speed);
  return {
    provider: 'local_sapi',
    voiceName: params.gender === 'male' ? 'Microsoft David (Male)' : 'Microsoft Zira (Female)',
    filePath: wavPath,
    publicUrl: wavUrl,
    durationSeconds: dur,
  };
}

/**
 * Generates a warm, modern upbeat acoustic marimba & soft electric-piano background loop
 * (16-second seamless loop: Cmaj9 -> Am9 -> Fmaj9 -> G6) for subtle background ambiance.
 */
export function ensureAmbientMusicTrack(): { filePath: string; publicUrl: string } {
  const paths = getStoragePaths();
  const fileName = 'eduplay_ambient_melody_v2.wav';
  const outPath = path.join(paths.audio, fileName);
  const publicUrl = `/api/video-studio/media/audio/${fileName}`;

  if (fs.existsSync(outPath)) {
    return { filePath: outPath, publicUrl };
  }

  const sampleRate = 22050;
  const durationSec = 16; // 4 bars @ 4s per bar
  const numSamples = sampleRate * durationSec;
  const dataBytes = numSamples * 2;
  const buf = Buffer.alloc(44 + dataBytes);

  // RIFF WAV header
  buf.write('RIFF', 0);
  buf.writeUInt32LE(36 + dataBytes, 4);
  buf.write('WAVE', 8);
  buf.write('fmt ', 12);
  buf.writeUInt32LE(16, 16);
  buf.writeUInt16LE(1, 20); // PCM
  buf.writeUInt16LE(1, 22); // Mono
  buf.writeUInt32LE(sampleRate, 24);
  buf.writeUInt32LE(sampleRate * 2, 28);
  buf.writeUInt16LE(2, 32);
  buf.writeUInt16LE(16, 34);
  buf.write('data', 36);
  buf.writeUInt32LE(dataBytes, 40);

  // 4 uplifting warm chords (4 seconds each): Cmaj9, Am9, Fmaj9, G6
  const chords = [
    [261.63, 329.63, 392.0, 493.88, 587.33], // Cmaj9
    [220.0, 261.63, 329.63, 392.0, 493.88],  // Am9
    [174.61, 220.0, 261.63, 329.63, 392.0],  // Fmaj9
    [196.0, 246.94, 293.66, 329.63, 392.0],  // G6
  ];

  // Gentle pluck arpeggio indices per 0.5s beat
  const arpPattern = [0, 2, 3, 4, 2, 3, 1, 2];

  for (let i = 0; i < numSamples; i++) {
    const t = i / sampleRate;
    const barIdx = Math.floor(t / 4) % 4;
    const barT = t % 4;
    const chord = chords[barIdx];

    // Smooth warm electric piano pad swell per bar
    const padEnv = Math.sin((Math.PI * barT) / 4) * 0.65 + 0.35;
    let pad = 0;
    for (let c = 0; c < 4; c++) {
      pad += Math.sin(2 * Math.PI * chord[c] * t) * (c === 0 ? 0.32 : 0.16);
    }

    // Soft marimba pluck every 0.5s
    const beatIdx = Math.floor(barT / 0.5) % arpPattern.length;
    const beatT = barT % 0.5;
    const pluckFreq = chord[arpPattern[beatIdx]] * 2;
    const pluckEnv = Math.exp(-beatT * 7.5) * Math.min(1, beatT / 0.012);
    const pluck =
      (Math.sin(2 * Math.PI * pluckFreq * t) * 0.7 +
        Math.sin(2 * Math.PI * pluckFreq * 2 * t) * 0.15) *
      pluckEnv *
      0.34;

    // Seamless cross-fade at start/end of 16s loop
    const loopFade =
      t < 0.25 ? t / 0.25 : t > durationSec - 0.25 ? (durationSec - t) / 0.25 : 1;

    const mixed = (pad * padEnv * 0.22 + pluck * 0.55) * loopFade;
    const sample = Math.max(-0.9, Math.min(0.9, mixed)) * 0.55;
    buf.writeInt16LE(Math.round(sample * 32767), 44 + i * 2);
  }

  fs.writeFileSync(outPath, buf);
  return { filePath: outPath, publicUrl };
}

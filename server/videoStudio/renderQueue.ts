/**
 * Asynchronous Background Render Queue & Remotion MP4/SRT/Thumbnail Renderer.
 * Runs non-blocking jobs with real-time progress updates, ETA calculation,
 * cancellation, retry support, audio-synced timing, and audit logging.
 */
import fs from 'fs';
import path from 'path';
import { bundle } from '@remotion/bundler';
import { renderMedia, renderStill, selectComposition } from '@remotion/renderer';
import { RESOLUTION_MAP, VideoSceneData } from '../../src/types/videoStudio';
import {
  addLog,
  createRenderJob,
  getProjectById,
  getRenderJob,
  getStoragePaths,
  listDiscoveredModules,
  recordExport,
  recordVoiceover,
  updateProjectStatus,
  updateRenderJob,
  updateSingleScene,
} from './db';
import { captureProjectScreens, findChromeExecutable } from './screenCapture';
import { ensureAmbientMusicTrack, generateSceneVoiceover } from './ttsService';

let cachedBundleLocation: string | null = null;
const cancelledJobIds = new Set<number>();
const activeJobQueue: number[] = [];
let workerBusy = false;

function formatSrtTimestamp(totalSeconds: number): string {
  const safe = Math.max(0, totalSeconds);
  const hrs = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const secs = Math.floor(safe % 60);
  const ms = Math.floor((safe - Math.floor(safe)) * 1000);
  return `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(
    2,
    '0'
  )},${String(ms).padStart(3, '0')}`;
}

export function generateSrtContent(scenes: VideoSceneData[]): string {
  let cursor = 0;
  const blocks: string[] = [];
  let index = 1;

  for (const scene of scenes) {
    const duration = Math.max(3, scene.durationSeconds || 6);
    const words = (scene.subtitleText || scene.narration || '').trim().split(/\s+/).filter(Boolean);
    const chunkSize = 11;
    const chunks: string[] = [];
    for (let i = 0; i < words.length; i += chunkSize) {
      chunks.push(words.slice(i, i + chunkSize).join(' '));
    }
    const perChunk = duration / Math.max(1, chunks.length);
    chunks.forEach((chunk, ci) => {
      const start = cursor + ci * perChunk;
      const end = cursor + (ci + 1) * perChunk - 0.08;
      blocks.push(`${index++}\n${formatSrtTimestamp(start)} --> ${formatSrtTimestamp(Math.max(start + 0.4, end))}\n${chunk}`);
    });
    cursor += duration;
  }

  return blocks.join('\n\n') + '\n';
}

export function enqueueRenderJob(projectId: number): number {
  const jobId = createRenderJob(projectId);
  updateProjectStatus(projectId, 'rendering');
  addLog('queue', `Enqueued background render job #${jobId} for project #${projectId}`, 'info', projectId, jobId);
  activeJobQueue.push(jobId);
  processNextJob();
  return jobId;
}

export function cancelRenderJob(jobId: number): boolean {
  const job = getRenderJob(jobId);
  if (!job) return false;
  cancelledJobIds.add(jobId);
  updateRenderJob(jobId, {
    status: 'cancelled',
    currentStep: 'Cancelled by administrator',
    completedAt: new Date().toISOString(),
  });
  updateProjectStatus(job.projectId, 'ready_preview');
  addLog('queue', `Render job #${jobId} cancelled by user.`, 'warn', job.projectId, jobId);
  return true;
}

async function ensureRemotionBundle(projectId: number, jobId: number): Promise<string> {
  if (cachedBundleLocation && fs.existsSync(cachedBundleLocation)) {
    return cachedBundleLocation;
  }
  addLog('render', 'Bundling Remotion video compositions...', 'info', projectId, jobId);
  const entryPoint = path.join(process.cwd(), 'remotion', 'index.ts');
  cachedBundleLocation = await bundle({
    entryPoint,
    webpackOverride: (config) => config,
  });
  return cachedBundleLocation;
}

async function processNextJob() {
  if (workerBusy || activeJobQueue.length === 0) return;
  workerBusy = true;
  const jobId = activeJobQueue.shift()!;

  try {
    await executeRenderJob(jobId);
  } catch (err) {
    const job = getRenderJob(jobId);
    const msg = (err as Error).message || String(err);
    updateRenderJob(jobId, {
      status: 'failed',
      currentStep: 'Render failed',
      errorMessage: msg,
      completedAt: new Date().toISOString(),
    });
    if (job) {
      updateProjectStatus(job.projectId, 'failed');
      addLog('render', `Job #${jobId} failed: ${msg}`, 'error', job.projectId, jobId);
    }
  } finally {
    workerBusy = false;
    if (activeJobQueue.length > 0) {
      setImmediate(() => processNextJob());
    }
  }
}

async function executeRenderJob(jobId: number) {
  const job = getRenderJob(jobId);
  if (!job || cancelledJobIds.has(jobId)) return;

  const projectId = job.projectId;
  const startedMs = Date.now();
  const studioPort = Number(process.env.VIDEO_STUDIO_PORT) || 4050;
  const mediaBaseUrl = `http://127.0.0.1:${studioPort}`;

  updateRenderJob(jobId, {
    status: 'capturing',
    progress: 5,
    currentStep: 'Capturing real EduPlay UI screens with Playwright...',
    startedAt: new Date().toISOString(),
  });

  let project = getProjectById(projectId);
  if (!project || !project.scenes || project.scenes.length === 0) {
    throw new Error('Project has no scenes to render.');
  }

  const dims = RESOLUTION_MAP[project.config.resolution] || RESOLUTION_MAP['1080p'];
  const modules = listDiscoveredModules();

  // Step 1: Capture any missing real UI screenshots (including the Frontpage Download/QR finale!)
  const missingCaptures = project.scenes.filter(
    (s) => !s.screenshotUrl
  );
  if (missingCaptures.length > 0) {
    const capturedMap = await captureProjectScreens(projectId, missingCaptures, modules, dims);
    for (const [sceneId, shotUrl] of capturedMap.entries()) {
      updateSingleScene(sceneId, { screenshotUrl: shotUrl });
    }
  }

  if (cancelledJobIds.has(jobId)) return;

  // Step 2: Generate AI Voiceover per scene & sync exact scene durations to spoken audio!
  updateRenderJob(jobId, {
    status: 'voicing',
    progress: 22,
    currentStep: 'Synthesizing AI voice narration & syncing scene timings...',
  });

  project = getProjectById(projectId)!;
  const scenes = project.scenes || [];
  for (let i = 0; i < scenes.length; i++) {
    if (cancelledJobIds.has(jobId)) return;
    const sc = scenes[i];
    if (!sc.audioUrl && sc.id) {
      const voice = await generateSceneVoiceover({
        projectId,
        sceneNumber: sc.sceneNumber,
        text: sc.narration,
        provider: project.config.ttsProvider,
        gender: project.config.voiceGender,
        voiceName: project.config.voiceName,
        language: project.config.language,
        speed: project.config.voiceSpeed,
      });

      const syncedDuration = Math.max(4, Math.round((voice.durationSeconds + 0.9) * 10) / 10);
      updateSingleScene(sc.id, {
        audioUrl: voice.publicUrl,
        audioDurationSeconds: voice.durationSeconds,
        durationSeconds: syncedDuration,
      });
      recordVoiceover({
        projectId,
        sceneId: sc.id,
        provider: voice.provider,
        voiceName: voice.voiceName,
        language: project.config.language,
        speed: project.config.voiceSpeed,
        filePath: voice.filePath,
        publicUrl: voice.publicUrl,
        durationSeconds: voice.durationSeconds,
      });
    }
    const voiceProgress = 22 + Math.round(((i + 1) / Math.max(1, scenes.length)) * 20);
    updateRenderJob(jobId, {
      progress: voiceProgress,
      currentStep: `Voicing scene ${i + 1}/${scenes.length}: ${sc.title}`,
    });
  }

  if (cancelledJobIds.has(jobId)) return;

  // Ensure ambient background music track exists
  const ambient = ensureAmbientMusicTrack();

  // Reload freshly synced scenes
  project = getProjectById(projectId)!;
  const finalScenes = project.scenes || [];
  const paths = getStoragePaths();

  // Step 3: Export synchronized .SRT subtitles
  const srtFileName = `eduplay-walkthrough-p${projectId}-j${jobId}.srt`;
  const srtPath = path.join(paths.exports, srtFileName);
  fs.writeFileSync(srtPath, generateSrtContent(finalScenes), 'utf8');
  recordExport({
    projectId,
    jobId,
    format: 'srt',
    resolution: project.config.resolution,
    fps: project.config.fps,
    filePath: srtPath,
    publicUrl: `/api/video-studio/media/exports/${srtFileName}`,
    fileSizeBytes: fs.statSync(srtPath).size,
  });

  // Step 4: Bundle Remotion composition
  updateRenderJob(jobId, {
    status: 'bundling',
    progress: 48,
    currentStep: 'Bundling Remotion motion-graphics engine...',
  });
  const serveUrl = await ensureRemotionBundle(projectId, jobId);

  if (cancelledJobIds.has(jobId)) return;

  const inputProps = {
    projectTitle: project.title,
    systemName: 'EduPlay Offline',
    systemVersion: '1.1.0',
    animationStyle: project.config.animationStyle,
    subtitleStyle: project.config.subtitleStyle,
    backgroundMusic: project.config.backgroundMusic,
    fps: project.config.fps,
    resolution: project.config.resolution,
    scenes: finalScenes,
    mediaBaseUrl,
    backgroundMusicUrl: project.config.backgroundMusic ? ambient.publicUrl : null,
  };

  const chromeExe = findChromeExecutable() || undefined;
  const composition = await selectComposition({
    serveUrl,
    id: 'EduPlayWalkthrough',
    inputProps,
    browserExecutable: chromeExe,
  });

  // Step 5: Render PNG thumbnail
  const thumbFileName = `eduplay-thumb-p${projectId}-j${jobId}.png`;
  const thumbPath = path.join(paths.thumbnails, thumbFileName);
  await renderStill({
    composition,
    serveUrl,
    output: thumbPath,
    frame: Math.min(45, Math.max(0, composition.durationInFrames - 1)),
    inputProps,
    browserExecutable: chromeExe,
  });
  recordExport({
    projectId,
    jobId,
    format: 'thumbnail',
    resolution: `${composition.width}x${composition.height}`,
    fps: composition.fps,
    filePath: thumbPath,
    publicUrl: `/api/video-studio/media/thumbnails/${thumbFileName}`,
    fileSizeBytes: fs.statSync(thumbPath).size,
  });

  // Step 6: Render full H.264 MP4 video with synchronized narration & background music
  updateRenderJob(jobId, {
    status: 'rendering',
    progress: 55,
    currentStep: `Rendering ${dims.label} MP4 (${composition.durationInFrames} frames @ ${composition.fps}fps)...`,
  });

  const mp4FileName = `eduplay-walkthrough-p${projectId}-j${jobId}.mp4`;
  const mp4Path = path.join(paths.exports, mp4FileName);
  const renderStartMs = Date.now();

  await renderMedia({
    composition,
    serveUrl,
    codec: 'h264',
    outputLocation: mp4Path,
    inputProps,
    browserExecutable: chromeExe,
    concurrency: 2,
    onProgress: ({ progress }) => {
      if (cancelledJobIds.has(jobId)) {
        throw new Error('Render cancelled by administrator');
      }
      const overall = Math.min(98, 55 + Math.round(progress * 43));
      const elapsedSec = (Date.now() - renderStartMs) / 1000;
      const eta =
        progress > 0.05 ? Math.max(1, Math.round((elapsedSec / progress) * (1 - progress))) : null;
      updateRenderJob(jobId, {
        progress: overall,
        currentStep: `Rendering MP4 video (${Math.round(progress * 100)}%)...`,
        estimatedRemainingSeconds: eta,
      });
    },
  });

  const mp4Stat = fs.statSync(mp4Path);
  recordExport({
    projectId,
    jobId,
    format: 'mp4',
    resolution: `${composition.width}x${composition.height}`,
    fps: composition.fps,
    filePath: mp4Path,
    publicUrl: `/api/video-studio/media/exports/${mp4FileName}`,
    fileSizeBytes: mp4Stat.size,
  });

  // Also record primary narration audio export link (Scene 1 audio reference)
  if (finalScenes[0]?.audioUrl) {
    recordExport({
      projectId,
      jobId,
      format: 'audio',
      resolution: 'audio',
      fps: composition.fps,
      filePath: finalScenes[0].audioUrl,
      publicUrl: finalScenes[0].audioUrl,
      fileSizeBytes: 0,
    });
  }

  const totalSec = Math.round((Date.now() - startedMs) / 1000);
  updateRenderJob(jobId, {
    status: 'completed',
    progress: 100,
    currentStep: `Completed in ${totalSec}s`,
    estimatedRemainingSeconds: 0,
    completedAt: new Date().toISOString(),
  });
  updateProjectStatus(projectId, 'completed');
  addLog(
    'render',
    `Rendered ${mp4FileName} (${(mp4Stat.size / (1024 * 1024)).toFixed(2)} MB) + SRT + Thumbnail in ${totalSec}s.`,
    'info',
    projectId,
    jobId
  );
}

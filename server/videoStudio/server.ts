/**
 * EduPlay Offline — AI Video Studio Express REST API Server.
 * Runs locally alongside the Expo Web/PWA server (default port 4050).
 * Keeps all AI/TTS provider API keys strictly server-side in .env,
 * enforces Parent Admin role authorization, prevents path traversal,
 * and orchestrates System Analysis, AI Script Generation, Playwright Capture,
 * AI Voiceover Synthesis, and Background Remotion MP4 Rendering.
 */
import 'dotenv/config';
import express, { NextFunction, Request, Response } from 'express';
import cors from 'cors';
import fs from 'fs';
import path from 'path';
import {
  RESOLUTION_MAP,
  VideoProjectConfig,
  VideoSceneData,
} from '../../src/types/videoStudio';
import {
  addLog,
  createProject,
  deleteProject,
  getProjectById,
  getRenderJob,
  getStoragePaths,
  getStudioOverview,
  getTemplates,
  getVideoStudioDB,
  listDiscoveredModules,
  listLogs,
  listProjects,
  recordVoiceover,
  reorderProjectScenes,
  saveProjectScenes,
  updateProjectConfig,
  updateProjectStatus,
  updateSingleScene,
} from './db';
import { analyzeExistingSystem } from './analyzer';
import { generateWalkthroughScript, getActiveScriptProvider } from './scriptGenerator';
import { captureProjectScreens, findChromeExecutable } from './screenCapture';
import {
  ensureAmbientMusicTrack,
  generateSceneVoiceover,
  resolveTtsProvider,
} from './ttsService';
import { cancelRenderJob, enqueueRenderJob } from './renderQueue';

const PORT = Number(process.env.VIDEO_STUDIO_PORT) || 4050;
const API_SECRET = (process.env.VIDEO_STUDIO_API_SECRET || '').trim();

const app = express();

app.use(
  cors({
    origin: true,
    credentials: true,
    allowedHeaders: ['Content-Type', 'Authorization', 'X-EduPlay-Role'],
  })
);
app.use(express.json({ limit: '5mb' }));

// Security headers (allow cross-origin media playback from Expo dev/PWA port)
app.use((_req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
  next();
});

/** Role & optional secret guard for administrative video-studio actions. */
function requireParentAdmin(req: Request, res: Response, next: NextFunction) {
  const role = String(req.headers['x-eduplay-role'] || '').toLowerCase();
  if (role !== 'parent_admin' && role !== 'admin') {
    res.status(403).json({
      error: 'Parent/Administrator authorization required (unlock Parent Gate first).',
    });
    return;
  }
  if (API_SECRET) {
    const auth = String(req.headers.authorization || '');
    if (auth !== `Bearer ${API_SECRET}`) {
      res.status(401).json({ error: 'Invalid Video Studio API secret.' });
      return;
    }
  }
  next();
}

function defaultProjectConfig(overrides: Partial<VideoProjectConfig> = {}): VideoProjectConfig {
  const modules = listDiscoveredModules();
  return {
    title: overrides.title || 'EduPlay Offline — Complete System Walkthrough',
    description:
      overrides.description ||
      'Comprehensive AI-narrated product walkthrough covering all 18 offline learning games, Parent Control Settings, local analytics, and mobile PWA/APK installation.',
    walkthroughType: overrides.walkthroughType || 'complete_system',
    targetAudience: overrides.targetAudience || 'Parents, Teachers & School Administrators',
    language: overrides.language || 'en',
    ttsProvider: overrides.ttsProvider || 'auto',
    voiceGender: overrides.voiceGender || 'female',
    voiceName: overrides.voiceName || 'nova',
    voiceSpeed: Number(overrides.voiceSpeed) || 1.0,
    resolution: overrides.resolution || '1080p',
    fps: overrides.fps === 60 ? 60 : 30,
    animationStyle: overrides.animationStyle || 'eduplay_emerald',
    backgroundMusic: overrides.backgroundMusic !== false,
    subtitleStyle: overrides.subtitleStyle || 'modern_pill',
    durationPreference: overrides.durationPreference || 'standard',
    selectedModuleKeys:
      Array.isArray(overrides.selectedModuleKeys) && overrides.selectedModuleKeys.length > 0
        ? overrides.selectedModuleKeys
        : modules.map((m) => m.moduleKey),
  };
}

function getProvidersSummary() {
  return {
    scriptProvider: getActiveScriptProvider(),
    ttsProvider: resolveTtsProvider('auto'),
    chromeAvailable: Boolean(findChromeExecutable()),
  };
}

/** Ensures discovered module inventory is populated at least once. */
function ensureModulesDiscovered() {
  let modules = listDiscoveredModules();
  if (modules.length === 0) {
    analyzeExistingSystem();
    modules = listDiscoveredModules();
  }
  return modules;
}

const router = express.Router();

// Health check
router.get('/health', (_req, res) => {
  res.json({
    ok: true,
    service: 'eduplay-ai-video-studio',
    port: PORT,
    providers: getProvidersSummary(),
  });
});

// A. Studio Overview KPIs
router.get('/overview', (_req, res) => {
  ensureModulesDiscovered();
  const overview = getStudioOverview(getProvidersSummary());
  const ambient = ensureAmbientMusicTrack();
  res.json({ ...overview, ambientMusicUrl: ambient.publicUrl });
});

// Discovered System Modules & Features
router.get('/modules', (_req, res) => {
  const modules = ensureModulesDiscovered();
  res.json({ modules, count: modules.length });
});

// Trigger Live Source-Code System Analysis
router.post('/analyze', requireParentAdmin, (_req, res) => {
  const result = analyzeExistingSystem();
  res.json({
    appName: result.appName,
    version: result.version,
    totalModules: result.modules.length,
    totalFeatures: result.totalFeatures,
    modules: listDiscoveredModules(),
  });
});

// Motion Graphics Templates
router.get('/templates', (_req, res) => {
  res.json({ templates: getTemplates() });
});

// List Projects
router.get('/projects', (_req, res) => {
  res.json({ projects: listProjects() });
});

// Get Project Details (with scenes, latest render job, and exports)
router.get('/projects/:id', (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    res.status(400).json({ error: 'Invalid project ID.' });
    return;
  }
  const project = getProjectById(id);
  if (!project) {
    res.status(404).json({ error: 'Video project not found.' });
    return;
  }
  res.json({ project });
});

// ONE-CLICK: GENERATE COMPLETE SYSTEM WALKTHROUGH
router.post('/projects/generate-complete', requireParentAdmin, async (req, res) => {
  try {
    const analysis = analyzeExistingSystem();
    const modules = listDiscoveredModules();
    const body = (req.body || {}) as Partial<VideoProjectConfig> & { autoRender?: boolean };

    const config = defaultProjectConfig({
      ...body,
      walkthroughType: body.walkthroughType || 'complete_system',
      selectedModuleKeys:
        Array.isArray(body.selectedModuleKeys) && body.selectedModuleKeys.length > 0
          ? body.selectedModuleKeys
          : modules.map((m) => m.moduleKey),
    });

    const projectId = createProject(config, 'parent_admin');
    updateProjectStatus(projectId, 'scripting');
    addLog(
      'workflow',
      `One-click Complete System Walkthrough initiated for "${config.title}".`,
      'info',
      projectId
    );

    const scriptRes = await generateWalkthroughScript(projectId, config, modules, analysis.version);
    saveProjectScenes(projectId, scriptRes.scenes, scriptRes.provider, scriptRes.modelName, config.language);
    updateProjectStatus(projectId, 'ready_preview');

    let jobId: number | null = null;
    if (body.autoRender !== false) {
      jobId = enqueueRenderJob(projectId);
    }

    const project = getProjectById(projectId);
    res.status(201).json({ project, jobId });
  } catch (err) {
    res.status(500).json({ error: (err as Error).message || 'Failed to generate complete walkthrough.' });
  }
});

// Create Custom Project + Generate Initial AI Script
router.post('/projects', requireParentAdmin, async (req, res) => {
  try {
    const modules = ensureModulesDiscovered();
    const config = defaultProjectConfig((req.body || {}) as Partial<VideoProjectConfig>);
    const projectId = createProject(config, 'parent_admin');
    updateProjectStatus(projectId, 'scripting');

    const scriptRes = await generateWalkthroughScript(projectId, config, modules, '1.1.0');
    saveProjectScenes(projectId, scriptRes.scenes, scriptRes.provider, scriptRes.modelName, config.language);
    updateProjectStatus(projectId, 'ready_preview');

    const project = getProjectById(projectId);
    res.status(201).json({ project });
  } catch (err) {
    res.status(500).json({ error: (err as Error).message || 'Failed to create video project.' });
  }
});

// Update Project Configuration
router.put('/projects/:id', requireParentAdmin, (req, res) => {
  const id = Number(req.params.id);
  const existing = getProjectById(id);
  if (!existing) {
    res.status(404).json({ error: 'Project not found.' });
    return;
  }
  const merged: VideoProjectConfig = { ...existing.config, ...(req.body || {}) };
  updateProjectConfig(id, merged);
  res.json({ project: getProjectById(id) });
});

// Delete Project
router.delete('/projects/:id', requireParentAdmin, (req, res) => {
  const id = Number(req.params.id);
  const existing = getProjectById(id);
  if (!existing) {
    res.status(404).json({ error: 'Project not found.' });
    return;
  }
  deleteProject(id);
  addLog('project', `Deleted project #${id} ("${existing.title}")`, 'info', null);
  res.json({ deleted: true, id });
});

// Regenerate Full Walkthrough Script
router.post('/projects/:id/script', requireParentAdmin, async (req, res) => {
  try {
    const id = Number(req.params.id);
    const project = getProjectById(id);
    if (!project) {
      res.status(404).json({ error: 'Project not found.' });
      return;
    }
    const modules = ensureModulesDiscovered();
    const config = req.body && Object.keys(req.body).length > 0
      ? { ...project.config, ...req.body }
      : project.config;
    updateProjectConfig(id, config);
    updateProjectStatus(id, 'scripting');

    const scriptRes = await generateWalkthroughScript(id, config, modules, '1.1.0');
    saveProjectScenes(id, scriptRes.scenes, scriptRes.provider, scriptRes.modelName, config.language);
    updateProjectStatus(id, 'ready_preview');

    res.json({ project: getProjectById(id), provider: scriptRes.provider, modelName: scriptRes.modelName });
  } catch (err) {
    res.status(500).json({ error: (err as Error).message || 'Script generation failed.' });
  }
});

// Run Automated Playwright Screen Captures for Project Preview
router.post('/projects/:id/capture', requireParentAdmin, async (req, res) => {
  try {
    const id = Number(req.params.id);
    const project = getProjectById(id);
    if (!project || !project.scenes) {
      res.status(404).json({ error: 'Project or scenes not found.' });
      return;
    }
    updateProjectStatus(id, 'capturing');
    const modules = ensureModulesDiscovered();
    const dims = RESOLUTION_MAP[project.config.resolution] || RESOLUTION_MAP['1080p'];
    const capturedMap = await captureProjectScreens(id, project.scenes, modules, dims);
    for (const [sceneId, shotUrl] of capturedMap.entries()) {
      updateSingleScene(sceneId, { screenshotUrl: shotUrl });
    }
    updateProjectStatus(id, 'ready_preview');
    res.json({ capturedCount: capturedMap.size, project: getProjectById(id) });
  } catch (err) {
    res.status(500).json({ error: (err as Error).message || 'Screen capture failed.' });
  }
});

// Synthesize AI Voiceovers for All Scenes (with audio-synced duration updates)
router.post('/projects/:id/voiceovers', requireParentAdmin, async (req, res) => {
  try {
    const id = Number(req.params.id);
    const project = getProjectById(id);
    if (!project || !project.scenes) {
      res.status(404).json({ error: 'Project or scenes not found.' });
      return;
    }
    updateProjectStatus(id, 'voicing');

    let voiced = 0;
    for (const sc of project.scenes) {
      if (!sc.id) continue;
      const voice = await generateSceneVoiceover({
        projectId: id,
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
        projectId: id,
        sceneId: sc.id,
        provider: voice.provider,
        voiceName: voice.voiceName,
        language: project.config.language,
        speed: project.config.voiceSpeed,
        filePath: voice.filePath,
        publicUrl: voice.publicUrl,
        durationSeconds: voice.durationSeconds,
      });
      voiced++;
    }

    updateProjectStatus(id, 'ready_preview');
    res.json({ voicedCount: voiced, project: getProjectById(id) });
  } catch (err) {
    res.status(500).json({ error: (err as Error).message || 'Voiceover generation failed.' });
  }
});

// Edit Single Scene (narration, title, subtitle, animation, timing)
router.put('/scenes/:sceneId', requireParentAdmin, (req, res) => {
  const sceneId = Number(req.params.sceneId);
  const patch = (req.body || {}) as Partial<VideoSceneData>;
  const updatedProject = updateSingleScene(sceneId, patch);
  if (!updatedProject) {
    res.status(404).json({ error: 'Scene not found.' });
    return;
  }
  res.json({ project: updatedProject });
});

// Regenerate Single Scene Voiceover & Re-sync Duration
router.post('/scenes/:sceneId/regenerate-voice', requireParentAdmin, async (req, res) => {
  try {
    const sceneId = Number(req.params.sceneId);
    const db = getVideoStudioDB();
    const row = db.prepare('SELECT * FROM video_scenes WHERE id = ?').get(sceneId) as any;
    if (!row) {
      res.status(404).json({ error: 'Scene not found.' });
      return;
    }
    const project = getProjectById(row.project_id);
    if (!project) {
      res.status(404).json({ error: 'Parent project not found.' });
      return;
    }

    const narrationText =
      typeof req.body?.narration === 'string' && req.body.narration.trim().length > 0
        ? req.body.narration.trim()
        : row.narration;

    const voice = await generateSceneVoiceover({
      projectId: project.id,
      sceneNumber: row.scene_number,
      text: narrationText,
      provider: req.body?.ttsProvider || project.config.ttsProvider,
      gender: req.body?.voiceGender || project.config.voiceGender,
      voiceName: req.body?.voiceName || project.config.voiceName,
      language: project.config.language,
      speed: Number(req.body?.voiceSpeed) || project.config.voiceSpeed,
    });

    const syncedDuration = Math.max(4, Math.round((voice.durationSeconds + 0.9) * 10) / 10);
    const updatedProject = updateSingleScene(sceneId, {
      narration: narrationText,
      subtitleText: narrationText,
      audioUrl: voice.publicUrl,
      audioDurationSeconds: voice.durationSeconds,
      durationSeconds: syncedDuration,
    });

    recordVoiceover({
      projectId: project.id,
      sceneId,
      provider: voice.provider,
      voiceName: voice.voiceName,
      language: project.config.language,
      speed: project.config.voiceSpeed,
      filePath: voice.filePath,
      publicUrl: voice.publicUrl,
      durationSeconds: voice.durationSeconds,
    });

    res.json({ project: updatedProject, voice });
  } catch (err) {
    res.status(500).json({ error: (err as Error).message || 'Scene voice regeneration failed.' });
  }
});

// Reorder Project Scenes
router.post('/projects/:id/scenes/reorder', requireParentAdmin, (req, res) => {
  const id = Number(req.params.id);
  const orderedIds = Array.isArray(req.body?.orderedSceneIds)
    ? req.body.orderedSceneIds.map(Number).filter((n: number) => Number.isInteger(n) && n > 0)
    : [];
  if (orderedIds.length === 0) {
    res.status(400).json({ error: 'orderedSceneIds array is required.' });
    return;
  }
  reorderProjectScenes(id, orderedIds);
  res.json({ project: getProjectById(id) });
});

// Enqueue Asynchronous Background Render Job (MP4 + SRT + Thumbnail)
router.post('/projects/:id/render', requireParentAdmin, (req, res) => {
  const id = Number(req.params.id);
  const project = getProjectById(id);
  if (!project) {
    res.status(404).json({ error: 'Project not found.' });
    return;
  }
  if (!project.scenes || project.scenes.length === 0) {
    res.status(400).json({ error: 'Generate a script before rendering.' });
    return;
  }
  const jobId = enqueueRenderJob(id);
  res.status(202).json({ jobId, job: getRenderJob(jobId), project: getProjectById(id) });
});

// Poll Render Job Progress & ETA
router.get('/jobs/:jobId', (req, res) => {
  const jobId = Number(req.params.jobId);
  const job = getRenderJob(jobId);
  if (!job) {
    res.status(404).json({ error: 'Render job not found.' });
    return;
  }
  res.json({ job, project: getProjectById(job.projectId) });
});

// Cancel Render Job
router.post('/jobs/:jobId/cancel', requireParentAdmin, (req, res) => {
  const jobId = Number(req.params.jobId);
  const ok = cancelRenderJob(jobId);
  if (!ok) {
    res.status(404).json({ error: 'Render job not found.' });
    return;
  }
  res.json({ cancelled: true, job: getRenderJob(jobId) });
});

// Retry Failed / Cancelled Render Job
router.post('/jobs/:jobId/retry', requireParentAdmin, (req, res) => {
  const jobId = Number(req.params.jobId);
  const existing = getRenderJob(jobId);
  if (!existing) {
    res.status(404).json({ error: 'Render job not found.' });
    return;
  }
  const newJobId = enqueueRenderJob(existing.projectId);
  res.status(202).json({ jobId: newJobId, job: getRenderJob(newJobId) });
});

// Audit & Generation Logs
router.get('/logs', (req, res) => {
  const projectId = req.query.projectId ? Number(req.query.projectId) : undefined;
  const limit = Math.min(200, Math.max(10, Number(req.query.limit) || 60));
  res.json({ logs: listLogs(projectId, limit) });
});

// Secure Static Media Serving (MP4 with HTTP Range support, WAV/MP3, PNG, JPG, SRT)
const ALLOWED_BUCKETS = new Set(['captures', 'audio', 'exports', 'thumbnails', 'userpics']);

router.get('/media/:bucket/:filename', (req, res) => {
  const bucket = String(req.params.bucket || '');
  const rawName = String(req.params.filename || '');

  if (!ALLOWED_BUCKETS.has(bucket) || !/^[a-zA-Z0-9._-]+$/.test(rawName)) {
    res.status(400).json({ error: 'Invalid media path.' });
    return;
  }

  const paths = getStoragePaths();
  const baseDir =
    bucket === 'userpics'
      ? path.join(process.cwd(), 'src', 'pic')
      : paths[bucket as keyof typeof paths];
  const safeFile = path.basename(rawName);
  const fullPath = path.join(baseDir, safeFile);

  if (!fullPath.startsWith(baseDir) || !fs.existsSync(fullPath)) {
    res.status(404).json({ error: 'Media asset not found.' });
    return;
  }

  if (req.query.download === '1') {
    res.setHeader('Content-Disposition', `attachment; filename="${safeFile}"`);
  }
  res.sendFile(fullPath);
});

app.use('/api/video-studio', router);

// Boot initialization
getVideoStudioDB();
ensureAmbientMusicTrack();

app.listen(PORT, '0.0.0.0', () => {
  const providers = getProvidersSummary();
  console.log('');
  console.log('===============================================================');
  console.log(`  EduPlay Offline — AI VIDEO STUDIO Server`);
  console.log(`  API Base:        http://localhost:${PORT}/api/video-studio`);
  console.log(`  Script Engine:   ${providers.scriptProvider.toUpperCase()}`);
  console.log(`  TTS Voice Engine:${providers.ttsProvider.toUpperCase()}`);
  console.log(`  Browser Capture: ${providers.chromeAvailable ? 'Chrome/Edge Ready' : 'Not Detected'}`);
  console.log('===============================================================');
  console.log('');
});

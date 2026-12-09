/**
 * SQLite Database Layer for AI Video Studio (Node 24 built-in node:sqlite).
 * Implements all 11 required relational tables with foreign keys, migrations,
 * metadata/asset-reference storage, and audit logging.
 */
import path from 'path';
import fs from 'fs';
import { DatabaseSync } from 'node:sqlite';
import {
  DiscoveredModule,
  VideoExportRecord,
  VideoGenerationLogRecord,
  VideoProjectConfig,
  VideoProjectRecord,
  VideoRenderJobRecord,
  VideoSceneData,
  VideoStudioOverview,
} from '../../src/types/videoStudio';

const DATA_DIR = path.join(process.cwd(), 'storage', 'video-studio');
const DB_PATH = path.join(DATA_DIR, 'video_studio.db');

let dbInstance: DatabaseSync | null = null;

export function getStoragePaths() {
  const dirs = {
    root: DATA_DIR,
    captures: path.join(DATA_DIR, 'captures'),
    audio: path.join(DATA_DIR, 'audio'),
    exports: path.join(DATA_DIR, 'exports'),
    thumbnails: path.join(DATA_DIR, 'thumbnails'),
  };
  for (const dir of Object.values(dirs)) {
    fs.mkdirSync(dir, { recursive: true });
  }
  return dirs;
}

export function getVideoStudioDB(): DatabaseSync {
  if (dbInstance) return dbInstance;
  getStoragePaths();
  dbInstance = new DatabaseSync(DB_PATH);
  dbInstance.exec('PRAGMA foreign_keys = ON;');
  runMigrations(dbInstance);
  return dbInstance;
}

function runMigrations(db: DatabaseSync) {
  db.exec(`
    -- 1. video_projects
    CREATE TABLE IF NOT EXISTS video_projects (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      description TEXT DEFAULT '',
      walkthrough_type TEXT NOT NULL DEFAULT 'complete_system',
      status TEXT NOT NULL DEFAULT 'draft',
      config_json TEXT NOT NULL,
      total_duration_seconds REAL DEFAULT 0,
      created_by_role TEXT NOT NULL DEFAULT 'parent_admin',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    -- 2. video_modules
    CREATE TABLE IF NOT EXISTS video_modules (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      module_key TEXT NOT NULL UNIQUE,
      name TEXT NOT NULL,
      category TEXT NOT NULL,
      icon TEXT DEFAULT '🎮',
      route_name TEXT NOT NULL,
      web_path TEXT NOT NULL,
      description TEXT NOT NULL,
      objective TEXT NOT NULL,
      user_role TEXT NOT NULL,
      source_file TEXT NOT NULL,
      sort_order INTEGER DEFAULT 0,
      discovered_at TEXT NOT NULL
    );

    -- 3. video_features
    CREATE TABLE IF NOT EXISTS video_features (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      module_id INTEGER NOT NULL,
      module_key TEXT NOT NULL,
      feature_key TEXT NOT NULL UNIQUE,
      name TEXT NOT NULL,
      description TEXT NOT NULL,
      objective TEXT NOT NULL,
      user_role TEXT NOT NULL,
      prerequisites_json TEXT NOT NULL DEFAULT '[]',
      steps_json TEXT NOT NULL DEFAULT '[]',
      expected_result TEXT NOT NULL,
      validation_rules_json TEXT NOT NULL DEFAULT '[]',
      dependencies_json TEXT NOT NULL DEFAULT '[]',
      related_features_json TEXT NOT NULL DEFAULT '[]',
      source_file TEXT NOT NULL,
      FOREIGN KEY (module_id) REFERENCES video_modules(id) ON DELETE CASCADE
    );

    -- 4. video_scripts
    CREATE TABLE IF NOT EXISTS video_scripts (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      project_id INTEGER NOT NULL,
      version INTEGER NOT NULL DEFAULT 1,
      provider TEXT NOT NULL DEFAULT 'local',
      model_name TEXT DEFAULT 'system-grounded-v1',
      language TEXT NOT NULL DEFAULT 'en',
      full_script_json TEXT NOT NULL,
      created_at TEXT NOT NULL,
      FOREIGN KEY (project_id) REFERENCES video_projects(id) ON DELETE CASCADE
    );

    -- 5. video_scenes
    CREATE TABLE IF NOT EXISTS video_scenes (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      project_id INTEGER NOT NULL,
      scene_number INTEGER NOT NULL,
      scene_type TEXT NOT NULL,
      module_key TEXT,
      title TEXT NOT NULL,
      narration TEXT NOT NULL,
      visual_description TEXT NOT NULL,
      screen_instructions TEXT NOT NULL,
      cursor_waypoints_json TEXT NOT NULL DEFAULT '[]',
      highlight_box_json TEXT,
      animation_type TEXT NOT NULL DEFAULT 'zoom_focus',
      on_screen_title TEXT NOT NULL,
      on_screen_bullets_json TEXT NOT NULL DEFAULT '[]',
      subtitle_text TEXT NOT NULL,
      duration_seconds REAL NOT NULL DEFAULT 6,
      transition_type TEXT NOT NULL DEFAULT 'fade',
      audio_instructions TEXT NOT NULL DEFAULT '',
      screenshot_url TEXT,
      secondary_screenshot_url TEXT,
      device_frame TEXT DEFAULT 'mobile',
      audio_url TEXT,
      audio_duration_seconds REAL,
      FOREIGN KEY (project_id) REFERENCES video_projects(id) ON DELETE CASCADE
    );

    -- 6. video_assets
    CREATE TABLE IF NOT EXISTS video_assets (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      project_id INTEGER,
      scene_id INTEGER,
      module_key TEXT,
      asset_type TEXT NOT NULL,
      file_path TEXT NOT NULL,
      public_url TEXT NOT NULL,
      mime_type TEXT NOT NULL,
      file_size_bytes INTEGER DEFAULT 0,
      width INTEGER,
      height INTEGER,
      metadata_json TEXT DEFAULT '{}',
      created_at TEXT NOT NULL,
      FOREIGN KEY (project_id) REFERENCES video_projects(id) ON DELETE CASCADE
    );

    -- 7. video_voiceovers
    CREATE TABLE IF NOT EXISTS video_voiceovers (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      project_id INTEGER NOT NULL,
      scene_id INTEGER NOT NULL,
      provider TEXT NOT NULL,
      voice_name TEXT NOT NULL,
      language TEXT NOT NULL DEFAULT 'en',
      speed REAL NOT NULL DEFAULT 1.0,
      file_path TEXT NOT NULL,
      public_url TEXT NOT NULL,
      duration_seconds REAL NOT NULL,
      created_at TEXT NOT NULL,
      FOREIGN KEY (project_id) REFERENCES video_projects(id) ON DELETE CASCADE,
      FOREIGN KEY (scene_id) REFERENCES video_scenes(id) ON DELETE CASCADE
    );

    -- 8. video_render_jobs
    CREATE TABLE IF NOT EXISTS video_render_jobs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      project_id INTEGER NOT NULL,
      status TEXT NOT NULL DEFAULT 'queued',
      progress INTEGER NOT NULL DEFAULT 0,
      current_step TEXT NOT NULL DEFAULT 'Queued',
      estimated_remaining_seconds INTEGER,
      error_message TEXT,
      started_at TEXT,
      completed_at TEXT,
      created_at TEXT NOT NULL,
      FOREIGN KEY (project_id) REFERENCES video_projects(id) ON DELETE CASCADE
    );

    -- 9. video_exports
    CREATE TABLE IF NOT EXISTS video_exports (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      project_id INTEGER NOT NULL,
      job_id INTEGER,
      format TEXT NOT NULL,
      resolution TEXT NOT NULL,
      fps INTEGER NOT NULL DEFAULT 30,
      file_path TEXT NOT NULL,
      public_url TEXT NOT NULL,
      file_size_bytes INTEGER DEFAULT 0,
      created_at TEXT NOT NULL,
      FOREIGN KEY (project_id) REFERENCES video_projects(id) ON DELETE CASCADE,
      FOREIGN KEY (job_id) REFERENCES video_render_jobs(id) ON DELETE SET NULL
    );

    -- 10. video_templates
    CREATE TABLE IF NOT EXISTS video_templates (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      template_key TEXT NOT NULL UNIQUE,
      name TEXT NOT NULL,
      description TEXT NOT NULL,
      animation_style TEXT NOT NULL,
      default_resolution TEXT NOT NULL,
      default_fps INTEGER NOT NULL,
      config_json TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    -- 11. video_generation_logs
    CREATE TABLE IF NOT EXISTS video_generation_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      project_id INTEGER,
      job_id INTEGER,
      level TEXT NOT NULL DEFAULT 'info',
      stage TEXT NOT NULL,
      message TEXT NOT NULL,
      created_at TEXT NOT NULL
    );
  `);

  // Safe schema evolution for existing DBs
  try {
    db.exec('ALTER TABLE video_scenes ADD COLUMN secondary_screenshot_url TEXT;');
  } catch {}
  try {
    db.exec("ALTER TABLE video_scenes ADD COLUMN device_frame TEXT DEFAULT 'mobile';");
  } catch {}

  // Seed default motion graphics templates
  const now = new Date().toISOString();
  const seedTpl = db.prepare(`
    INSERT OR IGNORE INTO video_templates
      (template_key, name, description, animation_style, default_resolution, default_fps, config_json, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `);
  seedTpl.run(
    'eduplay_emerald_hd',
    'EduPlay Emerald Showcase (Full HD)',
    'Brand-matched deep emerald & golden accent SaaS walkthrough with animated cursor & subtitles.',
    'eduplay_emerald',
    '1080p',
    30,
    JSON.stringify({ subtitleStyle: 'modern_pill', backgroundMusic: true }),
    now
  );
  seedTpl.run(
    'saas_dark_pro',
    'Enterprise Dark Studio (Full HD)',
    'Sleek slate-dark enterprise demo with glassmorphism callouts and glowing highlights.',
    'saas_dark',
    '1080p',
    30,
    JSON.stringify({ subtitleStyle: 'modern_pill', backgroundMusic: true }),
    now
  );
  seedTpl.run(
    'mobile_vertical_reel',
    'Mobile Vertical Walkthrough (9:16)',
    'Vertical 1080x1920 format optimized for mobile sharing, reels, and parent onboarding.',
    'eduplay_emerald',
    'vertical',
    30,
    JSON.stringify({ subtitleStyle: 'classic_bar', backgroundMusic: true }),
    now
  );
}

export function addLog(
  stage: string,
  message: string,
  level: 'info' | 'warn' | 'error' = 'info',
  projectId: number | null = null,
  jobId: number | null = null
) {
  const db = getVideoStudioDB();
  db.prepare(
    `INSERT INTO video_generation_logs (project_id, job_id, level, stage, message, created_at)
     VALUES (?, ?, ?, ?, ?, ?)`
  ).run(projectId, jobId, level, stage, message, new Date().toISOString());
}

export function saveDiscoveredInventory(modules: DiscoveredModule[]) {
  const db = getVideoStudioDB();
  const now = new Date().toISOString();

  const upsertModule = db.prepare(`
    INSERT INTO video_modules
      (module_key, name, category, icon, route_name, web_path, description, objective, user_role, source_file, sort_order, discovered_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(module_key) DO UPDATE SET
      name=excluded.name,
      category=excluded.category,
      icon=excluded.icon,
      route_name=excluded.route_name,
      web_path=excluded.web_path,
      description=excluded.description,
      objective=excluded.objective,
      user_role=excluded.user_role,
      source_file=excluded.source_file,
      sort_order=excluded.sort_order,
      discovered_at=excluded.discovered_at
  `);

  const getModuleId = db.prepare('SELECT id FROM video_modules WHERE module_key = ?');

  const upsertFeature = db.prepare(`
    INSERT INTO video_features
      (module_id, module_key, feature_key, name, description, objective, user_role,
       prerequisites_json, steps_json, expected_result, validation_rules_json,
       dependencies_json, related_features_json, source_file)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(feature_key) DO UPDATE SET
      module_id=excluded.module_id,
      name=excluded.name,
      description=excluded.description,
      objective=excluded.objective,
      user_role=excluded.user_role,
      prerequisites_json=excluded.prerequisites_json,
      steps_json=excluded.steps_json,
      expected_result=excluded.expected_result,
      validation_rules_json=excluded.validation_rules_json,
      dependencies_json=excluded.dependencies_json,
      related_features_json=excluded.related_features_json,
      source_file=excluded.source_file
  `);

  for (const mod of modules) {
    upsertModule.run(
      mod.moduleKey,
      mod.name,
      mod.category,
      mod.icon,
      mod.routeName,
      mod.webPath,
      mod.description,
      mod.objective,
      mod.userRole,
      mod.sourceFile,
      mod.sortOrder,
      now
    );
    const row = getModuleId.get(mod.moduleKey) as { id: number };
    for (const feat of mod.features) {
      upsertFeature.run(
        row.id,
        mod.moduleKey,
        feat.featureKey,
        feat.name,
        feat.description,
        feat.objective,
        feat.userRole,
        JSON.stringify(feat.prerequisites),
        JSON.stringify(feat.steps),
        feat.expectedResult,
        JSON.stringify(feat.validationRules),
        JSON.stringify(feat.dependencies),
        JSON.stringify(feat.relatedFeatures),
        feat.sourceFile
      );
    }
  }
}

export function listDiscoveredModules(): DiscoveredModule[] {
  const db = getVideoStudioDB();
  const mods = db
    .prepare('SELECT * FROM video_modules ORDER BY sort_order ASC, id ASC')
    .all() as any[];
  const feats = db.prepare('SELECT * FROM video_features ORDER BY id ASC').all() as any[];

  return mods.map((m) => ({
    id: m.id,
    moduleKey: m.module_key,
    name: m.name,
    category: m.category,
    icon: m.icon,
    routeName: m.route_name,
    webPath: m.web_path,
    description: m.description,
    objective: m.objective,
    userRole: m.user_role,
    sourceFile: m.source_file,
    sortOrder: m.sort_order,
    features: feats
      .filter((f) => f.module_key === m.module_key)
      .map((f) => ({
        id: f.id,
        moduleKey: f.module_key,
        featureKey: f.feature_key,
        name: f.name,
        description: f.description,
        objective: f.objective,
        userRole: f.user_role,
        prerequisites: JSON.parse(f.prerequisites_json || '[]'),
        steps: JSON.parse(f.steps_json || '[]'),
        expectedResult: f.expected_result,
        validationRules: JSON.parse(f.validation_rules_json || '[]'),
        dependencies: JSON.parse(f.dependencies_json || '[]'),
        relatedFeatures: JSON.parse(f.related_features_json || '[]'),
        sourceFile: f.source_file,
      })),
  }));
}

export function createProject(config: VideoProjectConfig, role: string = 'parent_admin'): number {
  const db = getVideoStudioDB();
  const now = new Date().toISOString();
  const res = db
    .prepare(
      `INSERT INTO video_projects
        (title, description, walkthrough_type, status, config_json, total_duration_seconds, created_by_role, created_at, updated_at)
       VALUES (?, ?, ?, 'draft', ?, 0, ?, ?, ?)`
    )
    .run(
      config.title,
      config.description || '',
      config.walkthroughType,
      JSON.stringify(config),
      role,
      now,
      now
    );
  return Number(res.lastInsertRowid);
}

export function updateProjectStatus(projectId: number, status: VideoProjectRecord['status']) {
  const db = getVideoStudioDB();
  db.prepare('UPDATE video_projects SET status = ?, updated_at = ? WHERE id = ?').run(
    status,
    new Date().toISOString(),
    projectId
  );
}

export function updateProjectConfig(projectId: number, config: VideoProjectConfig) {
  const db = getVideoStudioDB();
  db.prepare(
    'UPDATE video_projects SET title = ?, description = ?, walkthrough_type = ?, config_json = ?, updated_at = ? WHERE id = ?'
  ).run(
    config.title,
    config.description || '',
    config.walkthroughType,
    JSON.stringify(config),
    new Date().toISOString(),
    projectId
  );
}

export function saveProjectScenes(
  projectId: number,
  scenes: VideoSceneData[],
  provider: string = 'local',
  modelName: string = 'system-grounded-v1',
  language: string = 'en'
) {
  const db = getVideoStudioDB();
  const now = new Date().toISOString();

  db.prepare('DELETE FROM video_scenes WHERE project_id = ?').run(projectId);

  const insertScene = db.prepare(`
    INSERT INTO video_scenes (
      project_id, scene_number, scene_type, module_key, title, narration,
      visual_description, screen_instructions, cursor_waypoints_json, highlight_box_json,
      animation_type, on_screen_title, on_screen_bullets_json, subtitle_text,
      duration_seconds, transition_type, audio_instructions, screenshot_url,
      secondary_screenshot_url, device_frame, audio_url, audio_duration_seconds
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  let totalDuration = 0;
  scenes.forEach((s, idx) => {
    const dur = Math.max(3, Number(s.durationSeconds) || 6);
    totalDuration += dur;
    insertScene.run(
      projectId,
      idx + 1,
      s.sceneType,
      s.moduleKey ?? null,
      s.title,
      s.narration,
      s.visualDescription,
      s.screenInstructions,
      JSON.stringify(s.cursorWaypoints || []),
      s.highlightBox ? JSON.stringify(s.highlightBox) : null,
      s.animationType || 'zoom_focus',
      s.onScreenTitle || s.title,
      JSON.stringify(s.onScreenBullets || []),
      s.subtitleText || s.narration,
      dur,
      s.transitionType || 'fade',
      s.audioInstructions || 'Warm professional software trainer voice with subtle background music',
      s.screenshotUrl ?? null,
      s.secondaryScreenshotUrl ?? null,
      s.deviceFrame || 'mobile',
      s.audioUrl ?? null,
      s.audioDurationSeconds ?? null
    );
  });

  // Record script snapshot
  const verRow = db
    .prepare('SELECT COALESCE(MAX(version), 0) as maxVer FROM video_scripts WHERE project_id = ?')
    .get(projectId) as { maxVer: number };
  db.prepare(
    `INSERT INTO video_scripts (project_id, version, provider, model_name, language, full_script_json, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?)`
  ).run(projectId, (verRow?.maxVer || 0) + 1, provider, modelName, language, JSON.stringify(scenes), now);

  db.prepare(
    'UPDATE video_projects SET total_duration_seconds = ?, updated_at = ? WHERE id = ?'
  ).run(totalDuration, now, projectId);
}

export function updateSingleScene(sceneId: number, patch: Partial<VideoSceneData>) {
  const db = getVideoStudioDB();
  const row = db.prepare('SELECT * FROM video_scenes WHERE id = ?').get(sceneId) as any;
  if (!row) return null;

  const updated = {
    title: patch.title ?? row.title,
    narration: patch.narration ?? row.narration,
    subtitle_text: patch.subtitleText ?? patch.narration ?? row.subtitle_text,
    on_screen_title: patch.onScreenTitle ?? patch.title ?? row.on_screen_title,
    on_screen_bullets_json:
      patch.onScreenBullets !== undefined
        ? JSON.stringify(patch.onScreenBullets)
        : row.on_screen_bullets_json,
    animation_type: patch.animationType ?? row.animation_type,
    transition_type: patch.transitionType ?? row.transition_type,
    duration_seconds:
      patch.durationSeconds !== undefined
        ? Math.max(3, Number(patch.durationSeconds))
        : row.duration_seconds,
    screenshot_url: patch.screenshotUrl !== undefined ? patch.screenshotUrl : row.screenshot_url,
    secondary_screenshot_url:
      patch.secondaryScreenshotUrl !== undefined
        ? patch.secondaryScreenshotUrl
        : row.secondary_screenshot_url,
    device_frame: patch.deviceFrame !== undefined ? patch.deviceFrame : row.device_frame,
    audio_url: patch.audioUrl !== undefined ? patch.audioUrl : row.audio_url,
    audio_duration_seconds:
      patch.audioDurationSeconds !== undefined
        ? patch.audioDurationSeconds
        : row.audio_duration_seconds,
  };

  db.prepare(
    `UPDATE video_scenes SET
      title = ?, narration = ?, subtitle_text = ?, on_screen_title = ?,
      on_screen_bullets_json = ?, animation_type = ?, transition_type = ?,
      duration_seconds = ?, screenshot_url = ?, secondary_screenshot_url = ?,
      device_frame = ?, audio_url = ?, audio_duration_seconds = ?
     WHERE id = ?`
  ).run(
    updated.title,
    updated.narration,
    updated.subtitle_text,
    updated.on_screen_title,
    updated.on_screen_bullets_json,
    updated.animation_type,
    updated.transition_type,
    updated.duration_seconds,
    updated.screenshot_url,
    updated.secondary_screenshot_url,
    updated.device_frame,
    updated.audio_url,
    updated.audio_duration_seconds,
    sceneId
  );

  // Recalculate project total duration
  const sumRow = db
    .prepare('SELECT COALESCE(SUM(duration_seconds), 0) as total FROM video_scenes WHERE project_id = ?')
    .get(row.project_id) as { total: number };
  db.prepare('UPDATE video_projects SET total_duration_seconds = ?, updated_at = ? WHERE id = ?').run(
    sumRow.total,
    new Date().toISOString(),
    row.project_id
  );

  return getProjectById(row.project_id);
}

export function reorderProjectScenes(projectId: number, orderedSceneIds: number[]) {
  const db = getVideoStudioDB();
  const stmt = db.prepare(
    'UPDATE video_scenes SET scene_number = ? WHERE id = ? AND project_id = ?'
  );
  orderedSceneIds.forEach((id, idx) => {
    stmt.run(idx + 1, id, projectId);
  });
  db.prepare('UPDATE video_projects SET updated_at = ? WHERE id = ?').run(
    new Date().toISOString(),
    projectId
  );
}

export function getScenesForProject(projectId: number): VideoSceneData[] {
  const db = getVideoStudioDB();
  const rows = db
    .prepare('SELECT * FROM video_scenes WHERE project_id = ? ORDER BY scene_number ASC, id ASC')
    .all(projectId) as any[];
  return rows.map((r) => ({
    id: r.id,
    projectId: r.project_id,
    sceneNumber: r.scene_number,
    sceneType: r.scene_type,
    moduleKey: r.module_key,
    title: r.title,
    narration: r.narration,
    visualDescription: r.visual_description,
    screenInstructions: r.screen_instructions,
    cursorWaypoints: JSON.parse(r.cursor_waypoints_json || '[]'),
    highlightBox: r.highlight_box_json ? JSON.parse(r.highlight_box_json) : null,
    animationType: r.animation_type,
    onScreenTitle: r.on_screen_title,
    onScreenBullets: JSON.parse(r.on_screen_bullets_json || '[]'),
    subtitleText: r.subtitle_text,
    durationSeconds: r.duration_seconds,
    transitionType: r.transition_type,
    audioInstructions: r.audio_instructions,
    screenshotUrl: r.screenshot_url,
    secondaryScreenshotUrl: r.secondary_screenshot_url,
    deviceFrame: r.device_frame || 'mobile',
    audioUrl: r.audio_url,
    audioDurationSeconds: r.audio_duration_seconds,
  }));
}

export function getProjectById(projectId: number): VideoProjectRecord | null {
  const db = getVideoStudioDB();
  const row = db.prepare('SELECT * FROM video_projects WHERE id = ?').get(projectId) as any;
  if (!row) return null;

  const scenes = getScenesForProject(projectId);
  const latestJobRow = db
    .prepare('SELECT * FROM video_render_jobs WHERE project_id = ? ORDER BY id DESC LIMIT 1')
    .get(projectId) as any;
  const exportRows = db
    .prepare('SELECT * FROM video_exports WHERE project_id = ? ORDER BY id DESC')
    .all(projectId) as any[];

  return {
    id: row.id,
    title: row.title,
    description: row.description,
    walkthroughType: row.walkthrough_type,
    status: row.status,
    config: JSON.parse(row.config_json),
    totalDurationSeconds: row.total_duration_seconds || 0,
    sceneCount: scenes.length,
    createdByRole: row.created_by_role,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    scenes,
    latestJob: latestJobRow ? mapJob(latestJobRow) : null,
    exports: exportRows.map(mapExport),
  };
}

export function listProjects(): VideoProjectRecord[] {
  const db = getVideoStudioDB();
  const rows = db.prepare('SELECT id FROM video_projects ORDER BY id DESC').all() as { id: number }[];
  return rows.map((r) => getProjectById(r.id)!).filter(Boolean);
}

export function deleteProject(projectId: number) {
  const db = getVideoStudioDB();
  db.prepare('DELETE FROM video_projects WHERE id = ?').run(projectId);
}

export function recordAsset(params: {
  projectId: number | null;
  sceneId: number | null;
  moduleKey: string | null;
  assetType: string;
  filePath: string;
  publicUrl: string;
  mimeType: string;
  fileSizeBytes: number;
  width?: number;
  height?: number;
  metadata?: Record<string, unknown>;
}) {
  const db = getVideoStudioDB();
  db.prepare(
    `INSERT INTO video_assets
      (project_id, scene_id, module_key, asset_type, file_path, public_url, mime_type, file_size_bytes, width, height, metadata_json, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    params.projectId,
    params.sceneId,
    params.moduleKey,
    params.assetType,
    params.filePath,
    params.publicUrl,
    params.mimeType,
    params.fileSizeBytes,
    params.width ?? null,
    params.height ?? null,
    JSON.stringify(params.metadata || {}),
    new Date().toISOString()
  );
}

export function recordVoiceover(params: {
  projectId: number;
  sceneId: number;
  provider: string;
  voiceName: string;
  language: string;
  speed: number;
  filePath: string;
  publicUrl: string;
  durationSeconds: number;
}) {
  const db = getVideoStudioDB();
  db.prepare(
    `INSERT INTO video_voiceovers
      (project_id, scene_id, provider, voice_name, language, speed, file_path, public_url, duration_seconds, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    params.projectId,
    params.sceneId,
    params.provider,
    params.voiceName,
    params.language,
    params.speed,
    params.filePath,
    params.publicUrl,
    params.durationSeconds,
    new Date().toISOString()
  );
}

export function createRenderJob(projectId: number): number {
  const db = getVideoStudioDB();
  const res = db
    .prepare(
      `INSERT INTO video_render_jobs (project_id, status, progress, current_step, created_at)
       VALUES (?, 'queued', 0, 'Queued for background processing', ?)`
    )
    .run(projectId, new Date().toISOString());
  return Number(res.lastInsertRowid);
}

export function updateRenderJob(
  jobId: number,
  patch: {
    status?: VideoRenderJobRecord['status'];
    progress?: number;
    currentStep?: string;
    estimatedRemainingSeconds?: number | null;
    errorMessage?: string | null;
    startedAt?: string | null;
    completedAt?: string | null;
  }
) {
  const db = getVideoStudioDB();
  const cur = db.prepare('SELECT * FROM video_render_jobs WHERE id = ?').get(jobId) as any;
  if (!cur) return;
  db.prepare(
    `UPDATE video_render_jobs SET
      status = ?, progress = ?, current_step = ?, estimated_remaining_seconds = ?,
      error_message = ?, started_at = ?, completed_at = ?
     WHERE id = ?`
  ).run(
    patch.status ?? cur.status,
    patch.progress ?? cur.progress,
    patch.currentStep ?? cur.current_step,
    patch.estimatedRemainingSeconds !== undefined
      ? patch.estimatedRemainingSeconds
      : cur.estimated_remaining_seconds,
    patch.errorMessage !== undefined ? patch.errorMessage : cur.error_message,
    patch.startedAt !== undefined ? patch.startedAt : cur.started_at,
    patch.completedAt !== undefined ? patch.completedAt : cur.completed_at,
    jobId
  );
}

export function getRenderJob(jobId: number): VideoRenderJobRecord | null {
  const db = getVideoStudioDB();
  const row = db.prepare('SELECT * FROM video_render_jobs WHERE id = ?').get(jobId) as any;
  return row ? mapJob(row) : null;
}

export function recordExport(params: {
  projectId: number;
  jobId: number | null;
  format: 'mp4' | 'srt' | 'thumbnail' | 'audio';
  resolution: string;
  fps: number;
  filePath: string;
  publicUrl: string;
  fileSizeBytes: number;
}) {
  const db = getVideoStudioDB();
  db.prepare(
    `INSERT INTO video_exports
      (project_id, job_id, format, resolution, fps, file_path, public_url, file_size_bytes, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    params.projectId,
    params.jobId,
    params.format,
    params.resolution,
    params.fps,
    params.filePath,
    params.publicUrl,
    params.fileSizeBytes,
    new Date().toISOString()
  );
}

export function listLogs(projectId?: number, limit: number = 60): VideoGenerationLogRecord[] {
  const db = getVideoStudioDB();
  const rows = projectId
    ? (db
        .prepare(
          'SELECT * FROM video_generation_logs WHERE project_id = ? ORDER BY id DESC LIMIT ?'
        )
        .all(projectId, limit) as any[])
    : (db
        .prepare('SELECT * FROM video_generation_logs ORDER BY id DESC LIMIT ?')
        .all(limit) as any[]);
  return rows.map((r) => ({
    id: r.id,
    projectId: r.project_id,
    jobId: r.job_id,
    level: r.level,
    stage: r.stage,
    message: r.message,
    createdAt: r.created_at,
  }));
}

export function getTemplates() {
  const db = getVideoStudioDB();
  return db.prepare('SELECT * FROM video_templates ORDER BY id ASC').all();
}

export function getStudioOverview(providers: VideoStudioOverview['providers']): VideoStudioOverview {
  const db = getVideoStudioDB();
  const totalVideos = (db.prepare('SELECT COUNT(*) as c FROM video_projects').get() as any).c;
  const completed = (
    db.prepare("SELECT COUNT(*) as c FROM video_projects WHERE status = 'completed'").get() as any
  ).c;
  const failed = (
    db.prepare("SELECT COUNT(*) as c FROM video_projects WHERE status = 'failed'").get() as any
  ).c;
  const inProgress = (
    db
      .prepare(
        "SELECT COUNT(*) as c FROM video_projects WHERE status IN ('analyzing','scripting','capturing','voicing','rendering')"
      )
      .get() as any
  ).c;
  const totalModulesDocumented = (
    db.prepare('SELECT COUNT(*) as c FROM video_modules').get() as any
  ).c;
  const totalFeaturesDocumented = (
    db.prepare('SELECT COUNT(*) as c FROM video_features').get() as any
  ).c;

  return {
    totalVideos,
    inProgress,
    completed,
    failed,
    totalModulesDocumented,
    totalFeaturesDocumented,
    providers,
  };
}

function mapJob(r: any): VideoRenderJobRecord {
  return {
    id: r.id,
    projectId: r.project_id,
    status: r.status,
    progress: r.progress,
    currentStep: r.current_step,
    estimatedRemainingSeconds: r.estimated_remaining_seconds,
    errorMessage: r.error_message,
    startedAt: r.started_at,
    completedAt: r.completed_at,
    createdAt: r.created_at,
  };
}

function mapExport(r: any): VideoExportRecord {
  return {
    id: r.id,
    projectId: r.project_id,
    jobId: r.job_id,
    format: r.format,
    resolution: r.resolution,
    fps: r.fps,
    filePath: r.file_path,
    publicUrl: r.public_url,
    fileSizeBytes: r.file_size_bytes,
    createdAt: r.created_at,
  };
}

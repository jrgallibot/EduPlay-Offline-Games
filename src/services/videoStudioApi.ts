/**
 * Typed client for the EduPlay Offline AI Video Studio REST API.
 * Strictly zero AI API keys on the frontend — all LLM/TTS credentials remain server-side in .env.
 */
import { Platform } from 'react-native';
import {
  DiscoveredModule,
  VideoGenerationLogRecord,
  VideoProjectConfig,
  VideoProjectRecord,
  VideoRenderJobRecord,
  VideoSceneData,
  VideoStudioOverview,
} from '../types/videoStudio';

const STORAGE_URL_KEY = 'eduplay_video_studio_server_url';

export function getVideoStudioServerOrigin(): string {
  if (Platform.OS === 'web' && typeof window !== 'undefined') {
    try {
      const saved = window.localStorage.getItem(STORAGE_URL_KEY);
      if (saved && /^https?:\/\//i.test(saved)) {
        return saved.replace(/\/+$/, '');
      }
    } catch {}
    const host = window.location.hostname || 'localhost';
    return `http://${host}:4050`;
  }
  return 'http://localhost:4050';
}

export function setVideoStudioServerOrigin(url: string) {
  if (Platform.OS === 'web' && typeof window !== 'undefined') {
    try {
      const clean = url.trim().replace(/\/+$/, '');
      if (clean) {
        window.localStorage.setItem(STORAGE_URL_KEY, clean);
      } else {
        window.localStorage.removeItem(STORAGE_URL_KEY);
      }
    } catch {}
  }
}

export function resolveStudioMediaUrl(publicPath: string | null | undefined): string | null {
  if (!publicPath) return null;
  if (/^https?:\/\//i.test(publicPath)) return publicPath;
  return `${getVideoStudioServerOrigin()}${publicPath.startsWith('/') ? publicPath : `/${publicPath}`}`;
}

async function apiFetch<T>(endpoint: string, options: RequestInit = {}): Promise<T> {
  const base = `${getVideoStudioServerOrigin()}/api/video-studio`;
  const resp = await fetch(`${base}${endpoint}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      'X-EduPlay-Role': 'parent_admin',
      ...(options.headers || {}),
    },
  });

  const data = await resp.json().catch(() => ({}));
  if (!resp.ok) {
    throw new Error(data?.error || `Video Studio API error (${resp.status})`);
  }
  return data as T;
}

export interface VideoTemplateItem {
  id: number;
  template_key: string;
  name: string;
  description: string;
  animation_style: string;
  default_resolution: string;
  default_fps: number;
  config_json: string;
}

export const videoStudioApi = {
  getOverview: () =>
    apiFetch<VideoStudioOverview & { ambientMusicUrl?: string }>('/overview'),

  getModules: () =>
    apiFetch<{ modules: DiscoveredModule[]; count: number }>('/modules'),

  analyzeSystem: () =>
    apiFetch<{
      appName: string;
      version: string;
      totalModules: number;
      totalFeatures: number;
      modules: DiscoveredModule[];
    }>('/analyze', { method: 'POST' }),

  getTemplates: () =>
    apiFetch<{ templates: VideoTemplateItem[] }>('/templates'),

  listProjects: () =>
    apiFetch<{ projects: VideoProjectRecord[] }>('/projects'),

  getProject: (projectId: number) =>
    apiFetch<{ project: VideoProjectRecord }>(`/projects/${projectId}`),

  createProject: (config: Partial<VideoProjectConfig>) =>
    apiFetch<{ project: VideoProjectRecord }>('/projects', {
      method: 'POST',
      body: JSON.stringify(config),
    }),

  updateProject: (projectId: number, config: Partial<VideoProjectConfig>) =>
    apiFetch<{ project: VideoProjectRecord }>(`/projects/${projectId}`, {
      method: 'PUT',
      body: JSON.stringify(config),
    }),

  deleteProject: (projectId: number) =>
    apiFetch<{ deleted: boolean; id: number }>(`/projects/${projectId}`, {
      method: 'DELETE',
    }),

  generateCompleteWalkthrough: (
    overrides: Partial<VideoProjectConfig> & { autoRender?: boolean } = {}
  ) =>
    apiFetch<{ project: VideoProjectRecord; jobId: number | null }>(
      '/projects/generate-complete',
      {
        method: 'POST',
        body: JSON.stringify(overrides),
      }
    ),

  regenerateScript: (projectId: number, configOverrides?: Partial<VideoProjectConfig>) =>
    apiFetch<{ project: VideoProjectRecord; provider: string; modelName: string }>(
      `/projects/${projectId}/script`,
      {
        method: 'POST',
        body: JSON.stringify(configOverrides || {}),
      }
    ),

  captureScreens: (projectId: number) =>
    apiFetch<{ capturedCount: number; project: VideoProjectRecord }>(
      `/projects/${projectId}/capture`,
      { method: 'POST' }
    ),

  generateVoiceovers: (projectId: number) =>
    apiFetch<{ voicedCount: number; project: VideoProjectRecord }>(
      `/projects/${projectId}/voiceovers`,
      { method: 'POST' }
    ),

  updateScene: (sceneId: number, patch: Partial<VideoSceneData>) =>
    apiFetch<{ project: VideoProjectRecord }>(`/scenes/${sceneId}`, {
      method: 'PUT',
      body: JSON.stringify(patch),
    }),

  regenerateSceneVoice: (
    sceneId: number,
    options: { narration?: string; voiceGender?: string; voiceSpeed?: number } = {}
  ) =>
    apiFetch<{ project: VideoProjectRecord }>(`/scenes/${sceneId}/regenerate-voice`, {
      method: 'POST',
      body: JSON.stringify(options),
    }),

  reorderScenes: (projectId: number, orderedSceneIds: number[]) =>
    apiFetch<{ project: VideoProjectRecord }>(`/projects/${projectId}/scenes/reorder`, {
      method: 'POST',
      body: JSON.stringify({ orderedSceneIds }),
    }),

  startRender: (projectId: number) =>
    apiFetch<{ jobId: number; job: VideoRenderJobRecord; project: VideoProjectRecord }>(
      `/projects/${projectId}/render`,
      { method: 'POST' }
    ),

  getRenderJob: (jobId: number) =>
    apiFetch<{ job: VideoRenderJobRecord; project: VideoProjectRecord }>(`/jobs/${jobId}`),

  cancelRenderJob: (jobId: number) =>
    apiFetch<{ cancelled: boolean; job: VideoRenderJobRecord }>(`/jobs/${jobId}/cancel`, {
      method: 'POST',
    }),

  retryRenderJob: (jobId: number) =>
    apiFetch<{ jobId: number; job: VideoRenderJobRecord }>(`/jobs/${jobId}/retry`, {
      method: 'POST',
    }),

  getLogs: (projectId?: number, limit: number = 60) => {
    const qs = new URLSearchParams({ limit: String(limit) });
    if (projectId) qs.set('projectId', String(projectId));
    return apiFetch<{ logs: VideoGenerationLogRecord[] }>(`/logs?${qs.toString()}`);
  },
};

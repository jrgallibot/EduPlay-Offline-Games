/**
 * Shared TypeScript contracts for the EduPlay Offline AI Video Studio
 * (used across Backend API, Remotion compositions, and Frontend UI).
 */

export type WalkthroughType =
  | 'complete_system'
  | 'module'
  | 'feature'
  | 'role_training'
  | 'workflow'
  | 'onboarding'
  | 'system_intro'
  | 'release_update';

export type ResolutionPreset = '1080p' | '720p' | 'vertical' | 'square';

export type AnimationStyle = 'eduplay_emerald' | 'saas_dark' | 'clean_light';

export type SubtitleStyle = 'modern_pill' | 'classic_bar' | 'minimal' | 'off';

export type TtsProvider = 'auto' | 'edge_neural' | 'openai' | 'elevenlabs' | 'local';

export type VoiceGender = 'female' | 'male';

export type LanguageCode = 'en' | 'fil' | 'ceb';

export type TransitionType = 'fade' | 'slide' | 'zoom' | 'wipe';

export type SceneType =
  | 'intro'
  | 'overview'
  | 'dashboard'
  | 'module_overview'
  | 'module_demo'
  | 'workflow'
  | 'roles'
  | 'reports'
  | 'best_practices'
  | 'closing';

export interface ResolutionDimensions {
  width: number;
  height: number;
  label: string;
}

export const RESOLUTION_MAP: Record<ResolutionPreset, ResolutionDimensions> = {
  '1080p': { width: 1920, height: 1080, label: 'Full HD (1920×1080)' },
  '720p': { width: 1280, height: 720, label: 'HD (1280×720)' },
  vertical: { width: 1080, height: 1920, label: 'Vertical Mobile (1080×1920)' },
  square: { width: 1080, height: 1080, label: 'Square Social (1080×1080)' },
};

export interface CursorWaypoint {
  /** Normalized progress within the scene (0.0 to 1.0) */
  t: number;
  /** X coordinate as percentage (0 to 100) of the preview frame */
  x: number;
  /** Y coordinate as percentage (0 to 100) of the preview frame */
  y: number;
  click?: boolean;
  label?: string;
}

export interface HighlightBox {
  x: number;
  y: number;
  width: number;
  height: number;
  label?: string;
}

export interface DiscoveredFeature {
  id?: number;
  moduleKey: string;
  featureKey: string;
  name: string;
  description: string;
  objective: string;
  userRole: string;
  prerequisites: string[];
  steps: string[];
  expectedResult: string;
  validationRules: string[];
  dependencies: string[];
  relatedFeatures: string[];
  sourceFile: string;
}

export interface DiscoveredModule {
  id?: number;
  moduleKey: string;
  name: string;
  category: string;
  icon: string;
  routeName: string;
  webPath: string;
  description: string;
  objective: string;
  userRole: string;
  sourceFile: string;
  sortOrder: number;
  features: DiscoveredFeature[];
}

export interface VideoSceneData {
  id?: number;
  projectId?: number;
  sceneNumber: number;
  sceneType: SceneType;
  moduleKey?: string | null;
  title: string;
  narration: string;
  visualDescription: string;
  screenInstructions: string;
  cursorWaypoints: CursorWaypoint[];
  highlightBox?: HighlightBox | null;
  animationType: string;
  onScreenTitle: string;
  onScreenBullets: string[];
  subtitleText: string;
  durationSeconds: number;
  transitionType: TransitionType;
  audioInstructions: string;
  screenshotUrl?: string | null;
  secondaryScreenshotUrl?: string | null;
  deviceFrame?: 'mobile' | 'desktop' | 'dual_mobile' | 'download_showcase';
  audioUrl?: string | null;
  audioDurationSeconds?: number | null;
}

export interface VideoProjectConfig {
  title: string;
  description: string;
  walkthroughType: WalkthroughType;
  targetAudience: string;
  language: LanguageCode;
  ttsProvider: TtsProvider;
  voiceGender: VoiceGender;
  voiceName: string;
  voiceSpeed: number;
  resolution: ResolutionPreset;
  fps: 30 | 60;
  animationStyle: AnimationStyle;
  backgroundMusic: boolean;
  subtitleStyle: SubtitleStyle;
  durationPreference: 'concise' | 'standard' | 'comprehensive';
  selectedModuleKeys: string[];
}

export interface VideoProjectRecord {
  id: number;
  title: string;
  description: string;
  walkthroughType: WalkthroughType;
  status: 'draft' | 'analyzing' | 'scripting' | 'capturing' | 'voicing' | 'ready_preview' | 'rendering' | 'completed' | 'failed';
  config: VideoProjectConfig;
  totalDurationSeconds: number;
  sceneCount: number;
  createdByRole: string;
  createdAt: string;
  updatedAt: string;
  scenes?: VideoSceneData[];
  latestJob?: VideoRenderJobRecord | null;
  exports?: VideoExportRecord[];
}

export interface VideoRenderJobRecord {
  id: number;
  projectId: number;
  status: 'queued' | 'capturing' | 'voicing' | 'bundling' | 'rendering' | 'completed' | 'failed' | 'cancelled';
  progress: number;
  currentStep: string;
  estimatedRemainingSeconds: number | null;
  errorMessage: string | null;
  startedAt: string | null;
  completedAt: string | null;
  createdAt: string;
}

export interface VideoExportRecord {
  id: number;
  projectId: number;
  jobId: number | null;
  format: 'mp4' | 'srt' | 'thumbnail' | 'audio';
  resolution: string;
  fps: number;
  filePath: string;
  publicUrl: string;
  fileSizeBytes: number;
  createdAt: string;
}

export interface VideoGenerationLogRecord {
  id: number;
  projectId: number | null;
  jobId: number | null;
  level: 'info' | 'warn' | 'error';
  stage: string;
  message: string;
  createdAt: string;
}

export interface VideoStudioOverview {
  totalVideos: number;
  inProgress: number;
  completed: number;
  failed: number;
  totalModulesDocumented: number;
  totalFeaturesDocumented: number;
  providers: {
    scriptProvider: string;
    ttsProvider: string;
    chromeAvailable: boolean;
  };
}

export interface WalkthroughCompositionProps {
  projectTitle: string;
  systemName: string;
  systemVersion: string;
  animationStyle: AnimationStyle;
  subtitleStyle: SubtitleStyle;
  backgroundMusic: boolean;
  fps: number;
  scenes: VideoSceneData[];
}

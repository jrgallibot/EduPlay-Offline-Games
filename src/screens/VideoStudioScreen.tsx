import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Linking,
  Platform,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  TouchableOpacity,
  View,
  useWindowDimensions,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { RouteProp } from '@react-navigation/native';
import { StackNavigationProp } from '@react-navigation/stack';
import { RootStackParamList } from '../navigation/RootNavigator';
import { ParentGateModal } from '../components/ParentGateModal';
import { RemotionPreviewPlayer } from '../components/RemotionPreviewPlayer';
import {
  AnimationStyle,
  DiscoveredModule,
  LanguageCode,
  RESOLUTION_MAP,
  ResolutionPreset,
  SubtitleStyle,
  TransitionType,
  TtsProvider,
  VideoGenerationLogRecord,
  VideoProjectConfig,
  VideoProjectRecord,
  VideoRenderJobRecord,
  VideoStudioOverview,
  VoiceGender,
  WalkthroughType,
} from '../types/videoStudio';
import {
  VideoTemplateItem,
  getVideoStudioServerOrigin,
  resolveStudioMediaUrl,
  setVideoStudioServerOrigin,
  videoStudioApi,
} from '../services/videoStudioApi';
import { COLORS } from '../theme/colors';

type NavProp = StackNavigationProp<RootStackParamList, 'VideoStudio'>;
type ScreenRouteProp = RouteProp<RootStackParamList, 'VideoStudio'>;

interface Props {
  navigation: NavProp;
  route: ScreenRouteProp;
}

type StudioTab = 'overview' | 'create' | 'editor' | 'queue';

const WALKTHROUGH_TYPES: Array<{ key: WalkthroughType; label: string; icon: string }> = [
  { key: 'complete_system', label: 'Complete System Walkthrough', icon: '🌐' },
  { key: 'module', label: 'Individual Module Walkthrough', icon: '🧩' },
  { key: 'feature', label: 'Specific Feature Tutorial', icon: '🎯' },
  { key: 'role_training', label: 'User-Role Training', icon: '👥' },
  { key: 'workflow', label: 'Process / Workflow Guide', icon: '🔀' },
  { key: 'onboarding', label: 'New Parent & Teacher Onboarding', icon: '🎓' },
  { key: 'system_intro', label: 'System Introduction', icon: '✨' },
  { key: 'release_update', label: 'Release Update Demo (v1.1.0)', icon: '🚀' },
];

const LANGUAGES: Array<{ key: LanguageCode; label: string }> = [
  { key: 'en', label: 'English' },
  { key: 'fil', label: 'Filipino' },
  { key: 'ceb', label: 'Bisaya (Cebuano)' },
];

const TTS_PROVIDERS: Array<{ key: TtsProvider; label: string }> = [
  { key: 'auto', label: 'Auto (Best Neural Voice)' },
  { key: 'edge_neural', label: 'Azure Neural Human Voice' },
  { key: 'openai', label: 'OpenAI TTS' },
  { key: 'elevenlabs', label: 'ElevenLabs' },
  { key: 'local', label: 'Offline SAPI Fallback' },
];

const ANIMATION_STYLES: Array<{ key: AnimationStyle; label: string }> = [
  { key: 'eduplay_emerald', label: 'EduPlay Emerald' },
  { key: 'saas_dark', label: 'Enterprise Dark' },
  { key: 'clean_light', label: 'Clean Light' },
];

const SUBTITLE_STYLES: Array<{ key: SubtitleStyle; label: string }> = [
  { key: 'modern_pill', label: 'Modern Pill' },
  { key: 'classic_bar', label: 'Classic Bar' },
  { key: 'minimal', label: 'Minimal' },
  { key: 'off', label: 'Off' },
];

const DURATION_PREFS: Array<{ key: 'concise' | 'standard' | 'comprehensive'; label: string }> = [
  { key: 'concise', label: 'Concise (~1–2m)' },
  { key: 'standard', label: 'Standard (~2–3m)' },
  { key: 'comprehensive', label: 'Comprehensive (All Modules)' },
];

const SCENE_ANIMATIONS = [
  'cinematic_intro',
  'zoom_focus',
  'pan_highlight',
  'workflow_diagram',
  'split_roles',
  'closing_cta',
];

const TRANSITIONS: TransitionType[] = ['fade', 'slide', 'zoom', 'wipe'];

function formatBytes(bytes: number): string {
  if (!bytes || bytes <= 0) return 'Ready';
  if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  return `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

function statusBadgeColors(status: string): { bg: string; text: string } {
  switch (status) {
    case 'completed':
      return { bg: '#DCFCE7', text: '#166534' };
    case 'failed':
      return { bg: '#FEE2E2', text: '#991B1B' };
    case 'rendering':
    case 'capturing':
    case 'voicing':
    case 'bundling':
    case 'queued':
      return { bg: '#FEF3C7', text: '#92400E' };
    default:
      return { bg: '#E0F2FE', text: '#075985' };
  }
}

const VideoStudioScreen: React.FC<Props> = ({ navigation, route }) => {
  const { width } = useWindowDimensions();
  const isWide = width >= 920;

  // Parent/Admin gate (auto-unlocked when coming directly from verified ParentDashboard)
  const [unlocked, setUnlocked] = useState<boolean>(Boolean(route.params?.verified));

  // Server & connectivity state
  const [serverUrlDraft, setServerUrlDraft] = useState(getVideoStudioServerOrigin());
  const [serverOnline, setServerOnline] = useState<boolean>(true);
  const [serverError, setServerError] = useState<string | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  // Studio Data
  const [activeTab, setActiveTab] = useState<StudioTab>('overview');
  const [overview, setOverview] = useState<(VideoStudioOverview & { ambientMusicUrl?: string }) | null>(null);
  const [modules, setModules] = useState<DiscoveredModule[]>([]);
  const [templates, setTemplates] = useState<VideoTemplateItem[]>([]);
  const [projects, setProjects] = useState<VideoProjectRecord[]>([]);
  const [selectedProject, setSelectedProject] = useState<VideoProjectRecord | null>(null);
  const [activeJob, setActiveJob] = useState<VideoRenderJobRecord | null>(null);
  const [logs, setLogs] = useState<VideoGenerationLogRecord[]>([]);

  // Create Video Wizard Form State
  const [formTitle, setFormTitle] = useState('EduPlay Offline — Complete System Walkthrough');
  const [formDesc, setFormDesc] = useState(
    'Full AI-narrated product tutorial explaining EduPlay Offline, its 18 educational games, Parent Control Settings, and offline mobile deployment.'
  );
  const [walkthroughType, setWalkthroughType] = useState<WalkthroughType>('complete_system');
  const [targetAudience, setTargetAudience] = useState('Parents, Teachers & School Administrators');
  const [language, setLanguage] = useState<LanguageCode>('en');
  const [ttsProvider, setTtsProvider] = useState<TtsProvider>('auto');
  const [voiceGender, setVoiceGender] = useState<VoiceGender>('female');
  const [voiceSpeed, setVoiceSpeed] = useState<number>(1.0);
  const [resolution, setResolution] = useState<ResolutionPreset>('1080p');
  const [fps, setFps] = useState<30 | 60>(30);
  const [animationStyle, setAnimationStyle] = useState<AnimationStyle>('eduplay_emerald');
  const [backgroundMusic, setBackgroundMusic] = useState<boolean>(true);
  const [subtitleStyle, setSubtitleStyle] = useState<SubtitleStyle>('modern_pill');
  const [durationPreference, setDurationPreference] = useState<'concise' | 'standard' | 'comprehensive'>('standard');
  const [orderedModuleKeys, setOrderedModuleKeys] = useState<string[]>([]);
  const [selectedModuleKeys, setSelectedModuleKeys] = useState<string[]>([]);
  const [expandedModuleKey, setExpandedModuleKey] = useState<string | null>(null);

  // Scene Editor State
  const [activeSceneIndex, setActiveSceneIndex] = useState<number>(0);
  const [editSceneTitle, setEditSceneTitle] = useState('');
  const [editSceneNarration, setEditSceneNarration] = useState('');
  const [editSceneBullets, setEditSceneBullets] = useState('');
  const [editSceneDuration, setEditSceneDuration] = useState('7');
  const [editSceneAnimation, setEditSceneAnimation] = useState('zoom_focus');
  const [editSceneTransition, setEditSceneTransition] = useState<TransitionType>('fade');

  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 4000);
  };

  const syncSceneEditorFromProject = useCallback(
    (proj: VideoProjectRecord | null, idx: number) => {
      const sc = proj?.scenes?.[idx];
      if (!sc) return;
      setEditSceneTitle(sc.title || '');
      setEditSceneNarration(sc.narration || '');
      setEditSceneBullets((sc.onScreenBullets || []).join('\n'));
      setEditSceneDuration(String(sc.durationSeconds || 6));
      setEditSceneAnimation(sc.animationType || 'zoom_focus');
      setEditSceneTransition(sc.transitionType || 'fade');
    },
    []
  );

  const refreshStudioData = useCallback(
    async (preserveProjectId?: number) => {
      try {
        const [ov, modRes, tplRes, projRes, logRes] = await Promise.all([
          videoStudioApi.getOverview(),
          videoStudioApi.getModules(),
          videoStudioApi.getTemplates(),
          videoStudioApi.listProjects(),
          videoStudioApi.getLogs(preserveProjectId, 60),
        ]);
        setOverview(ov);
        setModules(modRes.modules);
        setTemplates(tplRes.templates);
        setProjects(projRes.projects);
        setLogs(logRes.logs);
        setServerOnline(true);
        setServerError(null);

        // Initialize module selection order once
        setOrderedModuleKeys((prev) => {
          if (prev.length > 0) return prev;
          return modRes.modules.map((m) => m.moduleKey);
        });
        setSelectedModuleKeys((prev) => {
          if (prev.length > 0) return prev;
          return modRes.modules.map((m) => m.moduleKey);
        });

        const targetId = preserveProjectId ?? selectedProject?.id ?? projRes.projects[0]?.id;
        if (targetId) {
          const found = projRes.projects.find((p) => p.id === targetId) || projRes.projects[0] || null;
          setSelectedProject(found);
          if (found?.latestJob) {
            setActiveJob(found.latestJob);
          }
          if (found?.scenes?.length) {
            const safeIdx = Math.min(activeSceneIndex, found.scenes.length - 1);
            setActiveSceneIndex(safeIdx);
            syncSceneEditorFromProject(found, safeIdx);
          }
        }
      } catch (err) {
        setServerOnline(false);
        setServerError((err as Error).message || 'Cannot reach AI Video Studio server.');
      } finally {
        setLoading(false);
      }
    },
    [activeSceneIndex, selectedProject?.id, syncSceneEditorFromProject]
  );

  useEffect(() => {
    if (unlocked) {
      refreshStudioData();
    }
  }, [unlocked]);

  // Poll active render job while running
  useEffect(() => {
    if (pollRef.current) {
      clearInterval(pollRef.current);
      pollRef.current = null;
    }
    const isRunning =
      activeJob &&
      ['queued', 'capturing', 'voicing', 'bundling', 'rendering'].includes(activeJob.status);
    if (!isRunning || !activeJob) return;

    pollRef.current = setInterval(async () => {
      try {
        const res = await videoStudioApi.getRenderJob(activeJob.id);
        setActiveJob(res.job);
        if (res.project) {
          setSelectedProject(res.project);
          setProjects((prev) =>
            prev.map((p) => (p.id === res.project.id ? res.project : p))
          );
        }
        const logRes = await videoStudioApi.getLogs(res.job.projectId, 60);
        setLogs(logRes.logs);

        if (['completed', 'failed', 'cancelled'].includes(res.job.status)) {
          if (pollRef.current) clearInterval(pollRef.current);
          refreshStudioData(res.job.projectId);
          if (res.job.status === 'completed') {
            showToast('Video render complete! MP4, SRT & Thumbnail ready to download.');
          }
        }
      } catch {}
    }, 2000);

    return () => {
      if (pollRef.current) clearInterval(pollRef.current);
    };
  }, [activeJob?.id, activeJob?.status]);

  // Module ordering & selection helpers
  const orderedModules = useMemo(() => {
    const map = new Map(modules.map((m) => [m.moduleKey, m]));
    const list = orderedModuleKeys.map((k) => map.get(k)).filter(Boolean) as DiscoveredModule[];
    const extras = modules.filter((m) => !orderedModuleKeys.includes(m.moduleKey));
    return [...list, ...extras];
  }, [modules, orderedModuleKeys]);

  const toggleModuleKey = (key: string) => {
    setSelectedModuleKeys((prev) =>
      prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]
    );
  };

  const moveModuleOrder = (key: string, dir: -1 | 1) => {
    setOrderedModuleKeys((prev) => {
      const idx = prev.indexOf(key);
      if (idx < 0) return prev;
      const target = idx + dir;
      if (target < 0 || target >= prev.length) return prev;
      const next = [...prev];
      const [item] = next.splice(idx, 1);
      next.splice(target, 0, item);
      return next;
    });
  };

  // Actions
  const handleReScanSystem = async () => {
    setBusyAction('Scanning EduPlay Offline source code...');
    try {
      const res = await videoStudioApi.analyzeSystem();
      setModules(res.modules);
      setOrderedModuleKeys(res.modules.map((m) => m.moduleKey));
      setSelectedModuleKeys(res.modules.map((m) => m.moduleKey));
      await refreshStudioData();
      showToast(`Discovered ${res.totalModules} real modules & ${res.totalFeatures} features!`);
    } catch (err) {
      showToast(`Scan failed: ${(err as Error).message}`);
    } finally {
      setBusyAction(null);
    }
  };

  const handleOneClickCompleteWalkthrough = async () => {
    setBusyAction('Analyzing system, generating script & starting full walkthrough render...');
    try {
      const res = await videoStudioApi.generateCompleteWalkthrough({
        title: `EduPlay Offline — Complete Walkthrough (${new Date().toLocaleDateString()})`,
        resolution,
        fps,
        animationStyle,
        voiceGender,
        language,
        durationPreference,
        backgroundMusic,
        subtitleStyle,
        autoRender: true,
      });
      setSelectedProject(res.project);
      if (res.project.latestJob) {
        setActiveJob(res.project.latestJob);
      }
      setActiveSceneIndex(0);
      syncSceneEditorFromProject(res.project, 0);
      setActiveTab('queue');
      await refreshStudioData(res.project.id);
      showToast('Complete System Walkthrough queued! Capturing screens, voicing & rendering MP4...');
    } catch (err) {
      showToast(`Generation failed: ${(err as Error).message}`);
    } finally {
      setBusyAction(null);
    }
  };

  const handleCreateCustomProject = async () => {
    const activeOrderedSelection = orderedModuleKeys.filter((k) => selectedModuleKeys.includes(k));
    if (activeOrderedSelection.length === 0) {
      showToast('Please select at least one module to include.');
      return;
    }
    setBusyAction('Creating project & generating grounded AI walkthrough script...');
    try {
      const config: VideoProjectConfig = {
        title: formTitle.trim() || 'EduPlay Offline Walkthrough',
        description: formDesc.trim(),
        walkthroughType,
        targetAudience: targetAudience.trim() || 'Parents & Teachers',
        language,
        ttsProvider,
        voiceGender,
        voiceName: voiceGender === 'male' ? 'onyx' : 'nova',
        voiceSpeed,
        resolution,
        fps,
        animationStyle,
        backgroundMusic,
        subtitleStyle,
        durationPreference,
        selectedModuleKeys: activeOrderedSelection,
      };
      const res = await videoStudioApi.createProject(config);
      setSelectedProject(res.project);
      setActiveSceneIndex(0);
      syncSceneEditorFromProject(res.project, 0);
      setActiveTab('editor');
      await refreshStudioData(res.project.id);
      showToast(`Created "${res.project.title}" with ${res.project.sceneCount} scenes!`);
    } catch (err) {
      showToast(`Create failed: ${(err as Error).message}`);
    } finally {
      setBusyAction(null);
    }
  };

  const handleCaptureScreens = async () => {
    if (!selectedProject) return;
    setBusyAction('Playwright is launching EduPlay Offline sandbox & capturing live UI screens...');
    try {
      const res = await videoStudioApi.captureScreens(selectedProject.id);
      setSelectedProject(res.project);
      syncSceneEditorFromProject(res.project, activeSceneIndex);
      showToast(`Captured ${res.capturedCount} real EduPlay UI screenshots!`);
    } catch (err) {
      showToast(`Capture error: ${(err as Error).message}`);
    } finally {
      setBusyAction(null);
    }
  };

  const handleGenerateAllVoiceovers = async () => {
    if (!selectedProject) return;
    setBusyAction('Synthesizing AI voiceovers for all scenes & syncing durations...');
    try {
      const res = await videoStudioApi.generateVoiceovers(selectedProject.id);
      setSelectedProject(res.project);
      syncSceneEditorFromProject(res.project, activeSceneIndex);
      showToast(`Generated ${res.voicedCount} synchronized voiceovers!`);
    } catch (err) {
      showToast(`Voiceover error: ${(err as Error).message}`);
    } finally {
      setBusyAction(null);
    }
  };

  const handleRegenerateScript = async () => {
    if (!selectedProject) return;
    setBusyAction('Regenerating AI walkthrough script...');
    try {
      const res = await videoStudioApi.regenerateScript(selectedProject.id);
      setSelectedProject(res.project);
      setActiveSceneIndex(0);
      syncSceneEditorFromProject(res.project, 0);
      showToast(`Regenerated script via ${res.provider.toUpperCase()} (${res.modelName}).`);
    } catch (err) {
      showToast(`Script error: ${(err as Error).message}`);
    } finally {
      setBusyAction(null);
    }
  };

  const handleSaveSceneEdit = async () => {
    const sc = selectedProject?.scenes?.[activeSceneIndex];
    if (!sc?.id) return;
    setBusyAction('Saving scene edits...');
    try {
      const bullets = editSceneBullets
        .split('\n')
        .map((b) => b.trim())
        .filter(Boolean);
      const res = await videoStudioApi.updateScene(sc.id, {
        title: editSceneTitle.trim() || sc.title,
        onScreenTitle: editSceneTitle.trim() || sc.onScreenTitle,
        narration: editSceneNarration.trim() || sc.narration,
        subtitleText: editSceneNarration.trim() || sc.subtitleText,
        onScreenBullets: bullets,
        animationType: editSceneAnimation,
        transitionType: editSceneTransition,
        durationSeconds: Math.max(3, Number(editSceneDuration) || sc.durationSeconds),
      });
      setSelectedProject(res.project);
      syncSceneEditorFromProject(res.project, activeSceneIndex);
      showToast(`Scene ${sc.sceneNumber} saved!`);
    } catch (err) {
      showToast(`Save failed: ${(err as Error).message}`);
    } finally {
      setBusyAction(null);
    }
  };

  const handleRegenerateSingleVoice = async () => {
    const sc = selectedProject?.scenes?.[activeSceneIndex];
    if (!sc?.id) return;
    setBusyAction(`Synthesizing voiceover for Scene ${sc.sceneNumber}...`);
    try {
      const res = await videoStudioApi.regenerateSceneVoice(sc.id, {
        narration: editSceneNarration.trim() || sc.narration,
      });
      setSelectedProject(res.project);
      syncSceneEditorFromProject(res.project, activeSceneIndex);
      showToast(`Scene ${sc.sceneNumber} voice regenerated & duration synced!`);
    } catch (err) {
      showToast(`Voice error: ${(err as Error).message}`);
    } finally {
      setBusyAction(null);
    }
  };

  const handleMoveScene = async (index: number, dir: -1 | 1) => {
    if (!selectedProject?.scenes) return;
    const target = index + dir;
    if (target < 0 || target >= selectedProject.scenes.length) return;
    const ids = selectedProject.scenes.map((s) => s.id!).filter(Boolean);
    const [moved] = ids.splice(index, 1);
    ids.splice(target, 0, moved);
    try {
      const res = await videoStudioApi.reorderScenes(selectedProject.id, ids);
      setSelectedProject(res.project);
      setActiveSceneIndex(target);
      syncSceneEditorFromProject(res.project, target);
    } catch (err) {
      showToast(`Reorder failed: ${(err as Error).message}`);
    }
  };

  const handleStartRender = async (projId?: number) => {
    const id = projId ?? selectedProject?.id;
    if (!id) return;
    setBusyAction('Enqueueing Remotion MP4 + SRT + Thumbnail render job...');
    try {
      const res = await videoStudioApi.startRender(id);
      setActiveJob(res.job);
      setSelectedProject(res.project);
      setActiveTab('queue');
      showToast(`Render job #${res.jobId} started in background!`);
    } catch (err) {
      showToast(`Render failed: ${(err as Error).message}`);
    } finally {
      setBusyAction(null);
    }
  };

  const handleCancelJob = async (jobId: number) => {
    try {
      const res = await videoStudioApi.cancelRenderJob(jobId);
      setActiveJob(res.job);
      showToast(`Render job #${jobId} cancelled.`);
    } catch (err) {
      showToast(`Cancel failed: ${(err as Error).message}`);
    }
  };

  const handleRetryJob = async (jobId: number) => {
    try {
      const res = await videoStudioApi.retryRenderJob(jobId);
      setActiveJob(res.job);
      showToast(`Retrying render as job #${res.jobId}...`);
    } catch (err) {
      showToast(`Retry failed: ${(err as Error).message}`);
    }
  };

  const handleDeleteProject = async (id: number) => {
    try {
      await videoStudioApi.deleteProject(id);
      if (selectedProject?.id === id) setSelectedProject(null);
      await refreshStudioData();
      showToast('Project deleted.');
    } catch (err) {
      showToast(`Delete failed: ${(err as Error).message}`);
    }
  };

  const applyTemplate = (tpl: VideoTemplateItem) => {
    setAnimationStyle((tpl.animation_style as AnimationStyle) || 'eduplay_emerald');
    setResolution((tpl.default_resolution as ResolutionPreset) || '1080p');
    setFps(tpl.default_fps === 60 ? 60 : 30);
    showToast(`Applied template: ${tpl.name}`);
  };

  const openDownloadUrl = (publicUrl: string, forceDownload = true) => {
    const abs = resolveStudioMediaUrl(publicUrl);
    if (!abs) return;
    const finalUrl = forceDownload ? `${abs}?download=1` : abs;
    if (Platform.OS === 'web' && typeof window !== 'undefined') {
      window.open(finalUrl, '_blank', 'noopener');
    } else {
      Linking.openURL(finalUrl).catch(() => {});
    }
  };

  // Gate screen before Parent/Admin verification
  if (!unlocked) {
    return (
      <SafeAreaView style={styles.safeArea} edges={['bottom', 'left', 'right']}>
        <View style={styles.gateWrap}>
          <Text style={styles.gateEmoji}>🎬</Text>
          <Text style={styles.gateTitle}>AI VIDEO STUDIO</Text>
          <Text style={styles.gateSub}>
            Parent or Administrator verification is required to analyze modules, edit walkthrough
            scripts, and render tutorial videos.
          </Text>
          <ParentGateModal
            visible={true}
            title="Unlock AI Video Studio"
            onSuccess={() => setUnlocked(true)}
            onCancel={() => navigation.goBack()}
          />
        </View>
      </SafeAreaView>
    );
  }

  const activeScene = selectedProject?.scenes?.[activeSceneIndex] || null;
  const mp4Export = selectedProject?.exports?.find((e) => e.format === 'mp4') || null;
  const srtExport = selectedProject?.exports?.find((e) => e.format === 'srt') || null;
  const thumbExport = selectedProject?.exports?.find((e) => e.format === 'thumbnail') || null;
  const audioExport = selectedProject?.exports?.find((e) => e.format === 'audio') || null;

  return (
    <SafeAreaView style={styles.safeArea} edges={['bottom', 'left', 'right']}>
      <ScrollView style={styles.scroll} contentContainerStyle={styles.scrollContent}>
        {/* Top Studio Hero Banner */}
        <View style={styles.heroCard}>
          <View style={styles.heroTop}>
            <View style={{ flex: 1 }}>
              <View style={styles.studioPill}>
                <Text style={styles.studioPillText}>
                  🎬 REMOTION + PLAYWRIGHT + AI VOICEOVER ENGINE
                </Text>
              </View>
              <Text style={styles.heroTitle}>AI VIDEO STUDIO</Text>
              <Text style={styles.heroSub}>
                Automatically inspect EduPlay Offline’s real codebase, capture live sandbox UI
                screens, synthesize narration, preview in Remotion Player, and render HD MP4
                walkthroughs.
              </Text>
            </View>
            <View style={styles.heroActions}>
              <TouchableOpacity
                style={styles.primaryGoldBtn}
                onPress={handleOneClickCompleteWalkthrough}
                disabled={Boolean(busyAction) || !serverOnline}
              >
                <Text style={styles.primaryGoldBtnText}>
                  🎬 GENERATE COMPLETE SYSTEM WALKTHROUGH
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.secondaryGhostBtn}
                onPress={handleReScanSystem}
                disabled={Boolean(busyAction) || !serverOnline}
              >
                <Text style={styles.secondaryGhostBtnText}>🔍 Re-Scan EduPlay Modules</Text>
              </TouchableOpacity>
            </View>
          </View>

          {/* Engine Status Strip */}
          {overview ? (
            <View style={styles.providerStrip}>
              <Text style={styles.providerChip}>
                🧠 Script: {overview.providers.scriptProvider.toUpperCase()}
              </Text>
              <Text style={styles.providerChip}>
                🎙️ Voice: {overview.providers.ttsProvider.toUpperCase()}
              </Text>
              <Text style={styles.providerChip}>
                📸 Capture: {overview.providers.chromeAvailable ? 'Chrome/Edge Ready' : 'Offline'}
              </Text>
              <Text style={styles.providerChip}>
                📦 Inventory: {overview.totalModulesDocumented} Modules /{' '}
                {overview.totalFeaturesDocumented} Features
              </Text>
            </View>
          ) : null}
        </View>

        {/* Server Offline Helper */}
        {!serverOnline ? (
          <View style={styles.offlineCard}>
            <Text style={styles.offlineTitle}>⚠️ AI Video Studio Engine Server Not Running</Text>
            <Text style={styles.offlineSub}>
              {serverError || 'Could not reach the local Remotion & Playwright backend.'}
            </Text>
            <Text style={styles.offlineCode}>Run in terminal: npm run video-studio:server</Text>
            <View style={styles.serverRow}>
              <TextInput
                style={styles.serverInput}
                value={serverUrlDraft}
                onChangeText={setServerUrlDraft}
                placeholder="http://localhost:4050"
                autoCapitalize="none"
              />
              <TouchableOpacity
                style={styles.retryServerBtn}
                onPress={() => {
                  setVideoStudioServerOrigin(serverUrlDraft);
                  setLoading(true);
                  refreshStudioData();
                }}
              >
                <Text style={styles.retryServerBtnText}>🔄 Connect</Text>
              </TouchableOpacity>
            </View>
          </View>
        ) : null}

        {/* Busy Banner & Toast */}
        {busyAction ? (
          <View style={styles.busyBanner}>
            <ActivityIndicator color={COLORS.primaryDark} size="small" />
            <Text style={styles.busyText}>{busyAction}</Text>
          </View>
        ) : null}

        {toast ? (
          <View style={styles.toastBox}>
            <Text style={styles.toastText}>✅ {toast}</Text>
          </View>
        ) : null}

        {/* A. Overview KPI Strip */}
        <View style={styles.kpiRow}>
          <View style={styles.kpiCard}>
            <Text style={styles.kpiValue}>{overview?.totalVideos ?? 0}</Text>
            <Text style={styles.kpiLabel}>Total Videos</Text>
          </View>
          <View style={styles.kpiCard}>
            <Text style={[styles.kpiValue, { color: '#D97706' }]}>
              {overview?.inProgress ?? 0}
            </Text>
            <Text style={styles.kpiLabel}>In Progress</Text>
          </View>
          <View style={styles.kpiCard}>
            <Text style={[styles.kpiValue, { color: '#15803D' }]}>
              {overview?.completed ?? 0}
            </Text>
            <Text style={styles.kpiLabel}>Completed</Text>
          </View>
          <View style={styles.kpiCard}>
            <Text style={[styles.kpiValue, { color: '#B91C1C' }]}>{overview?.failed ?? 0}</Text>
            <Text style={styles.kpiLabel}>Failed</Text>
          </View>
          <View style={styles.kpiCard}>
            <Text style={[styles.kpiValue, { color: COLORS.blue }]}>
              {overview?.totalModulesDocumented ?? modules.length}
            </Text>
            <Text style={styles.kpiLabel}>Modules Mapped</Text>
          </View>
        </View>

        {/* Studio Navigation Tabs */}
        <View style={styles.tabBar}>
          {(
            [
              { key: 'overview', label: '📊 Overview & Library' },
              { key: 'create', label: '✨ Create Video' },
              { key: 'editor', label: '🎬 Preview & Scene Editor' },
              { key: 'queue', label: '⚙️ Render Queue & Exports' },
            ] as Array<{ key: StudioTab; label: string }>
          ).map((t) => (
            <TouchableOpacity
              key={t.key}
              style={[styles.tabBtn, activeTab === t.key && styles.tabBtnActive]}
              onPress={() => setActiveTab(t.key)}
            >
              <Text style={[styles.tabBtnText, activeTab === t.key && styles.tabBtnTextActive]}>
                {t.label}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        {loading ? (
          <View style={styles.loadingWrap}>
            <ActivityIndicator size="large" color={COLORS.primary} />
            <Text style={styles.loadingText}>Loading AI Video Studio...</Text>
          </View>
        ) : null}

        {/* ===================== TAB 1: OVERVIEW & PROJECT LIBRARY ===================== */}
        {!loading && activeTab === 'overview' ? (
          <View style={styles.sectionWrap}>
            <View style={styles.sectionHeaderRow}>
              <Text style={styles.sectionTitle}>📚 Generated Walkthrough Projects</Text>
              <TouchableOpacity
                style={styles.smallPrimaryBtn}
                onPress={() => setActiveTab('create')}
              >
                <Text style={styles.smallPrimaryBtnText}>+ New Custom Video</Text>
              </TouchableOpacity>
            </View>

            {projects.length === 0 ? (
              <View style={styles.emptyCard}>
                <Text style={styles.emptyEmoji}>🎥</Text>
                <Text style={styles.emptyTitle}>No Walkthrough Videos Yet</Text>
                <Text style={styles.emptySub}>
                  Click “GENERATE COMPLETE SYSTEM WALKTHROUGH” above to automatically analyze all
                  22 EduPlay Offline modules, capture live UI screens, synthesize voiceover, and
                  render a Full HD MP4 tutorial.
                </Text>
              </View>
            ) : (
              projects.map((p) => {
                const badge = statusBadgeColors(p.status);
                const hasMp4 = p.exports?.some((e) => e.format === 'mp4');
                return (
                  <View key={p.id} style={styles.projectCard}>
                    <View style={styles.projectHeader}>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.projectTitle}>{p.title}</Text>
                        <Text style={styles.projectMeta}>
                          Type: {p.walkthroughType} • {p.sceneCount} scenes • ~
                          {Math.round(p.totalDurationSeconds)}s • {p.config.resolution} @{' '}
                          {p.config.fps}fps
                        </Text>
                      </View>
                      <View style={[styles.statusBadge, { backgroundColor: badge.bg }]}>
                        <Text style={[styles.statusBadgeText, { color: badge.text }]}>
                          {p.status.toUpperCase()}
                        </Text>
                      </View>
                    </View>

                    <View style={styles.projectActions}>
                      <TouchableOpacity
                        style={styles.actionBtnPrimary}
                        onPress={() => {
                          setSelectedProject(p);
                          setActiveSceneIndex(0);
                          syncSceneEditorFromProject(p, 0);
                          setActiveTab('editor');
                        }}
                      >
                        <Text style={styles.actionBtnPrimaryText}>🎬 Open Preview & Editor</Text>
                      </TouchableOpacity>
                      <TouchableOpacity
                        style={styles.actionBtnOutline}
                        onPress={() => handleStartRender(p.id)}
                      >
                        <Text style={styles.actionBtnOutlineText}>
                          {hasMp4 ? '🔄 Re-Render MP4' : '⚙️ Render MP4'}
                        </Text>
                      </TouchableOpacity>
                      {hasMp4 ? (
                        <TouchableOpacity
                          style={styles.actionBtnGold}
                          onPress={() => {
                            setSelectedProject(p);
                            setActiveTab('queue');
                          }}
                        >
                          <Text style={styles.actionBtnGoldText}>⬇️ Downloads</Text>
                        </TouchableOpacity>
                      ) : null}
                      <TouchableOpacity
                        style={styles.actionBtnDanger}
                        onPress={() => handleDeleteProject(p.id)}
                      >
                        <Text style={styles.actionBtnDangerText}>🗑️</Text>
                      </TouchableOpacity>
                    </View>
                  </View>
                );
              })
            )}

            {/* Discovered Feature Inventory Summary */}
            <Text style={[styles.sectionTitle, { marginTop: 22 }]}>
              🔎 Auto-Discovered System Modules ({modules.length})
            </Text>
            <View style={styles.moduleSummaryGrid}>
              {modules.map((m) => (
                <View key={m.moduleKey} style={styles.moduleSummaryCard}>
                  <Text style={styles.moduleSummaryTitle}>
                    {m.icon} {m.name}
                  </Text>
                  <Text style={styles.moduleSummaryMeta}>
                    {m.category} • Route: {m.webPath} • {m.features.length} feature(s)
                  </Text>
                  <Text style={styles.moduleSummaryDesc} numberOfLines={2}>
                    {m.description}
                  </Text>
                </View>
              ))}
            </View>
          </View>
        ) : null}

        {/* ===================== TAB 2: CREATE VIDEO WIZARD ===================== */}
        {!loading && activeTab === 'create' ? (
          <View style={styles.sectionWrap}>
            {/* Quick Templates */}
            {templates.length > 0 ? (
              <View style={styles.card}>
                <Text style={styles.cardTitle}>🎨 Quick Motion Graphics Templates</Text>
                <View style={styles.pillWrap}>
                  {templates.map((tpl) => (
                    <TouchableOpacity
                      key={tpl.template_key}
                      style={styles.templateCard}
                      onPress={() => applyTemplate(tpl)}
                    >
                      <Text style={styles.templateName}>{tpl.name}</Text>
                      <Text style={styles.templateDesc}>{tpl.description}</Text>
                    </TouchableOpacity>
                  ))}
                </View>
              </View>
            ) : null}

            {/* B. Walkthrough Type */}
            <View style={styles.card}>
              <Text style={styles.cardTitle}>1. Walkthrough Type</Text>
              <View style={styles.pillWrap}>
                {WALKTHROUGH_TYPES.map((wt) => (
                  <TouchableOpacity
                    key={wt.key}
                    style={[
                      styles.choicePill,
                      walkthroughType === wt.key && styles.choicePillActive,
                    ]}
                    onPress={() => setWalkthroughType(wt.key)}
                  >
                    <Text
                      style={[
                        styles.choicePillText,
                        walkthroughType === wt.key && styles.choicePillTextActive,
                      ]}
                    >
                      {wt.icon} {wt.label}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>

            {/* C. Module Selection & Reordering */}
            <View style={styles.card}>
              <View style={styles.sectionHeaderRow}>
                <Text style={styles.cardTitle}>
                  2. Select & Reorder Modules ({selectedModuleKeys.length}/{modules.length})
                </Text>
                <View style={{ flexDirection: 'row', gap: 6 }}>
                  <TouchableOpacity
                    style={styles.miniBtn}
                    onPress={() => setSelectedModuleKeys(modules.map((m) => m.moduleKey))}
                  >
                    <Text style={styles.miniBtnText}>Select All</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={styles.miniBtn}
                    onPress={() =>
                      setSelectedModuleKeys(
                        modules
                          .filter((m) => !m.moduleKey.startsWith('game_'))
                          .map((m) => m.moduleKey)
                      )
                    }
                  >
                    <Text style={styles.miniBtnText}>Core Only</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={styles.miniBtn}
                    onPress={() => setSelectedModuleKeys([])}
                  >
                    <Text style={styles.miniBtnText}>Clear</Text>
                  </TouchableOpacity>
                </View>
              </View>

              {orderedModules.map((mod, idx) => {
                const checked = selectedModuleKeys.includes(mod.moduleKey);
                const isExpanded = expandedModuleKey === mod.moduleKey;
                return (
                  <View key={mod.moduleKey} style={styles.moduleRowCard}>
                    <View style={styles.moduleRowTop}>
                      <TouchableOpacity
                        style={[styles.checkbox, checked && styles.checkboxChecked]}
                        onPress={() => toggleModuleKey(mod.moduleKey)}
                      >
                        <Text style={styles.checkboxMark}>{checked ? '✓' : ''}</Text>
                      </TouchableOpacity>
                      <TouchableOpacity
                        style={{ flex: 1 }}
                        onPress={() =>
                          setExpandedModuleKey(isExpanded ? null : mod.moduleKey)
                        }
                      >
                        <Text style={styles.moduleRowTitle}>
                          {mod.icon} {mod.name}{' '}
                          <Text style={styles.moduleRowCat}>({mod.category})</Text>
                        </Text>
                        <Text style={styles.moduleRowSub} numberOfLines={1}>
                          {mod.webPath} • {mod.features.length} verified feature(s) • Tap to
                          inspect
                        </Text>
                      </TouchableOpacity>
                      <View style={styles.reorderBtns}>
                        <TouchableOpacity
                          style={styles.orderBtn}
                          onPress={() => moveModuleOrder(mod.moduleKey, -1)}
                          disabled={idx === 0}
                        >
                          <Text style={styles.orderBtnText}>↑</Text>
                        </TouchableOpacity>
                        <TouchableOpacity
                          style={styles.orderBtn}
                          onPress={() => moveModuleOrder(mod.moduleKey, 1)}
                          disabled={idx === orderedModules.length - 1}
                        >
                          <Text style={styles.orderBtnText}>↓</Text>
                        </TouchableOpacity>
                      </View>
                    </View>
                    {isExpanded ? (
                      <View style={styles.featureInspectBox}>
                        <Text style={styles.featureInspectObj}>
                          Objective: {mod.objective}
                        </Text>
                        {mod.features.map((f) => (
                          <Text key={f.featureKey} style={styles.featureInspectItem}>
                            • {f.name}: {f.description}
                          </Text>
                        ))}
                      </View>
                    ) : null}
                  </View>
                );
              })}
            </View>

            {/* D. Video Configuration */}
            <View style={styles.card}>
              <Text style={styles.cardTitle}>3. Video & AI Voice Configuration</Text>

              <Text style={styles.fieldLabel}>Video Title</Text>
              <TextInput
                style={styles.input}
                value={formTitle}
                onChangeText={setFormTitle}
                placeholder="Walkthrough Title"
              />

              <Text style={styles.fieldLabel}>Description</Text>
              <TextInput
                style={[styles.input, { minHeight: 68 }]}
                value={formDesc}
                onChangeText={setFormDesc}
                multiline
              />

              <Text style={styles.fieldLabel}>Target Audience</Text>
              <TextInput
                style={styles.input}
                value={targetAudience}
                onChangeText={setTargetAudience}
              />

              <View style={isWide ? styles.twoCol : undefined}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.fieldLabel}>Language</Text>
                  <View style={styles.pillWrap}>
                    {LANGUAGES.map((l) => (
                      <TouchableOpacity
                        key={l.key}
                        style={[styles.choicePill, language === l.key && styles.choicePillActive]}
                        onPress={() => setLanguage(l.key)}
                      >
                        <Text
                          style={[
                            styles.choicePillText,
                            language === l.key && styles.choicePillTextActive,
                          ]}
                        >
                          {l.label}
                        </Text>
                      </TouchableOpacity>
                    ))}
                  </View>

                  <Text style={styles.fieldLabel}>TTS Voice Provider</Text>
                  <View style={styles.pillWrap}>
                    {TTS_PROVIDERS.map((tp) => (
                      <TouchableOpacity
                        key={tp.key}
                        style={[
                          styles.choicePill,
                          ttsProvider === tp.key && styles.choicePillActive,
                        ]}
                        onPress={() => setTtsProvider(tp.key)}
                      >
                        <Text
                          style={[
                            styles.choicePillText,
                            ttsProvider === tp.key && styles.choicePillTextActive,
                          ]}
                        >
                          {tp.label}
                        </Text>
                      </TouchableOpacity>
                    ))}
                  </View>

                  <Text style={styles.fieldLabel}>Narration Voice & Speed</Text>
                  <View style={styles.pillWrap}>
                    {(['female', 'male'] as VoiceGender[]).map((g) => (
                      <TouchableOpacity
                        key={g}
                        style={[styles.choicePill, voiceGender === g && styles.choicePillActive]}
                        onPress={() => setVoiceGender(g)}
                      >
                        <Text
                          style={[
                            styles.choicePillText,
                            voiceGender === g && styles.choicePillTextActive,
                          ]}
                        >
                          {g === 'female' ? '👩 Female Trainer' : '👨 Male Trainer'}
                        </Text>
                      </TouchableOpacity>
                    ))}
                    {[0.85, 1.0, 1.15, 1.25].map((sp) => (
                      <TouchableOpacity
                        key={sp}
                        style={[styles.choicePill, voiceSpeed === sp && styles.choicePillActive]}
                        onPress={() => setVoiceSpeed(sp)}
                      >
                        <Text
                          style={[
                            styles.choicePillText,
                            voiceSpeed === sp && styles.choicePillTextActive,
                          ]}
                        >
                          {sp}x
                        </Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                </View>

                <View style={{ flex: 1 }}>
                  <Text style={styles.fieldLabel}>Video Resolution & Frame Rate</Text>
                  <View style={styles.pillWrap}>
                    {(Object.keys(RESOLUTION_MAP) as ResolutionPreset[]).map((rKey) => (
                      <TouchableOpacity
                        key={rKey}
                        style={[
                          styles.choicePill,
                          resolution === rKey && styles.choicePillActive,
                        ]}
                        onPress={() => setResolution(rKey)}
                      >
                        <Text
                          style={[
                            styles.choicePillText,
                            resolution === rKey && styles.choicePillTextActive,
                          ]}
                        >
                          {RESOLUTION_MAP[rKey].label}
                        </Text>
                      </TouchableOpacity>
                    ))}
                    {([30, 60] as Array<30 | 60>).map((f) => (
                      <TouchableOpacity
                        key={f}
                        style={[styles.choicePill, fps === f && styles.choicePillActive]}
                        onPress={() => setFps(f)}
                      >
                        <Text
                          style={[
                            styles.choicePillText,
                            fps === f && styles.choicePillTextActive,
                          ]}
                        >
                          {f} FPS
                        </Text>
                      </TouchableOpacity>
                    ))}
                  </View>

                  <Text style={styles.fieldLabel}>Animation Theme & Subtitles</Text>
                  <View style={styles.pillWrap}>
                    {ANIMATION_STYLES.map((st) => (
                      <TouchableOpacity
                        key={st.key}
                        style={[
                          styles.choicePill,
                          animationStyle === st.key && styles.choicePillActive,
                        ]}
                        onPress={() => setAnimationStyle(st.key)}
                      >
                        <Text
                          style={[
                            styles.choicePillText,
                            animationStyle === st.key && styles.choicePillTextActive,
                          ]}
                        >
                          {st.label}
                        </Text>
                      </TouchableOpacity>
                    ))}
                  </View>

                  <View style={styles.pillWrap}>
                    {SUBTITLE_STYLES.map((sb) => (
                      <TouchableOpacity
                        key={sb.key}
                        style={[
                          styles.choicePill,
                          subtitleStyle === sb.key && styles.choicePillActive,
                        ]}
                        onPress={() => setSubtitleStyle(sb.key)}
                      >
                        <Text
                          style={[
                            styles.choicePillText,
                            subtitleStyle === sb.key && styles.choicePillTextActive,
                          ]}
                        >
                          CC: {sb.label}
                        </Text>
                      </TouchableOpacity>
                    ))}
                  </View>

                  <Text style={styles.fieldLabel}>Duration Preference</Text>
                  <View style={styles.pillWrap}>
                    {DURATION_PREFS.map((dp) => (
                      <TouchableOpacity
                        key={dp.key}
                        style={[
                          styles.choicePill,
                          durationPreference === dp.key && styles.choicePillActive,
                        ]}
                        onPress={() => setDurationPreference(dp.key)}
                      >
                        <Text
                          style={[
                            styles.choicePillText,
                            durationPreference === dp.key && styles.choicePillTextActive,
                          ]}
                        >
                          {dp.label}
                        </Text>
                      </TouchableOpacity>
                    ))}
                  </View>

                  <View style={styles.switchRow}>
                    <Text style={styles.fieldLabel}>🎵 Subtle Ambient Background Music</Text>
                    <Switch
                      value={backgroundMusic}
                      onValueChange={setBackgroundMusic}
                      trackColor={{ false: '#CBD5E1', true: COLORS.primary }}
                    />
                  </View>
                </View>
              </View>

              <TouchableOpacity
                style={styles.createSubmitBtn}
                onPress={handleCreateCustomProject}
                disabled={Boolean(busyAction)}
              >
                <Text style={styles.createSubmitBtnText}>
                  ✨ Create Project & Generate AI Walkthrough Script →
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        ) : null}

        {/* ===================== TAB 3: PREVIEW & SCENE EDITOR ===================== */}
        {!loading && activeTab === 'editor' ? (
          <View style={styles.sectionWrap}>
            {!selectedProject ? (
              <View style={styles.emptyCard}>
                <Text style={styles.emptyTitle}>Select or Create a Video Project First</Text>
                <TouchableOpacity
                  style={styles.smallPrimaryBtn}
                  onPress={() => setActiveTab('create')}
                >
                  <Text style={styles.smallPrimaryBtnText}>✨ Create Video Project</Text>
                </TouchableOpacity>
              </View>
            ) : (
              <>
                {/* Pipeline Action Bar */}
                <View style={styles.pipelineBar}>
                  <TouchableOpacity
                    style={styles.pipeBtn}
                    onPress={handleCaptureScreens}
                    disabled={Boolean(busyAction)}
                  >
                    <Text style={styles.pipeBtnText}>📸 1. Capture Real Screens</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={styles.pipeBtn}
                    onPress={handleGenerateAllVoiceovers}
                    disabled={Boolean(busyAction)}
                  >
                    <Text style={styles.pipeBtnText}>🎙️ 2. Generate Voiceovers</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={styles.pipeBtn}
                    onPress={handleRegenerateScript}
                    disabled={Boolean(busyAction)}
                  >
                    <Text style={styles.pipeBtnText}>📝 Regenerate Script</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={styles.pipeBtnPrimary}
                    onPress={() => handleStartRender(selectedProject.id)}
                    disabled={Boolean(busyAction)}
                  >
                    <Text style={styles.pipeBtnPrimaryText}>🚀 3. Render Final MP4</Text>
                  </TouchableOpacity>
                </View>

                {/* Live Remotion Player */}
                <RemotionPreviewPlayer
                  project={selectedProject}
                  ambientMusicUrl={overview?.ambientMusicUrl}
                  activeSceneIndex={activeSceneIndex}
                  onSelectScene={(idx) => {
                    setActiveSceneIndex(idx);
                    syncSceneEditorFromProject(selectedProject, idx);
                  }}
                />

                {/* Split Scene List + Inline Scene Editor */}
                <View style={isWide ? styles.twoCol : undefined}>
                  {/* Scene Order List */}
                  <View style={[styles.card, { flex: 1 }]}>
                    <Text style={styles.cardTitle}>
                      🎞️ Storyboard Scenes ({selectedProject.scenes?.length || 0})
                    </Text>
                    {(selectedProject.scenes || []).map((sc, idx) => {
                      const active = idx === activeSceneIndex;
                      return (
                        <TouchableOpacity
                          key={sc.id || idx}
                          style={[styles.sceneListItem, active && styles.sceneListItemActive]}
                          onPress={() => {
                            setActiveSceneIndex(idx);
                            syncSceneEditorFromProject(selectedProject, idx);
                          }}
                        >
                          <View style={{ flex: 1 }}>
                            <Text style={styles.sceneListTitle}>
                              {sc.sceneNumber}. {sc.title}
                            </Text>
                            <Text style={styles.sceneListMeta}>
                              {sc.sceneType} • {sc.durationSeconds}s •{' '}
                              {sc.screenshotUrl ? '📸 UI Captured' : '🎨 Motion Scene'} •{' '}
                              {sc.audioUrl ? '🎙️ Voiced' : '⏳ Pending Voice'}
                            </Text>
                          </View>
                          <View style={styles.reorderBtns}>
                            <TouchableOpacity
                              style={styles.orderBtn}
                              onPress={() => handleMoveScene(idx, -1)}
                              disabled={idx === 0}
                            >
                              <Text style={styles.orderBtnText}>↑</Text>
                            </TouchableOpacity>
                            <TouchableOpacity
                              style={styles.orderBtn}
                              onPress={() => handleMoveScene(idx, 1)}
                              disabled={idx === (selectedProject.scenes?.length || 1) - 1}
                            >
                              <Text style={styles.orderBtnText}>↓</Text>
                            </TouchableOpacity>
                          </View>
                        </TouchableOpacity>
                      );
                    })}
                  </View>

                  {/* Active Scene Inspector */}
                  {activeScene ? (
                    <View style={[styles.card, { flex: 1.3 }]}>
                      <Text style={styles.cardTitle}>
                        ✏️ Edit Scene {activeScene.sceneNumber}: {activeScene.title}
                      </Text>

                      <Text style={styles.fieldLabel}>Scene Title</Text>
                      <TextInput
                        style={styles.input}
                        value={editSceneTitle}
                        onChangeText={setEditSceneTitle}
                      />

                      <Text style={styles.fieldLabel}>
                        AI Voice Narration & Synchronized Subtitles
                      </Text>
                      <TextInput
                        style={[styles.input, { minHeight: 110, textAlignVertical: 'top' }]}
                        value={editSceneNarration}
                        onChangeText={setEditSceneNarration}
                        multiline
                      />

                      <Text style={styles.fieldLabel}>On-Screen Bullet Callouts (one per line)</Text>
                      <TextInput
                        style={[styles.input, { minHeight: 74, textAlignVertical: 'top' }]}
                        value={editSceneBullets}
                        onChangeText={setEditSceneBullets}
                        multiline
                      />

                      <View style={styles.twoColCompact}>
                        <View style={{ flex: 1 }}>
                          <Text style={styles.fieldLabel}>Duration (seconds)</Text>
                          <TextInput
                            style={styles.input}
                            value={editSceneDuration}
                            onChangeText={setEditSceneDuration}
                            keyboardType="numeric"
                          />
                        </View>
                        <View style={{ flex: 1 }}>
                          <Text style={styles.fieldLabel}>Transition</Text>
                          <View style={styles.pillWrap}>
                            {TRANSITIONS.map((tr) => (
                              <TouchableOpacity
                                key={tr}
                                style={[
                                  styles.miniChoicePill,
                                  editSceneTransition === tr && styles.choicePillActive,
                                ]}
                                onPress={() => setEditSceneTransition(tr)}
                              >
                                <Text
                                  style={[
                                    styles.choicePillText,
                                    editSceneTransition === tr && styles.choicePillTextActive,
                                  ]}
                                >
                                  {tr}
                                </Text>
                              </TouchableOpacity>
                            ))}
                          </View>
                        </View>
                      </View>

                      <Text style={styles.fieldLabel}>Motion Animation Preset</Text>
                      <View style={styles.pillWrap}>
                        {SCENE_ANIMATIONS.map((an) => (
                          <TouchableOpacity
                            key={an}
                            style={[
                              styles.miniChoicePill,
                              editSceneAnimation === an && styles.choicePillActive,
                            ]}
                            onPress={() => setEditSceneAnimation(an)}
                          >
                            <Text
                              style={[
                                styles.choicePillText,
                                editSceneAnimation === an && styles.choicePillTextActive,
                              ]}
                            >
                              {an}
                            </Text>
                          </TouchableOpacity>
                        ))}
                      </View>

                      <View style={styles.editorBtnRow}>
                        <TouchableOpacity
                          style={styles.actionBtnPrimary}
                          onPress={handleSaveSceneEdit}
                          disabled={Boolean(busyAction)}
                        >
                          <Text style={styles.actionBtnPrimaryText}>💾 Save Scene Edits</Text>
                        </TouchableOpacity>
                        <TouchableOpacity
                          style={styles.actionBtnGold}
                          onPress={handleRegenerateSingleVoice}
                          disabled={Boolean(busyAction)}
                        >
                          <Text style={styles.actionBtnGoldText}>
                            🎙️ Regenerate Scene Voice
                          </Text>
                        </TouchableOpacity>
                      </View>
                    </View>
                  ) : null}
                </View>
              </>
            )}
          </View>
        ) : null}

        {/* ===================== TAB 4: RENDER QUEUE, EXPORTS & LOGS ===================== */}
        {!loading && activeTab === 'queue' ? (
          <View style={styles.sectionWrap}>
            {/* Active Render Progress */}
            <View style={styles.card}>
              <View style={styles.sectionHeaderRow}>
                <Text style={styles.cardTitle}>⚙️ Background Render Job Status</Text>
                {selectedProject ? (
                  <TouchableOpacity
                    style={styles.smallPrimaryBtn}
                    onPress={() => handleStartRender(selectedProject.id)}
                  >
                    <Text style={styles.smallPrimaryBtnText}>🚀 Start New Render</Text>
                  </TouchableOpacity>
                ) : null}
              </View>

              {activeJob ? (
                <View style={styles.jobBox}>
                  <View style={styles.jobTop}>
                    <Text style={styles.jobTitle}>
                      Job #{activeJob.id} — {activeJob.status.toUpperCase()} ({activeJob.progress}%)
                    </Text>
                    {activeJob.estimatedRemainingSeconds ? (
                      <Text style={styles.jobEta}>
                        ETA: ~{activeJob.estimatedRemainingSeconds}s
                      </Text>
                    ) : null}
                  </View>
                  <Text style={styles.jobStep}>{activeJob.currentStep}</Text>
                  <View style={styles.progressTrack}>
                    <View
                      style={[
                        styles.progressFill,
                        {
                          width: `${Math.max(4, Math.min(100, activeJob.progress))}%`,
                          backgroundColor:
                            activeJob.status === 'failed'
                              ? '#DC2626'
                              : activeJob.status === 'completed'
                              ? '#16A34A'
                              : COLORS.primary,
                        },
                      ]}
                    />
                  </View>
                  {activeJob.errorMessage ? (
                    <Text style={styles.errorText}>Error: {activeJob.errorMessage}</Text>
                  ) : null}
                  <View style={styles.editorBtnRow}>
                    {['queued', 'capturing', 'voicing', 'bundling', 'rendering'].includes(
                      activeJob.status
                    ) ? (
                      <TouchableOpacity
                        style={styles.actionBtnDanger}
                        onPress={() => handleCancelJob(activeJob.id)}
                      >
                        <Text style={styles.actionBtnDangerText}>⛔ Cancel Render</Text>
                      </TouchableOpacity>
                    ) : null}
                    {['failed', 'cancelled'].includes(activeJob.status) ? (
                      <TouchableOpacity
                        style={styles.actionBtnPrimary}
                        onPress={() => handleRetryJob(activeJob.id)}
                      >
                        <Text style={styles.actionBtnPrimaryText}>🔄 Retry Render</Text>
                      </TouchableOpacity>
                    ) : null}
                  </View>
                </View>
              ) : (
                <Text style={styles.emptySub}>
                  No active render job selected. Open a project or click Generate Complete System
                  Walkthrough.
                </Text>
              )}
            </View>

            {/* Downloadable Exports & Inline Video Player */}
            {selectedProject ? (
              <View style={styles.card}>
                <Text style={styles.cardTitle}>
                  📦 Video Exports — {selectedProject.title}
                </Text>
                {mp4Export && Platform.OS === 'web' ? (
                  <View style={styles.mp4Wrap}>
                    {/* Render native HTML5 video element on Web for instant rendered MP4 playback */}
                    {React.createElement('video', {
                      src: resolveStudioMediaUrl(mp4Export.publicUrl),
                      poster: thumbExport
                        ? resolveStudioMediaUrl(thumbExport.publicUrl)
                        : undefined,
                      controls: true,
                      style: {
                        width: '100%',
                        maxHeight: 420,
                        borderRadius: 12,
                        backgroundColor: '#000',
                      },
                    })}
                  </View>
                ) : null}

                <View style={styles.exportRow}>
                  {mp4Export ? (
                    <TouchableOpacity
                      style={styles.exportBtnPrimary}
                      onPress={() => openDownloadUrl(mp4Export.publicUrl, true)}
                    >
                      <Text style={styles.exportBtnPrimaryText}>
                        ⬇️ Download MP4 ({mp4Export.resolution} • {formatBytes(mp4Export.fileSizeBytes)})
                      </Text>
                    </TouchableOpacity>
                  ) : null}
                  {srtExport ? (
                    <TouchableOpacity
                      style={styles.exportBtn}
                      onPress={() => openDownloadUrl(srtExport.publicUrl, true)}
                    >
                      <Text style={styles.exportBtnText}>
                        💬 Download Subtitles (.SRT)
                      </Text>
                    </TouchableOpacity>
                  ) : null}
                  {thumbExport ? (
                    <TouchableOpacity
                      style={styles.exportBtn}
                      onPress={() => openDownloadUrl(thumbExport.publicUrl, true)}
                    >
                      <Text style={styles.exportBtnText}>🖼️ Download Thumbnail (.PNG)</Text>
                    </TouchableOpacity>
                  ) : null}
                  {audioExport ? (
                    <TouchableOpacity
                      style={styles.exportBtn}
                      onPress={() => openDownloadUrl(audioExport.publicUrl, true)}
                    >
                      <Text style={styles.exportBtnText}>🎙️ Download Narration Audio</Text>
                    </TouchableOpacity>
                  ) : null}
                </View>

                {!mp4Export && !srtExport ? (
                  <Text style={styles.emptySub}>
                    Exports will appear here automatically once rendering finishes.
                  </Text>
                ) : null}
              </View>
            ) : null}

            {/* Generation & Audit Logs */}
            <View style={styles.card}>
              <Text style={styles.cardTitle}>📜 Generation & Audit Logs</Text>
              {logs.length === 0 ? (
                <Text style={styles.emptySub}>No logs recorded yet.</Text>
              ) : (
                logs.slice(0, 30).map((log) => (
                  <View key={log.id} style={styles.logRow}>
                    <Text
                      style={[
                        styles.logStage,
                        log.level === 'error' && { color: '#DC2626' },
                        log.level === 'warn' && { color: '#D97706' },
                      ]}
                    >
                      [{log.stage.toUpperCase()}]
                    </Text>
                    <Text style={styles.logMsg}>{log.message}</Text>
                    <Text style={styles.logTime}>
                      {new Date(log.createdAt).toLocaleTimeString()}
                    </Text>
                  </View>
                ))
              )}
            </View>
          </View>
        ) : null}
      </ScrollView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    padding: 16,
    paddingBottom: 42,
    maxWidth: 1180,
    width: '100%',
    alignSelf: 'center',
  },
  gateWrap: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  gateEmoji: { fontSize: 56, marginBottom: 12 },
  gateTitle: { fontSize: 24, fontWeight: '900', color: COLORS.primaryDark },
  gateSub: {
    fontSize: 14,
    color: COLORS.textSecondary,
    textAlign: 'center',
    maxWidth: 420,
    marginTop: 8,
  },
  heroCard: {
    backgroundColor: COLORS.primaryDark,
    borderRadius: 20,
    padding: 20,
    marginBottom: 16,
    borderWidth: 1.5,
    borderColor: '#2E7D32',
  },
  heroTop: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 16,
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  studioPill: {
    alignSelf: 'flex-start',
    backgroundColor: 'rgba(255,213,79,0.16)',
    borderColor: 'rgba(255,213,79,0.45)',
    borderWidth: 1,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    marginBottom: 8,
  },
  studioPillText: {
    color: COLORS.accentGold,
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.6,
  },
  heroTitle: {
    fontSize: 28,
    fontWeight: '900',
    color: '#FFFFFF',
  },
  heroSub: {
    fontSize: 13.5,
    color: '#C8E6C9',
    lineHeight: 20,
    marginTop: 6,
    maxWidth: 640,
  },
  heroActions: {
    gap: 10,
    minWidth: 250,
  },
  primaryGoldBtn: {
    backgroundColor: COLORS.accentGold,
    paddingHorizontal: 16,
    paddingVertical: 13,
    borderRadius: 14,
    alignItems: 'center',
  },
  primaryGoldBtnText: {
    color: '#143D22',
    fontWeight: '900',
    fontSize: 13,
    textAlign: 'center',
  },
  secondaryGhostBtn: {
    backgroundColor: 'rgba(255,255,255,0.12)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.28)',
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 12,
    alignItems: 'center',
  },
  secondaryGhostBtnText: {
    color: '#FFFFFF',
    fontWeight: '700',
    fontSize: 13,
  },
  providerStrip: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 14,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: 'rgba(255,255,255,0.15)',
  },
  providerChip: {
    backgroundColor: 'rgba(0,0,0,0.25)',
    color: '#E8F5E9',
    fontSize: 12,
    fontWeight: '700',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
  },
  offlineCard: {
    backgroundColor: '#FFF7ED',
    borderWidth: 1.5,
    borderColor: '#FB923C',
    borderRadius: 16,
    padding: 16,
    marginBottom: 14,
  },
  offlineTitle: { fontSize: 15, fontWeight: '800', color: '#9A3412' },
  offlineSub: { fontSize: 13, color: '#7C2D12', marginTop: 4 },
  offlineCode: {
    marginTop: 8,
    backgroundColor: '#1E293B',
    color: '#FDE047',
    fontFamily: Platform.OS === 'web' ? 'monospace' : undefined,
    padding: 10,
    borderRadius: 10,
    fontSize: 13,
  },
  serverRow: { flexDirection: 'row', gap: 8, marginTop: 10 },
  serverInput: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
    fontSize: 13,
  },
  retryServerBtn: {
    backgroundColor: COLORS.primaryDark,
    borderRadius: 10,
    paddingHorizontal: 14,
    justifyContent: 'center',
  },
  retryServerBtnText: { color: '#FFFFFF', fontWeight: '800', fontSize: 13 },
  busyBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: '#FEF9C3',
    borderWidth: 1,
    borderColor: '#FACC15',
    borderRadius: 12,
    padding: 12,
    marginBottom: 12,
  },
  busyText: { color: '#713F12', fontWeight: '700', fontSize: 13, flex: 1 },
  toastBox: {
    backgroundColor: '#DCFCE7',
    borderWidth: 1,
    borderColor: '#4ADE80',
    borderRadius: 12,
    padding: 12,
    marginBottom: 12,
  },
  toastText: { color: '#14532D', fontWeight: '800', fontSize: 13 },
  kpiRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    marginBottom: 16,
  },
  kpiCard: {
    flex: 1,
    minWidth: 115,
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: 14,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  kpiValue: { fontSize: 24, fontWeight: '900', color: COLORS.primaryDark },
  kpiLabel: { fontSize: 12, color: COLORS.textSecondary, fontWeight: '700', marginTop: 2 },
  tabBar: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 16,
  },
  tabBtn: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  tabBtnActive: {
    backgroundColor: COLORS.primaryDark,
    borderColor: COLORS.primaryDark,
  },
  tabBtnText: { fontSize: 13, fontWeight: '800', color: COLORS.textPrimary },
  tabBtnTextActive: { color: '#FFFFFF' },
  loadingWrap: { padding: 40, alignItems: 'center', gap: 10 },
  loadingText: { color: COLORS.textSecondary, fontWeight: '700' },
  sectionWrap: { gap: 12 },
  sectionHeaderRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
    marginBottom: 8,
  },
  sectionTitle: { fontSize: 18, fontWeight: '900', color: COLORS.primaryDark },
  smallPrimaryBtn: {
    backgroundColor: COLORS.primary,
    paddingHorizontal: 13,
    paddingVertical: 8,
    borderRadius: 10,
  },
  smallPrimaryBtnText: { color: '#FFFFFF', fontWeight: '800', fontSize: 12.5 },
  emptyCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 28,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: COLORS.border,
    gap: 8,
  },
  emptyEmoji: { fontSize: 44 },
  emptyTitle: { fontSize: 17, fontWeight: '800', color: COLORS.textPrimary },
  emptySub: { fontSize: 13, color: COLORS.textSecondary, textAlign: 'center', lineHeight: 20 },
  projectCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: COLORS.border,
    gap: 12,
  },
  projectHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: 10 },
  projectTitle: { fontSize: 16, fontWeight: '900', color: COLORS.textPrimary },
  projectMeta: { fontSize: 12.5, color: COLORS.textSecondary, marginTop: 3 },
  statusBadge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999 },
  statusBadgeText: { fontSize: 11, fontWeight: '900' },
  projectActions: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  actionBtnPrimary: {
    backgroundColor: COLORS.primaryDark,
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 10,
  },
  actionBtnPrimaryText: { color: '#FFFFFF', fontWeight: '800', fontSize: 12.5 },
  actionBtnOutline: {
    backgroundColor: '#F0FDF4',
    borderWidth: 1,
    borderColor: COLORS.primary,
    paddingHorizontal: 13,
    paddingVertical: 9,
    borderRadius: 10,
  },
  actionBtnOutlineText: { color: COLORS.primaryDark, fontWeight: '800', fontSize: 12.5 },
  actionBtnGold: {
    backgroundColor: COLORS.accentGold,
    paddingHorizontal: 13,
    paddingVertical: 9,
    borderRadius: 10,
  },
  actionBtnGoldText: { color: '#143D22', fontWeight: '900', fontSize: 12.5 },
  actionBtnDanger: {
    backgroundColor: '#FEE2E2',
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: 10,
  },
  actionBtnDangerText: { color: '#991B1B', fontWeight: '800', fontSize: 12.5 },
  moduleSummaryGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  moduleSummaryCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
    width: 265,
    flexGrow: 1,
  },
  moduleSummaryTitle: { fontSize: 14, fontWeight: '800', color: COLORS.primaryDark },
  moduleSummaryMeta: { fontSize: 11.5, color: COLORS.blue, fontWeight: '700', marginTop: 3 },
  moduleSummaryDesc: { fontSize: 12, color: COLORS.textSecondary, marginTop: 4, lineHeight: 17 },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: COLORS.border,
    marginBottom: 12,
  },
  cardTitle: { fontSize: 16, fontWeight: '900', color: COLORS.primaryDark, marginBottom: 10 },
  pillWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 8 },
  templateCard: {
    backgroundColor: '#F0FDF4',
    borderWidth: 1,
    borderColor: '#BBF7D0',
    borderRadius: 12,
    padding: 12,
    flex: 1,
    minWidth: 220,
  },
  templateName: { fontSize: 13.5, fontWeight: '800', color: COLORS.primaryDark },
  templateDesc: { fontSize: 12, color: COLORS.textSecondary, marginTop: 4 },
  choicePill: {
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  miniChoicePill: {
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  choicePillActive: {
    backgroundColor: COLORS.primaryDark,
    borderColor: COLORS.primaryDark,
  },
  choicePillText: { fontSize: 12.5, fontWeight: '700', color: COLORS.textPrimary },
  choicePillTextActive: { color: '#FFFFFF' },
  miniBtn: {
    backgroundColor: '#E8F5E9',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
  },
  miniBtnText: { fontSize: 12, fontWeight: '800', color: COLORS.primaryDark },
  moduleRowCard: {
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 12,
    padding: 10,
    marginBottom: 8,
    backgroundColor: '#FAFCFA',
  },
  moduleRowTop: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  checkbox: {
    width: 24,
    height: 24,
    borderRadius: 6,
    borderWidth: 2,
    borderColor: COLORS.primary,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FFFFFF',
  },
  checkboxChecked: { backgroundColor: COLORS.primary },
  checkboxMark: { color: '#FFFFFF', fontWeight: '900', fontSize: 14 },
  moduleRowTitle: { fontSize: 13.5, fontWeight: '800', color: COLORS.textPrimary },
  moduleRowCat: { fontSize: 12, fontWeight: '600', color: COLORS.textSecondary },
  moduleRowSub: { fontSize: 11.5, color: COLORS.textSecondary, marginTop: 2 },
  reorderBtns: { flexDirection: 'row', gap: 4 },
  orderBtn: {
    width: 28,
    height: 28,
    borderRadius: 8,
    backgroundColor: '#E2E8F0',
    alignItems: 'center',
    justifyContent: 'center',
  },
  orderBtnText: { fontWeight: '900', color: COLORS.textPrimary },
  featureInspectBox: {
    marginTop: 8,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: '#E2E8F0',
    gap: 4,
  },
  featureInspectObj: { fontSize: 12, fontWeight: '700', color: COLORS.primaryDark },
  featureInspectItem: { fontSize: 12, color: COLORS.textSecondary, lineHeight: 17 },
  fieldLabel: {
    fontSize: 12.5,
    fontWeight: '800',
    color: COLORS.textPrimary,
    marginTop: 8,
    marginBottom: 5,
  },
  input: {
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 9,
    fontSize: 13.5,
    color: COLORS.textPrimary,
  },
  twoCol: { flexDirection: 'row', gap: 16, alignItems: 'flex-start' },
  twoColCompact: { flexDirection: 'row', gap: 12, alignItems: 'flex-start', marginTop: 4 },
  switchRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 12,
  },
  createSubmitBtn: {
    marginTop: 16,
    backgroundColor: COLORS.primaryDark,
    borderRadius: 14,
    paddingVertical: 14,
    alignItems: 'center',
  },
  createSubmitBtnText: { color: COLORS.accentGold, fontSize: 15, fontWeight: '900' },
  pipelineBar: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 14,
  },
  pipeBtn: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1.5,
    borderColor: COLORS.primary,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  pipeBtnText: { color: COLORS.primaryDark, fontWeight: '800', fontSize: 13 },
  pipeBtnPrimary: {
    backgroundColor: COLORS.accentGold,
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  pipeBtnPrimaryText: { color: '#143D22', fontWeight: '900', fontSize: 13 },
  sceneListItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 10,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    marginBottom: 7,
    backgroundColor: '#FAFCFA',
  },
  sceneListItemActive: {
    backgroundColor: '#E8F5E9',
    borderColor: COLORS.primary,
  },
  sceneListTitle: { fontSize: 13.5, fontWeight: '800', color: COLORS.textPrimary },
  sceneListMeta: { fontSize: 11.5, color: COLORS.textSecondary, marginTop: 2 },
  editorBtnRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginTop: 14 },
  jobBox: { gap: 8 },
  jobTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  jobTitle: { fontSize: 15, fontWeight: '900', color: COLORS.textPrimary },
  jobEta: { fontSize: 12.5, fontWeight: '800', color: COLORS.blue },
  jobStep: { fontSize: 13, color: COLORS.textSecondary },
  progressTrack: {
    height: 12,
    borderRadius: 999,
    backgroundColor: '#E2E8F0',
    overflow: 'hidden',
  },
  progressFill: { height: '100%', borderRadius: 999 },
  errorText: { color: '#DC2626', fontWeight: '700', fontSize: 13 },
  mp4Wrap: { marginBottom: 14 },
  exportRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  exportBtnPrimary: {
    backgroundColor: COLORS.primaryDark,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 12,
  },
  exportBtnPrimaryText: { color: COLORS.accentGold, fontWeight: '900', fontSize: 13.5 },
  exportBtn: {
    backgroundColor: '#F0FDF4',
    borderWidth: 1,
    borderColor: COLORS.primary,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderRadius: 12,
  },
  exportBtnText: { color: COLORS.primaryDark, fontWeight: '800', fontSize: 13 },
  logRow: {
    flexDirection: 'row',
    gap: 8,
    paddingVertical: 6,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
    alignItems: 'flex-start',
  },
  logStage: { fontSize: 11.5, fontWeight: '900', color: COLORS.primaryDark, minWidth: 82 },
  logMsg: { flex: 1, fontSize: 12.5, color: COLORS.textPrimary },
  logTime: { fontSize: 11, color: COLORS.textMuted },
});

export default VideoStudioScreen;

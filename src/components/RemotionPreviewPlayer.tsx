import React from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, Image } from 'react-native';
import { RESOLUTION_MAP, VideoProjectRecord } from '../types/videoStudio';
import { resolveStudioMediaUrl } from '../services/videoStudioApi';
import { COLORS } from '../theme/colors';

interface Props {
  project: VideoProjectRecord;
  ambientMusicUrl?: string | null;
  activeSceneIndex?: number;
  onSelectScene?: (index: number) => void;
}

/**
 * Native (Android/iOS) storyboard preview fallback.
 * On Web, Metro automatically resolves RemotionPreviewPlayer.web.tsx with the live @remotion/player.
 */
export const RemotionPreviewPlayer: React.FC<Props> = ({
  project,
  activeSceneIndex = 0,
  onSelectScene,
}) => {
  const scenes = project.scenes || [];
  const activeScene = scenes[activeSceneIndex] || scenes[0];
  const dims = RESOLUTION_MAP[project.config.resolution] || RESOLUTION_MAP['1080p'];
  const shotUrl = resolveStudioMediaUrl(activeScene?.screenshotUrl);

  return (
    <View style={styles.container}>
      <Text style={styles.heading}>🎬 Storyboard Preview (Mobile View)</Text>
      <Text style={styles.meta}>
        {dims.label} • {project.config.fps} FPS • {scenes.length} Scenes
      </Text>

      {activeScene ? (
        <View style={styles.previewCard}>
          <Text style={styles.sceneBadge}>
            SCENE {activeScene.sceneNumber} / {scenes.length} • {Math.round(activeScene.durationSeconds)}s
          </Text>
          <Text style={styles.sceneTitle}>{activeScene.onScreenTitle || activeScene.title}</Text>
          {shotUrl ? (
            <Image source={{ uri: shotUrl }} style={styles.shotImg} resizeMode="contain" />
          ) : null}
          <Text style={styles.narrationText}>“{activeScene.narration}”</Text>
        </View>
      ) : null}

      <Text style={styles.note}>
        Tip: Open EduPlay Web AI Video Studio on desktop to scrub the interactive Remotion timeline and render MP4 videos.
      </Text>

      <ScrollView horizontal showsHorizontalScrollIndicator={false}>
        <View style={styles.chipRow}>
          {scenes.map((sc, idx) => (
            <TouchableOpacity
              key={sc.id || idx}
              style={[styles.chip, idx === activeSceneIndex && styles.chipActive]}
              onPress={() => onSelectScene?.(idx)}
            >
              <Text style={[styles.chipText, idx === activeSceneIndex && styles.chipTextActive]}>
                S{sc.sceneNumber}: {sc.title}
              </Text>
            </TouchableOpacity>
          ))}
        </View>
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    backgroundColor: '#0A1F12',
    borderRadius: 16,
    padding: 14,
    marginBottom: 16,
  },
  heading: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '800',
  },
  meta: {
    color: '#A5D6A7',
    fontSize: 12,
    marginTop: 2,
    marginBottom: 10,
  },
  previewCard: {
    backgroundColor: 'rgba(255,255,255,0.08)',
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: 'rgba(255,213,79,0.35)',
    marginBottom: 10,
  },
  sceneBadge: {
    color: COLORS.accentGold,
    fontSize: 11,
    fontWeight: '900',
  },
  sceneTitle: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '800',
    marginTop: 4,
    marginBottom: 8,
  },
  shotImg: {
    width: '100%',
    height: 170,
    borderRadius: 10,
    backgroundColor: '#04120A',
    marginBottom: 8,
  },
  narrationText: {
    color: '#E8F5E9',
    fontSize: 13,
    lineHeight: 19,
  },
  note: {
    color: '#C8E6C9',
    fontSize: 12,
    marginBottom: 10,
  },
  chipRow: {
    flexDirection: 'row',
    gap: 8,
  },
  chip: {
    backgroundColor: 'rgba(255,255,255,0.1)',
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  chipActive: {
    backgroundColor: COLORS.accentGold,
  },
  chipText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '700',
  },
  chipTextActive: {
    color: '#143D22',
  },
});

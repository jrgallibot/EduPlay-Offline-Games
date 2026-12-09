import React, { useMemo, useRef, useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ScrollView } from 'react-native';
import { Player, PlayerRef } from '@remotion/player';
import {
  WalkthroughVideo,
  RemotionWalkthroughInput,
} from '../../remotion/compositions/WalkthroughVideo';
import { RESOLUTION_MAP, VideoProjectRecord } from '../types/videoStudio';
import { getVideoStudioServerOrigin } from '../services/videoStudioApi';
import { COLORS } from '../theme/colors';

interface Props {
  project: VideoProjectRecord;
  ambientMusicUrl?: string | null;
  activeSceneIndex?: number;
  onSelectScene?: (index: number) => void;
}

const SPEED_OPTIONS = [0.75, 1, 1.25, 1.5];

export const RemotionPreviewPlayer: React.FC<Props> = ({
  project,
  ambientMusicUrl,
  activeSceneIndex,
  onSelectScene,
}) => {
  const playerRef = useRef<PlayerRef>(null);
  const [playbackRate, setPlaybackRate] = useState<number>(1);
  const scenes = project.scenes || [];
  const fps = project.config.fps === 60 ? 60 : 30;
  const dims = RESOLUTION_MAP[project.config.resolution] || RESOLUTION_MAP['1080p'];

  const { durationInFrames, sceneOffsets } = useMemo(() => {
    let cursor = 0;
    const offsets: number[] = [];
    for (const s of scenes) {
      offsets.push(cursor);
      cursor += Math.max(90, Math.round((s.durationSeconds || 6) * fps));
    }
    return {
      durationInFrames: Math.max(150, cursor),
      sceneOffsets: offsets,
    };
  }, [scenes, fps]);

  const inputProps: RemotionWalkthroughInput = useMemo(
    () => ({
      projectTitle: project.title,
      systemName: 'EduPlay Offline',
      systemVersion: '1.1.0',
      animationStyle: project.config.animationStyle,
      subtitleStyle: project.config.subtitleStyle,
      backgroundMusic: project.config.backgroundMusic,
      fps,
      scenes,
      mediaBaseUrl: getVideoStudioServerOrigin(),
      backgroundMusicUrl: project.config.backgroundMusic ? ambientMusicUrl || null : null,
    }),
    [project, fps, scenes, ambientMusicUrl]
  );

  const handleJumpToScene = (idx: number) => {
    const targetFrame = sceneOffsets[idx] ?? 0;
    playerRef.current?.seekTo(targetFrame);
    onSelectScene?.(idx);
  };

  if (scenes.length === 0) {
    return (
      <View style={styles.emptyBox}>
        <Text style={styles.emptyText}>Generate a walkthrough script to load the Remotion Player.</Text>
      </View>
    );
  }

  const isPortrait = dims.height > dims.width;

  return (
    <View style={styles.container}>
      <View style={styles.topRow}>
        <View>
          <Text style={styles.heading}>🎬 Live Remotion Interactive Preview</Text>
          <Text style={styles.meta}>
            {dims.label} • {fps} FPS • {scenes.length} Scenes •{' '}
            {Math.round(durationInFrames / fps)}s total
          </Text>
        </View>
        <View style={styles.speedRow}>
          <Text style={styles.speedLabel}>Speed:</Text>
          {SPEED_OPTIONS.map((sp) => (
            <TouchableOpacity
              key={sp}
              style={[styles.speedPill, playbackRate === sp && styles.speedPillActive]}
              onPress={() => setPlaybackRate(sp)}
            >
              <Text
                style={[styles.speedPillText, playbackRate === sp && styles.speedPillTextActive]}
              >
                {sp}x
              </Text>
            </TouchableOpacity>
          ))}
        </View>
      </View>

      <View
        style={[
          styles.playerWrap,
          isPortrait ? styles.playerWrapPortrait : styles.playerWrapLandscape,
        ]}
      >
        <Player
          ref={playerRef}
          component={WalkthroughVideo as any}
          inputProps={inputProps}
          durationInFrames={durationInFrames}
          compositionWidth={dims.width}
          compositionHeight={dims.height}
          fps={fps}
          controls
          clickToPlay
          allowFullscreen
          showVolumeControls
          playbackRate={playbackRate}
          style={{
            width: '100%',
            maxHeight: isPortrait ? 520 : 480,
            aspectRatio: `${dims.width} / ${dims.height}`,
            borderRadius: 14,
            overflow: 'hidden',
          }}
        />
      </View>

      {/* Scene Timeline Jump Strip */}
      <Text style={styles.jumpLabel}>Scene Timeline (Click any scene to scrub preview):</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.jumpScroll}>
        <View style={styles.jumpRow}>
          {scenes.map((sc, idx) => {
            const isActive = activeSceneIndex === idx;
            return (
              <TouchableOpacity
                key={sc.id || idx}
                style={[styles.jumpChip, isActive && styles.jumpChipActive]}
                onPress={() => handleJumpToScene(idx)}
              >
                <Text style={[styles.jumpChipNum, isActive && styles.jumpChipTextActive]}>
                  S{sc.sceneNumber}
                </Text>
                <Text
                  numberOfLines={1}
                  style={[styles.jumpChipTitle, isActive && styles.jumpChipTextActive]}
                >
                  {sc.title}
                </Text>
                <Text style={[styles.jumpChipDur, isActive && styles.jumpChipTextActive]}>
                  {Math.round(sc.durationSeconds)}s {sc.audioUrl ? '🎙️' : ''}{' '}
                  {sc.screenshotUrl ? '📸' : ''}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    backgroundColor: '#0A1F12',
    borderRadius: 18,
    padding: 16,
    borderWidth: 1.5,
    borderColor: '#1E5631',
    marginBottom: 16,
  },
  topRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 10,
    marginBottom: 12,
  },
  heading: {
    fontSize: 16,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  meta: {
    fontSize: 12,
    color: '#A5D6A7',
    marginTop: 2,
  },
  speedRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  speedLabel: {
    color: '#C8E6C9',
    fontSize: 12,
    fontWeight: '700',
  },
  speedPill: {
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 999,
    backgroundColor: 'rgba(255,255,255,0.1)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.2)',
  },
  speedPillActive: {
    backgroundColor: COLORS.accentGold,
    borderColor: COLORS.accentGold,
  },
  speedPillText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '700',
  },
  speedPillTextActive: {
    color: '#143D22',
  },
  playerWrap: {
    width: '100%',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#040D08',
    borderRadius: 14,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(255,213,79,0.25)',
  },
  playerWrapLandscape: {
    maxWidth: 860,
    alignSelf: 'center',
  },
  playerWrapPortrait: {
    maxWidth: 320,
    alignSelf: 'center',
  },
  jumpLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: '#C8E6C9',
    marginTop: 12,
    marginBottom: 6,
  },
  jumpScroll: {
    flexGrow: 0,
  },
  jumpRow: {
    flexDirection: 'row',
    gap: 8,
    paddingBottom: 4,
  },
  jumpChip: {
    backgroundColor: 'rgba(255,255,255,0.08)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.16)',
    borderRadius: 12,
    paddingHorizontal: 11,
    paddingVertical: 8,
    minWidth: 138,
    maxWidth: 185,
  },
  jumpChipActive: {
    backgroundColor: COLORS.accentGold,
    borderColor: COLORS.accentGold,
  },
  jumpChipNum: {
    fontSize: 11,
    fontWeight: '900',
    color: COLORS.accentGold,
  },
  jumpChipTitle: {
    fontSize: 12,
    fontWeight: '700',
    color: '#FFFFFF',
    marginTop: 2,
  },
  jumpChipDur: {
    fontSize: 11,
    color: '#B9E4C1',
    marginTop: 3,
  },
  jumpChipTextActive: {
    color: '#143D22',
  },
  emptyBox: {
    backgroundColor: '#0F291A',
    borderRadius: 14,
    padding: 24,
    alignItems: 'center',
    marginBottom: 16,
  },
  emptyText: {
    color: '#C8E6C9',
    fontSize: 14,
    fontWeight: '600',
  },
});

import React from 'react';
import { Composition } from 'remotion';
import {
  WalkthroughVideo,
  RemotionWalkthroughInput,
} from './compositions/WalkthroughVideo';
import { RESOLUTION_MAP, ResolutionPreset } from '../src/types/videoStudio';

export interface RemotionRootProps extends RemotionWalkthroughInput {
  resolution?: ResolutionPreset;
}

const DEFAULT_PROPS: RemotionRootProps = {
  projectTitle: 'EduPlay Offline Complete System Walkthrough',
  systemName: 'EduPlay Offline',
  systemVersion: '1.1.0',
  animationStyle: 'eduplay_emerald',
  subtitleStyle: 'modern_pill',
  backgroundMusic: true,
  fps: 30,
  resolution: '1080p',
  scenes: [
    {
      sceneNumber: 1,
      sceneType: 'intro',
      title: 'Welcome to EduPlay Offline',
      narration: 'Welcome to EduPlay Offline — 18 safe offline educational games for kids aged 3 to 12.',
      visualDescription: 'Cinematic title reveal',
      screenInstructions: 'Display title screen',
      cursorWaypoints: [{ t: 0.5, x: 50, y: 50 }],
      animationType: 'cinematic_intro',
      onScreenTitle: 'EduPlay Offline',
      onScreenBullets: ['18 Infinite Learning Games', '100% Offline • Zero Ads', 'Parent Controls & Analytics'],
      subtitleText: 'Welcome to EduPlay Offline — 18 safe offline educational games for kids aged 3 to 12.',
      durationSeconds: 5,
      transitionType: 'fade',
      audioInstructions: 'Warm intro narration',
    },
  ],
};

export const RemotionRoot: React.FC = () => {
  return (
    <Composition
      id="EduPlayWalkthrough"
      component={WalkthroughVideo as unknown as React.FC<Record<string, unknown>>}
      durationInFrames={150}
      fps={30}
      width={1920}
      height={1080}
      defaultProps={DEFAULT_PROPS as unknown as Record<string, unknown>}
      calculateMetadata={({ props }: { props: Record<string, unknown> }) => {
        const typed = props as unknown as RemotionRootProps;
        const fps = typed.fps === 60 ? 60 : 30;
        const dims = RESOLUTION_MAP[typed.resolution || '1080p'] || RESOLUTION_MAP['1080p'];
        const scenes = Array.isArray(typed.scenes) && typed.scenes.length > 0 ? typed.scenes : DEFAULT_PROPS.scenes;
        const totalFrames = scenes.reduce(
          (sum, s) => sum + Math.max(fps * 3, Math.round((s.durationSeconds || 6) * fps)),
          0
        );
        return {
          durationInFrames: Math.max(fps * 3, totalFrames),
          fps,
          width: dims.width,
          height: dims.height,
        };
      }}
    />
  );
};

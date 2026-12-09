import React from 'react';
import {
  AbsoluteFill,
  Audio,
  Img,
  Sequence,
  interpolate,
  spring,
  useCurrentFrame,
  useVideoConfig,
} from 'remotion';
import {
  AnimationStyle,
  CursorWaypoint,
  SubtitleStyle,
  VideoSceneData,
  WalkthroughCompositionProps,
} from '../../src/types/videoStudio';

export interface RemotionWalkthroughInput extends WalkthroughCompositionProps {
  mediaBaseUrl?: string;
  backgroundMusicUrl?: string | null;
}

interface ThemePalette {
  bgStart: string;
  bgMid: string;
  bgEnd: string;
  cardBg: string;
  cardBorder: string;
  textPrimary: string;
  textSecondary: string;
  accent: string;
  accentText: string;
  highlight: string;
  glowA: string;
  glowB: string;
}

const THEMES: Record<AnimationStyle, ThemePalette> = {
  eduplay_emerald: {
    bgStart: '#041A0E',
    bgMid: '#0D351E',
    bgEnd: '#17522F',
    cardBg: 'rgba(255, 255, 255, 0.08)',
    cardBorder: 'rgba(255, 213, 79, 0.36)',
    textPrimary: '#FFFFFF',
    textSecondary: '#D1F2D8',
    accent: '#FFD54F',
    accentText: '#10321B',
    highlight: '#4ADE80',
    glowA: 'rgba(74, 222, 128, 0.24)',
    glowB: 'rgba(255, 213, 79, 0.18)',
  },
  saas_dark: {
    bgStart: '#060B16',
    bgMid: '#101C36',
    bgEnd: '#1A2D54',
    cardBg: 'rgba(255, 255, 255, 0.07)',
    cardBorder: 'rgba(56, 189, 248, 0.36)',
    textPrimary: '#F8FAFC',
    textSecondary: '#CBD5E1',
    accent: '#38BDF8',
    accentText: '#082F49',
    highlight: '#22D3EE',
    glowA: 'rgba(56, 189, 248, 0.22)',
    glowB: 'rgba(129, 140, 248, 0.2)',
  },
  clean_light: {
    bgStart: '#ECFDF3',
    bgMid: '#D8F5E3',
    bgEnd: '#C6EDD5',
    cardBg: 'rgba(255, 255, 255, 0.9)',
    cardBorder: 'rgba(27, 94, 32, 0.22)',
    textPrimary: '#0F291A',
    textSecondary: '#334155',
    accent: '#1B5E20',
    accentText: '#FFFFFF',
    highlight: '#16A34A',
    glowA: 'rgba(34, 197, 94, 0.16)',
    glowB: 'rgba(250, 204, 21, 0.14)',
  },
};

function resolveMediaUrl(url: string | null | undefined, base?: string): string | null {
  if (!url) return null;
  if (/^https?:\/\//i.test(url) || url.startsWith('data:')) return url;
  if (base) return `${base.replace(/\/+$/, '')}${url.startsWith('/') ? url : `/${url}`}`;
  return url;
}

/** Splits subtitle text into well-paced readable chunks synced with scene timeline. */
function getSubtitleChunk(text: string, progress: number): string {
  const words = (text || '').trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return '';
  const chunkSize = 11;
  const chunks: string[] = [];
  for (let i = 0; i < words.length; i += chunkSize) {
    chunks.push(words.slice(i, i + chunkSize).join(' '));
  }
  const idx = Math.min(chunks.length - 1, Math.floor(Math.max(0, progress) * chunks.length));
  return chunks[idx];
}

/** Soft animated multi-layered studio backdrop with floating bokeh & subtle grid. */
const StudioBackdrop: React.FC<{ theme: ThemePalette; frame: number }> = ({ theme, frame }) => {
  const drift1X = Math.sin(frame / 75) * 65;
  const drift1Y = Math.cos(frame / 90) * 45;
  const drift2X = Math.cos(frame / 65) * 75;
  const drift2Y = Math.sin(frame / 80) * 50;

  return (
    <AbsoluteFill
      style={{
        background: `radial-gradient(circle at 18% 20%, ${theme.bgEnd} 0%, ${theme.bgMid} 48%, ${theme.bgStart} 100%)`,
        overflow: 'hidden',
      }}
    >
      {/* Subtle architectural dot pattern */}
      <div
        style={{
          position: 'absolute',
          inset: 0,
          backgroundImage:
            'radial-gradient(rgba(255,255,255,0.06) 1.5px, transparent 1.5px)',
          backgroundSize: '36px 36px',
          opacity: 0.55,
        }}
      />
      {/* Volumetric ambient glow orbs */}
      <div
        style={{
          position: 'absolute',
          left: `${12 + drift1X * 0.08}%`,
          top: `${8 + drift1Y * 0.08}%`,
          width: 560,
          height: 560,
          borderRadius: '50%',
          background: `radial-gradient(circle, ${theme.glowA} 0%, transparent 70%)`,
          filter: 'blur(32px)',
        }}
      />
      <div
        style={{
          position: 'absolute',
          right: `${6 + drift2X * 0.08}%`,
          bottom: `${6 + drift2Y * 0.08}%`,
          width: 620,
          height: 620,
          borderRadius: '50%',
          background: `radial-gradient(circle, ${theme.glowB} 0%, transparent 70%)`,
          filter: 'blur(38px)',
        }}
      />
    </AbsoluteFill>
  );
};

/** Subtle animated audio equalizer bars indicating live neural voiceover. */
const VoiceEqualizer: React.FC<{ frame: number; color: string }> = ({ frame, color }) => {
  const bars = [0.6, 1.0, 0.75, 0.9, 0.55];
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 3, height: 16 }}>
      {bars.map((amp, i) => {
        const h = 4 + Math.abs(Math.sin(frame * 0.22 + i * 1.35)) * 12 * amp;
        return (
          <div
            key={i}
            style={{
              width: 3,
              height: h,
              borderRadius: 99,
              background: color,
            }}
          />
        );
      })}
    </div>
  );
};

/** Tactile mobile touch ripple indicator (replaces stiff desktop arrow cursor on phones). */
const MobileTouchPulse: React.FC<{
  waypoints: CursorWaypoint[];
  progress: number;
  frame: number;
  accent: string;
}> = ({ waypoints, progress, frame, accent }) => {
  if (!waypoints || waypoints.length === 0) return null;
  const activeWp = waypoints.find((w) => w.click && Math.abs(progress - w.t) < 0.16);
  if (!activeWp) return null;

  const localDelta = Math.abs(progress - activeWp.t) / 0.16;
  const opacity = interpolate(localDelta, [0, 0.7, 1], [1, 0.7, 0]);
  const rippleScale = 1 + ((frame % 26) / 26) * 1.45;

  return (
    <div
      style={{
        position: 'absolute',
        left: `${activeWp.x}%`,
        top: `${activeWp.y}%`,
        transform: 'translate(-50%, -50%)',
        opacity,
        pointerEvents: 'none',
        zIndex: 25,
      }}
    >
      <div
        style={{
          width: 44,
          height: 44,
          borderRadius: '50%',
          border: `3px solid ${accent}`,
          background: 'rgba(255,213,79,0.22)',
          transform: `scale(${rippleScale})`,
          opacity: Math.max(0, 1.35 - rippleScale * 0.55),
        }}
      />
      <div
        style={{
          position: 'absolute',
          left: '50%',
          top: '50%',
          transform: 'translate(-50%, -50%)',
          width: 18,
          height: 18,
          borderRadius: '50%',
          background: accent,
          boxShadow: `0 0 18px ${accent}`,
        }}
      />
      {activeWp.label ? (
        <div
          style={{
            position: 'absolute',
            left: '50%',
            top: 32,
            transform: 'translateX(-50%)',
            whiteSpace: 'nowrap',
            background: 'rgba(7, 25, 14, 0.92)',
            color: '#FFFFFF',
            border: `1.5px solid ${accent}`,
            borderRadius: 999,
            padding: '5px 12px',
            fontSize: 13,
            fontWeight: 800,
            boxShadow: '0 8px 20px rgba(0,0,0,0.45)',
          }}
        >
          {activeWp.label}
        </div>
      ) : null}
    </div>
  );
};

/** Realistic sleek 3D-tilted smartphone mockup framing real mobile EduPlay screenshots. */
const MobilePhoneMockup: React.FC<{
  imageUrl: string | null;
  height: number;
  tiltY?: number;
  tiltX?: number;
  floatOffset?: number;
  entryScale?: number;
  screenZoom?: number;
  accent: string;
  waypoints?: CursorWaypoint[];
  progress: number;
  frame: number;
  badgeText?: string;
}> = ({
  imageUrl,
  height,
  tiltY = -8,
  tiltX = 2,
  floatOffset = 0,
  entryScale = 1,
  screenZoom = 1,
  accent,
  waypoints,
  progress,
  frame,
  badgeText,
}) => {
  const phoneWidth = Math.round(height * 0.485);
  const bezel = Math.max(8, Math.round(phoneWidth * 0.036));
  const outerRadius = Math.round(phoneWidth * 0.145);
  const innerRadius = Math.max(14, outerRadius - bezel);

  // Subtle animated glass sheen moving across the screen
  const glarePos = interpolate(progress, [0, 1], [-40, 140]);

  return (
    <div
      style={{
        position: 'relative',
        perspective: 1400,
        transform: `translateY(${floatOffset}px) scale(${entryScale})`,
      }}
    >
      {/* Grounded glow beneath phone */}
      <div
        style={{
          position: 'absolute',
          inset: -18,
          borderRadius: outerRadius + 20,
          background: `radial-gradient(circle, ${accent}33 0%, transparent 70%)`,
          filter: 'blur(24px)',
          zIndex: 0,
        }}
      />

      {/* Sleek titanium smartphone chassis */}
      <div
        style={{
          position: 'relative',
          zIndex: 2,
          width: phoneWidth,
          height,
          borderRadius: outerRadius,
          padding: bezel,
          background: 'linear-gradient(145deg, #2C353D 0%, #0E1318 45%, #1E272E 100%)',
          border: '2px solid rgba(255,255,255,0.22)',
          boxShadow:
            '0 36px 80px rgba(0,0,0,0.62), 0 10px 26px rgba(0,0,0,0.45), inset 0 0 0 1px rgba(255,255,255,0.1)',
          transform: `rotateY(${tiltY}deg) rotateX(${tiltX}deg)`,
          transformStyle: 'preserve-3d',
          boxSizing: 'border-box',
        }}
      >
        {/* Top subtle speaker pill */}
        <div
          style={{
            position: 'absolute',
            top: bezel + 7,
            left: '50%',
            transform: 'translateX(-50%)',
            width: Math.round(phoneWidth * 0.24),
            height: 7,
            borderRadius: 99,
            background: 'rgba(0,0,0,0.72)',
            zIndex: 15,
            border: '1px solid rgba(255,255,255,0.12)',
          }}
        />

        {/* Phone Screen Viewport */}
        <div
          style={{
            position: 'relative',
            width: '100%',
            height: '100%',
            borderRadius: innerRadius,
            overflow: 'hidden',
            background: '#081C11',
          }}
        >
          {imageUrl ? (
            <Img
              src={imageUrl}
              style={{
                width: '100%',
                height: '100%',
                objectFit: 'cover',
                objectPosition: 'center top',
                transform: `scale(${screenZoom})`,
                transformOrigin: 'center center',
              }}
            />
          ) : (
            <div
              style={{
                width: '100%',
                height: '100%',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
                color: '#C8E6C9',
                fontSize: 18,
                fontWeight: 700,
              }}
            >
              🎮 EduPlay Offline
            </div>
          )}

          {/* Subtle diagonal glass reflection */}
          <div
            style={{
              position: 'absolute',
              inset: 0,
              background: `linear-gradient(115deg, transparent ${glarePos - 18}%, rgba(255,255,255,0.11) ${glarePos}%, transparent ${glarePos + 18}%)`,
              pointerEvents: 'none',
              zIndex: 12,
            }}
          />

          {/* Mobile Touch Pulse */}
          {waypoints ? (
            <MobileTouchPulse
              waypoints={waypoints}
              progress={progress}
              frame={frame}
              accent={accent}
            />
          ) : null}
        </div>
      </div>

      {/* Optional floating label pill under phone */}
      {badgeText ? (
        <div
          style={{
            position: 'absolute',
            bottom: -16,
            left: '50%',
            transform: 'translateX(-50%)',
            zIndex: 10,
            background: 'rgba(6, 24, 14, 0.92)',
            border: `1.5px solid ${accent}`,
            color: accent,
            borderRadius: 999,
            padding: '5px 14px',
            fontSize: 13,
            fontWeight: 800,
            whiteSpace: 'nowrap',
            boxShadow: '0 8px 20px rgba(0,0,0,0.45)',
          }}
        >
          {badgeText}
        </div>
      ) : null}
    </div>
  );
};

/** Sleek Browser Window Frame for the Frontpage Download / QR Code Showcase. */
const BrowserShowcaseFrame: React.FC<{
  imageUrl: string | null;
  width: number;
  height: number;
  accent: string;
  zoom: number;
}> = ({ imageUrl, width, height, accent, zoom }) => {
  return (
    <div
      style={{
        width,
        height,
        borderRadius: 20,
        overflow: 'hidden',
        background: '#081F12',
        border: `2px solid ${accent}88`,
        boxShadow: '0 30px 70px rgba(0,0,0,0.58)',
        display: 'flex',
        flexDirection: 'column',
      }}
    >
      {/* Browser chrome top bar */}
      <div
        style={{
          height: 36,
          background: 'rgba(10, 28, 17, 0.96)',
          borderBottom: '1px solid rgba(255,255,255,0.12)',
          display: 'flex',
          alignItems: 'center',
          padding: '0 14px',
          gap: 8,
        }}
      >
        <div style={{ width: 10, height: 10, borderRadius: '50%', background: '#EF4444' }} />
        <div style={{ width: 10, height: 10, borderRadius: '50%', background: '#F59E0B' }} />
        <div style={{ width: 10, height: 10, borderRadius: '50%', background: '#22C55E' }} />
        <div
          style={{
            marginLeft: 10,
            flex: 1,
            background: 'rgba(255,255,255,0.08)',
            borderRadius: 99,
            padding: '3px 12px',
            fontSize: 12,
            color: '#C8E6C9',
            fontWeight: 600,
          }}
        >
          🔒 EduPlay Offline Frontpage — Download APK & Mobile PWA
        </div>
      </div>
      <div style={{ flex: 1, position: 'relative', overflow: 'hidden' }}>
        {imageUrl ? (
          <Img
            src={imageUrl}
            style={{
              width: '100%',
              height: '100%',
              objectFit: 'cover',
              objectPosition: 'center top',
              transform: `scale(${zoom})`,
            }}
          />
        ) : null}
      </div>
    </div>
  );
};

/** Synchronized frosted-glass subtitle bar. */
const SubtitleOverlay: React.FC<{
  text: string;
  progress: number;
  styleMode: SubtitleStyle;
  theme: ThemePalette;
  isVertical: boolean;
}> = ({ text, progress, styleMode, theme, isVertical }) => {
  if (styleMode === 'off') return null;
  const chunk = getSubtitleChunk(text, progress);
  if (!chunk) return null;

  return (
    <div
      style={{
        position: 'absolute',
        left: isVertical ? 28 : 72,
        right: isVertical ? 28 : 72,
        bottom: isVertical ? 54 : 26,
        display: 'flex',
        justifyContent: 'center',
        zIndex: 40,
        pointerEvents: 'none',
      }}
    >
      <div
        style={{
          background:
            styleMode === 'classic_bar'
              ? 'rgba(0, 0, 0, 0.86)'
              : styleMode === 'minimal'
              ? 'rgba(6, 20, 12, 0.65)'
              : 'rgba(5, 20, 11, 0.86)',
          backdropFilter: 'blur(12px)',
          border: styleMode === 'modern_pill' ? `1.5px solid ${theme.accent}99` : 'none',
          borderRadius: styleMode === 'classic_bar' ? 10 : 999,
          padding: isVertical ? '12px 20px' : '11px 28px',
          maxWidth: isVertical ? '95%' : '82%',
          boxShadow: '0 12px 32px rgba(0,0,0,0.45)',
        }}
      >
        <span
          style={{
            color: '#FFFFFF',
            fontSize: isVertical ? 24 : 22,
            fontWeight: 700,
            lineHeight: 1.35,
            textAlign: 'center',
            display: 'block',
            letterSpacing: 0.15,
          }}
        >
          {chunk}
        </span>
      </div>
    </div>
  );
};

/** Renders a single polished motion-graphics scene. */
const SceneRenderer: React.FC<{
  scene: VideoSceneData;
  sceneIndex: number;
  totalScenes: number;
  durationInFrames: number;
  theme: ThemePalette;
  subtitleStyle: SubtitleStyle;
  systemName: string;
  systemVersion: string;
  mediaBaseUrl?: string;
}> = ({
  scene,
  sceneIndex,
  totalScenes,
  durationInFrames,
  theme,
  subtitleStyle,
  systemName,
  systemVersion,
  mediaBaseUrl,
}) => {
  const frame = useCurrentFrame();
  const { fps, width, height } = useVideoConfig();
  const isVertical = height > width;
  const isSquare = Math.abs(width - height) < 80;
  const progress = Math.min(1, frame / Math.max(1, durationInFrames));

  // Smooth entrance & exit cross-dissolve
  const enter = spring({ frame, fps, config: { damping: 18, stiffness: 105, mass: 0.85 } });
  const fadeOut = interpolate(
    frame,
    [Math.max(0, durationInFrames - 12), durationInFrames],
    [1, 0],
    { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' }
  );
  const masterOpacity = Math.min(1, enter * 1.15) * fadeOut;

  const primaryShot = resolveMediaUrl(scene.screenshotUrl, mediaBaseUrl);
  const secondaryShot = resolveMediaUrl(scene.secondaryScreenshotUrl, mediaBaseUrl);
  const audioSrc = resolveMediaUrl(scene.audioUrl, mediaBaseUrl);

  const floatY = Math.sin(frame / 22) * 7;
  const kenBurns = interpolate(progress, [0, 1], [1.0, 1.055]);
  const gentleTilt = Math.sin(frame / 45) * 3;

  const isDownloadFinale =
    scene.sceneType === 'closing' || scene.deviceFrame === 'download_showcase';
  const isDualPhone =
    scene.deviceFrame === 'dual_mobile' || (Boolean(primaryShot) && Boolean(secondaryShot) && !isDownloadFinale);
  const isIntroWithPhone = scene.sceneType === 'intro' && Boolean(primaryShot);

  const phoneHeight = isVertical
    ? Math.round(height * 0.45)
    : isSquare
    ? Math.round(height * 0.56)
    : Math.round(height * 0.72);

  // Active bullet spotlight synchronized to timeline
  const bulletCount = Math.max(1, (scene.onScreenBullets || []).length);
  const activeBulletIdx = Math.min(bulletCount - 1, Math.floor(progress * bulletCount));

  return (
    <AbsoluteFill
      style={{
        fontFamily: 'Inter, "Segoe UI", system-ui, -apple-system, sans-serif',
        color: theme.textPrimary,
      }}
    >
      <StudioBackdrop theme={theme} frame={frame} />

      {/* Synchronized Scene Neural Voiceover */}
      {audioSrc ? <Audio src={audioSrc} volume={1.0} /> : null}

      {/* Top Brand & Chapter HUD */}
      <div
        style={{
          position: 'absolute',
          top: isVertical ? 32 : 22,
          left: isVertical ? 28 : 44,
          right: isVertical ? 28 : 44,
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          zIndex: 35,
          opacity: fadeOut,
        }}
      >
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 10,
            background: 'rgba(5, 22, 12, 0.72)',
            backdropFilter: 'blur(10px)',
            border: `1px solid ${theme.cardBorder}`,
            borderRadius: 999,
            padding: '7px 16px',
          }}
        >
          <span style={{ fontSize: 18 }}>🎮</span>
          <span style={{ fontSize: 16, fontWeight: 900, letterSpacing: 0.2 }}>
            {systemName}
          </span>
          <span style={{ fontSize: 13, fontWeight: 800, color: theme.accent }}>
            v{systemVersion}
          </span>
        </div>

        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 10,
            background: 'rgba(5, 22, 12, 0.72)',
            backdropFilter: 'blur(10px)',
            border: `1px solid ${theme.cardBorder}`,
            borderRadius: 999,
            padding: '7px 16px',
          }}
        >
          <VoiceEqualizer frame={frame} color={theme.accent} />
          <span style={{ fontSize: 14, fontWeight: 700, color: theme.textSecondary }}>
            {sceneIndex + 1} / {totalScenes} • {scene.title}
          </span>
        </div>
      </div>

      {/* ===================== MAIN STAGE ===================== */}
      <div
        style={{
          position: 'absolute',
          top: isVertical ? 105 : 80,
          bottom: isVertical ? 145 : 86,
          left: isVertical ? 28 : 54,
          right: isVertical ? 28 : 54,
          display: 'flex',
          flexDirection: isVertical ? 'column' : 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: isVertical ? 22 : 44,
          opacity: masterOpacity,
        }}
      >
        {/* LEFT COLUMN: Editorial Headline + Sequentially Highlighted Callout Cards */}
        <div
          style={{
            flex: isVertical ? undefined : 1.05,
            width: isVertical ? '100%' : undefined,
            display: 'flex',
            flexDirection: 'column',
            gap: isVertical ? 12 : 16,
            transform: `translateY(${interpolate(enter, [0, 1], [24, 0])}px)`,
          }}
        >
          {/* Scene Eyebrow Pill */}
          <div
            style={{
              alignSelf: 'flex-start',
              background: theme.accent,
              color: theme.accentText,
              borderRadius: 999,
              padding: '6px 16px',
              fontSize: isVertical ? 15 : 13,
              fontWeight: 900,
              letterSpacing: 1,
              textTransform: 'uppercase',
              boxShadow: '0 8px 20px rgba(0,0,0,0.28)',
            }}
          >
            {isDownloadFinale
              ? '⬇️ DOWNLOAD & INSTALL GUIDE'
              : isIntroWithPhone
              ? '✨ OFFICIAL MOBILE WALKTHROUGH'
              : scene.sceneType === 'reports'
              ? '👨‍👩‍👧 PARENT CONTROL SETTINGS'
              : '📱 MOBILE APP DEMONSTRATION'}
          </div>

          {/* Kinetic Title */}
          <div
            style={{
              fontSize: isVertical ? 40 : isSquare ? 36 : 44,
              fontWeight: 900,
              lineHeight: 1.12,
              letterSpacing: -0.6,
              textShadow: '0 6px 24px rgba(0,0,0,0.35)',
            }}
          >
            {scene.onScreenTitle || scene.title}
          </div>

          {/* Animated Staggered Feature / Step Cards */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 11, marginTop: 4 }}>
            {(scene.onScreenBullets || []).slice(0, 4).map((bullet, idx) => {
              const cardSpring = spring({
                frame: Math.max(0, frame - 8 - idx * 7),
                fps,
                config: { damping: 18, stiffness: 120 },
              });
              const isSpotlight = idx === activeBulletIdx;
              return (
                <div
                  key={idx}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 13,
                    background: isSpotlight
                      ? 'rgba(255, 213, 79, 0.14)'
                      : theme.cardBg,
                    border: `1.5px solid ${isSpotlight ? theme.accent : theme.cardBorder}`,
                    borderRadius: 14,
                    padding: isVertical ? '12px 16px' : '12px 16px',
                    backdropFilter: 'blur(10px)',
                    opacity: cardSpring,
                    transform: `translateX(${interpolate(cardSpring, [0, 1], [-18, 0])}px)`,
                    boxShadow: isSpotlight
                      ? '0 10px 26px rgba(0,0,0,0.28)'
                      : 'none',
                  }}
                >
                  <div
                    style={{
                      width: 28,
                      height: 28,
                      borderRadius: 99,
                      background: isSpotlight ? theme.accent : 'rgba(255,255,255,0.14)',
                      color: isSpotlight ? theme.accentText : theme.accent,
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      fontWeight: 900,
                      fontSize: 14,
                      flexShrink: 0,
                    }}
                  >
                    {isDownloadFinale ? idx + 1 : '✓'}
                  </div>
                  <div
                    style={{
                      fontSize: isVertical ? 20 : 18,
                      fontWeight: isSpotlight ? 800 : 600,
                      color: isSpotlight ? '#FFFFFF' : theme.textSecondary,
                      lineHeight: 1.32,
                    }}
                  >
                    {bullet}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* RIGHT COLUMN: Sleek Mobile Phone(s) OR Frontpage Download Finale */}
        <div
          style={{
            flex: isVertical ? undefined : 1.0,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            position: 'relative',
            minHeight: isVertical ? phoneHeight + 24 : phoneHeight,
          }}
        >
          {isDownloadFinale ? (
            /* FRONTPAGE HOW-TO-DOWNLOAD FINALE: Web Frontpage QR/APK + Mobile Installed Phone */
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                position: 'relative',
                transform: `scale(${interpolate(enter, [0, 1], [0.92, 1])})`,
              }}
            >
              {primaryShot ? (
                <BrowserShowcaseFrame
                  imageUrl={primaryShot}
                  width={isVertical ? Math.round(width * 0.86) : Math.round(width * 0.44)}
                  height={isVertical ? Math.round(height * 0.28) : Math.round(height * 0.56)}
                  accent={theme.accent}
                  zoom={kenBurns}
                />
              ) : null}

              {secondaryShot ? (
                <div
                  style={{
                    position: 'absolute',
                    right: isVertical ? -10 : -34,
                    bottom: isVertical ? -32 : -28,
                    zIndex: 12,
                  }}
                >
                  <MobilePhoneMockup
                    imageUrl={secondaryShot}
                    height={isVertical ? Math.round(height * 0.26) : Math.round(height * 0.52)}
                    tiltY={-10 + gentleTilt * 0.4}
                    tiltX={2}
                    floatOffset={floatY * 0.7}
                    entryScale={1}
                    screenZoom={1.02}
                    accent={theme.accent}
                    progress={progress}
                    frame={frame}
                    badgeText="✓ Installed 100% Offline"
                  />
                </div>
              ) : null}
            </div>
          ) : isDualPhone ? (
            /* DUAL 3D SMARTPHONE SHOWCASE (Side-by-side angled mobile screens) */
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: isVertical ? 16 : 26,
              }}
            >
              <MobilePhoneMockup
                imageUrl={primaryShot}
                height={Math.round(phoneHeight * 0.92)}
                tiltY={10 + gentleTilt * 0.5}
                tiltX={2}
                floatOffset={floatY}
                entryScale={interpolate(enter, [0, 1], [0.88, 1])}
                screenZoom={kenBurns}
                accent={theme.accent}
                waypoints={scene.cursorWaypoints}
                progress={progress}
                frame={frame}
              />
              <MobilePhoneMockup
                imageUrl={secondaryShot}
                height={Math.round(phoneHeight * 0.86)}
                tiltY={-10 - gentleTilt * 0.5}
                tiltX={2}
                floatOffset={-floatY * 0.85}
                entryScale={interpolate(enter, [0, 1], [0.84, 1])}
                screenZoom={1 + (kenBurns - 1) * 0.8}
                accent={theme.highlight}
                progress={progress}
                frame={frame}
              />
            </div>
          ) : (
            /* HERO SINGLE 3D SMARTPHONE SHOWCASE */
            <MobilePhoneMockup
              imageUrl={primaryShot}
              height={phoneHeight}
              tiltY={-9 + gentleTilt}
              tiltX={2.5}
              floatOffset={floatY}
              entryScale={interpolate(enter, [0, 1], [0.88, 1])}
              screenZoom={kenBurns}
              accent={theme.accent}
              waypoints={scene.cursorWaypoints}
              progress={progress}
              frame={frame}
              badgeText={
                scene.sceneType === 'intro'
                  ? '📱 18 Offline Games • Mobile & Web'
                  : undefined
              }
            />
          )}
        </div>
      </div>

      {/* Synchronized Subtitles */}
      <SubtitleOverlay
        text={scene.subtitleText || scene.narration}
        progress={progress}
        styleMode={subtitleStyle}
        theme={theme}
        isVertical={isVertical}
      />

      {/* Global Timeline Progress Bar */}
      <div
        style={{
          position: 'absolute',
          left: 0,
          right: 0,
          bottom: 0,
          height: 6,
          background: 'rgba(255,255,255,0.14)',
          zIndex: 50,
        }}
      >
        <div
          style={{
            height: '100%',
            width: `${((sceneIndex + progress) / Math.max(1, totalScenes)) * 100}%`,
            background: `linear-gradient(90deg, ${theme.highlight}, ${theme.accent})`,
          }}
        />
      </div>
    </AbsoluteFill>
  );
};

export const WalkthroughVideo: React.FC<RemotionWalkthroughInput> = ({
  systemName,
  systemVersion,
  animationStyle,
  subtitleStyle,
  backgroundMusic,
  fps,
  scenes,
  mediaBaseUrl,
  backgroundMusicUrl,
}) => {
  const theme = THEMES[animationStyle] || THEMES.eduplay_emerald;
  const resolvedBgMusic = backgroundMusic
    ? resolveMediaUrl(backgroundMusicUrl, mediaBaseUrl)
    : null;

  let frameCursor = 0;
  const scheduled = (scenes || []).map((scene, idx) => {
    const durationInFrames = Math.max(fps * 3, Math.round((scene.durationSeconds || 6) * fps));
    const from = frameCursor;
    frameCursor += durationInFrames;
    return { scene, idx, from, durationInFrames };
  });

  return (
    <AbsoluteFill style={{ backgroundColor: theme.bgStart }}>
      {/* Soft looping musical ambient bed under crisp neural narration */}
      {resolvedBgMusic ? <Audio src={resolvedBgMusic} volume={0.14} loop /> : null}

      {scheduled.map(({ scene, idx, from, durationInFrames }) => (
        <Sequence key={scene.id || idx} from={from} durationInFrames={durationInFrames}>
          <SceneRenderer
            scene={scene}
            sceneIndex={idx}
            totalScenes={scheduled.length}
            durationInFrames={durationInFrames}
            theme={theme}
            subtitleStyle={subtitleStyle}
            systemName={systemName}
            systemVersion={systemVersion}
            mediaBaseUrl={mediaBaseUrl}
          />
        </Sequence>
      ))}
    </AbsoluteFill>
  );
};

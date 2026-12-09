/**
 * AI Walkthrough Script Generator (Mobile-First Presentation Edition).
 * Uses the user's real mobile screenshots from E:\Systems\Educative Games\src\pic
 * inside 3D smartphone mockups, writes natural conversational narration tailored for
 * Azure Neural / OpenAI / ElevenLabs human voices, and ends with the Frontpage
 * How-to-Download & Install finale!
 */
import fs from 'fs';
import path from 'path';
import {
  DiscoveredModule,
  LanguageCode,
  VideoProjectConfig,
  VideoSceneData,
} from '../../src/types/videoStudio';
import { addLog } from './db';

/** Verified mobile screenshots located in src/pic/ */
const USER_PICS = {
  mobileHero: '029c8984-7032-4a7a-9a45-d00d17311008.jpg',
  arcadeTop: '2142e14c-3355-42b0-ae48-4568e9f1cb33.jpg',
  arcadeMid1: '3a5fbf55-6bf3-4c9e-83a1-0c1e1d282e53.jpg',
  arcadeMid2: '34d82fd6-ac5b-4ef8-a83b-0d3ab8f1aa88.jpg',
  arcadeBottom: '4a8db57c-c82c-465f-b61e-a776a7c83d37.jpg',
  mathGuide: '5788c64d-a5d0-4193-9721-ca8ce8205e5b.jpg',
  mathGameplay: '8656c99f-6608-41ae-a0be-b06c4bed39d7.jpg',
  parentDashboard: '5d0b2676-eb0c-4731-b525-edfe7dc3afb4.jpg',
  offlineFeatures: 'b7a28fc8-3005-4a9e-939d-43c7aa084105.jpg',
  installedFooter: 'c3e471e6-1eae-4898-acda-c41c304d7e7a.jpg',
} as const;

function userPicUrl(fileName: string): string | null {
  const full = path.join(process.cwd(), 'src', 'pic', fileName);
  return fs.existsSync(full) ? `/api/video-studio/media/userpics/${fileName}` : null;
}

export function getActiveScriptProvider(): string {
  const pref = (process.env.AI_SCRIPT_PROVIDER || 'auto').toLowerCase();
  if (pref === 'openai' && process.env.OPENAI_API_KEY) return 'openai';
  if (pref === 'gemini' && process.env.GEMINI_API_KEY) return 'gemini';
  if (pref === 'auto') {
    if (process.env.OPENAI_API_KEY) return 'openai';
    if (process.env.GEMINI_API_KEY) return 'gemini';
  }
  return 'local';
}

function estimateSpeechSeconds(text: string, speed: number = 1.0): number {
  const words = text.trim().split(/\s+/).filter(Boolean).length;
  const wps = 2.55 * Math.max(0.75, Math.min(1.4, speed || 1.0));
  return Math.max(5.0, Math.round((words / wps + 1.0) * 10) / 10);
}

function buildGroundedScenes(
  config: VideoProjectConfig,
  _allModules: DiscoveredModule[],
  appVersion: string
): VideoSceneData[] {
  const speed = config.voiceSpeed || 1.0;
  const lang: LanguageCode = config.language || 'en';
  const scenes: VideoSceneData[] = [];

  const pushScene = (
    s: Omit<VideoSceneData, 'sceneNumber' | 'durationSeconds'> & { durationSeconds?: number }
  ) => {
    const duration = s.durationSeconds || estimateSpeechSeconds(s.narration, speed);
    scenes.push({
      ...s,
      sceneNumber: scenes.length + 1,
      durationSeconds: duration,
    });
  };

  // SCENE 1: Mobile Hero Introduction
  const introNarration =
    lang === 'fil'
      ? 'Maligayang pagdating sa EduPlay Offline! Ito ang ligtas at masayang mobile learning app para sa mga batang edad tatlo hanggang labindalawa, na gumagana nang walang internet at walang ads.'
      : lang === 'ceb'
      ? 'Maayong pag-abot sa EduPlay Offline! Kini ang luwas ug makalingaw nga mobile learning app alang sa mga bata edad tulo hangtod napulo ug duha, nga molihok bisan walay internet.'
      : 'Welcome to EduPlay Offline! Meet the joyful, ad-free mobile learning app built for kids ages three to twelve, packed with eighteen educational games that run one hundred percent offline.';

  pushScene({
    sceneType: 'intro',
    moduleKey: 'home_frontpage',
    title: 'Welcome to EduPlay Offline',
    narration: introNarration,
    visualDescription: 'Hero 3D smartphone displaying the EduPlay Offline mobile frontpage with golden Play All 18 Games button.',
    screenInstructions: 'Showcase real mobile frontpage screenshot inside 3D smartphone mockup.',
    cursorWaypoints: [{ t: 0.55, x: 50, y: 50, click: true, label: 'Play All 18 Games' }],
    highlightBox: null,
    animationType: 'cinematic_intro',
    onScreenTitle: 'Play, Learn & Level Up — Anywhere, Without Internet!',
    onScreenBullets: [
      `EduPlay Offline v${appVersion} • Built for Ages 3–12`,
      '18 Infinite-Leveling Educational Games in One App',
      'Zero Ads • Zero Tracking • 100% Offline Ready',
    ],
    subtitleText: introNarration,
    transitionType: 'fade',
    audioInstructions: 'Warm, enthusiastic human presenter voice over soft marimba background music.',
    screenshotUrl: userPicUrl(USER_PICS.mobileHero),
    deviceFrame: 'mobile',
  });

  // SCENE 2: Arcade Library — Math, Coding & Language (Dual Mobile Showcase)
  const arcade1Narration =
    lang === 'fil'
      ? 'Sa Arcade Library, makikita agad ang labing-walong larong pang-edukasyon. Puwedeng pumili ang mga bata mula sa Math Monsters, Code Blocks, Chef Fractions, Logic Town, Story Builder, at Fruit Finder.'
      : 'Right inside the mobile Arcade Library, kids can explore all eighteen learning games by category. They can battle numbers in Math Monsters, program robots in Code Blocks, slice fractions as a chef, build towns with logic, and create their own read-aloud stories.';

  pushScene({
    sceneType: 'dashboard',
    moduleKey: 'game_select_hub',
    title: '18-Game Mobile Arcade Library',
    narration: arcade1Narration,
    visualDescription: 'Dual 3D smartphones showcasing the Arcade Library game cards and category filter pills.',
    screenInstructions: 'Display real mobile Arcade Library screenshots side-by-side in dual smartphone mockups.',
    cursorWaypoints: [{ t: 0.45, x: 50, y: 57, click: true, label: 'Play Math Monsters' }],
    highlightBox: null,
    animationType: 'pan_highlight',
    onScreenTitle: 'Explore 18 Interactive Learning Games',
    onScreenBullets: [
      'Filter by Math & Logic, Language, Science & Early Learning',
      'Math Monsters, Code Blocks, Chef Fractions & Logic Town',
      'Story Builder & Fruit Finder for reading and vocabulary',
    ],
    subtitleText: arcade1Narration,
    transitionType: 'slide',
    audioInstructions: 'Clear upbeat trainer pacing.',
    screenshotUrl: userPicUrl(USER_PICS.arcadeTop),
    secondaryScreenshotUrl: userPicUrl(USER_PICS.arcadeMid1),
    deviceFrame: 'dual_mobile',
  });

  // SCENE 3: Science, Geography & Early Childhood Games (Dual Mobile Showcase)
  const arcade2Narration =
    lang === 'fil'
      ? 'Mayroon ding Science Tap Lab, World Explorer, Eco Guardians, at Art Detective, pati na rin ang Number Hop, Animal Sound Match, Memory Match, Spelling Bee, at Clock Time Master para sa mga mas batang mag-aaral.'
      : 'Young explorers can also dive into World Explorer geography, hands-on Science Tap Lab experiments, Eco Guardians, and Art Detective — alongside Number Hop, Animal Sound Match, Memory Match, Spelling Bee, and Clock Time Master.';

  pushScene({
    sceneType: 'module_overview',
    moduleKey: 'game_science',
    title: 'Science, World & Early Learning',
    narration: arcade2Narration,
    visualDescription: 'Dual 3D smartphones showing Science, Geography, Eco Guardians, Memory Match, Spelling Bee, and Clock Time Master.',
    screenInstructions: 'Display remaining Arcade Library mobile cards in dual smartphone mockups.',
    cursorWaypoints: [{ t: 0.55, x: 50, y: 42, click: true, label: 'Hands-On Learning' }],
    highlightBox: null,
    animationType: 'zoom_focus',
    onScreenTitle: 'Every Subject Covered — Ages 3 to 12',
    onScreenBullets: [
      'World Explorer, Science Tap Lab, Eco Guardians & Art Detective',
      'Number Hop & Animal Sound Match with real audio clues',
      'Memory Match, Spelling Bee & analog Clock Time Master',
    ],
    subtitleText: arcade2Narration,
    transitionType: 'slide',
    audioInstructions: 'Friendly warm explanatory cadence.',
    screenshotUrl: userPicUrl(USER_PICS.arcadeMid2),
    secondaryScreenshotUrl: userPicUrl(USER_PICS.arcadeBottom),
    deviceFrame: 'dual_mobile',
  });

  // SCENE 4: Live Mobile Gameplay — Math Monsters Arena (Dual Phone: Guide + Live Battle)
  const gameplayNarration =
    lang === 'fil'
      ? 'Bawat laro ay may malinaw na How to Play guide bago magsimula. Sa Math Monsters Arena, naka-Easy Mode ang mga tanong para sa maliliit na bata, may malalaking pindutan, at tuloy-tuloy ang pag-level up habang nakakakuha ng stars.'
      : 'Every single game starts with a friendly, easy-to-follow guide. In Math Monsters Arena, kids solve bite-sized math problems to defeat friendly monsters, earn combo streaks, and climb infinite levels — with kid-friendly Easy Mode built right in.';

  pushScene({
    sceneType: 'module_demo',
    moduleKey: 'game_math',
    title: 'Kid-Friendly Gameplay & Easy Mode',
    narration: gameplayNarration,
    visualDescription: 'Dual 3D smartphones showing the Math Monsters How-to-Play Guide on the left and live Easy Mode gameplay on the right.',
    screenInstructions: 'Showcase real Math Monsters guide and active mobile battle screen side by side.',
    cursorWaypoints: [{ t: 0.5, x: 50, y: 80, click: true, label: 'Start Playing!' }],
    highlightBox: null,
    animationType: 'zoom_focus',
    onScreenTitle: 'Guided Learning with Infinite Levels',
    onScreenBullets: [
      'Step-by-step How-to-Play guide built into every game',
      'Dedicated Easy Mode with gentle questions & large buttons',
      'Infinite leveling, star ratings & Trophy Room rewards',
    ],
    subtitleText: gameplayNarration,
    transitionType: 'zoom',
    audioInstructions: 'Engaging energetic gameplay narration.',
    screenshotUrl: userPicUrl(USER_PICS.mathGuide),
    secondaryScreenshotUrl: userPicUrl(USER_PICS.mathGameplay),
    deviceFrame: 'dual_mobile',
  });

  // SCENE 5: Parent Dashboard & Control Settings (Single Hero Mobile Showcase)
  const parentNarration =
    lang === 'fil'
      ? 'Para sa mga magulang at guro, narito ang Parent Dashboard at Control Settings. Makikita rito ang total score, playtime, accuracy, at araw-araw na screen time limit, at madaling mapapalitan ang difficulty sa Easy, Normal, o Hard.'
      : 'Parents and teachers stay completely in control inside the Parent Dashboard. Track real accuracy, playtime, and daily streaks right on the device, enforce a daily screen-time limit, toggle game sounds, or switch between Easy, Normal, and Hard difficulty anytime.';

  pushScene({
    sceneType: 'reports',
    moduleKey: 'parent_dashboard',
    title: 'Parent Dashboard & Control Settings',
    narration: parentNarration,
    visualDescription: 'Hero 3D smartphone displaying the real mobile Parent Dashboard with analytics, screen time bar, and Easy Mode controls.',
    screenInstructions: 'Showcase Parent Dashboard mobile screenshot with touch highlights on Screen Time & Difficulty.',
    cursorWaypoints: [{ t: 0.6, x: 50, y: 84, click: true, label: 'Adjust Difficulty: EASY' }],
    highlightBox: null,
    animationType: 'zoom_focus',
    onScreenTitle: 'Complete Parent Controls & Analytics',
    onScreenBullets: [
      'Live On-Device Accuracy, Sessions & Learning Streak Tracking',
      'Enforced Daily Screen Time Limit (15–180 minutes / day)',
      'Instant Easy / Normal / Hard Difficulty & Sound Controls',
    ],
    subtitleText: parentNarration,
    transitionType: 'slide',
    audioInstructions: 'Calm reassuring tone tailored to parents and teachers.',
    screenshotUrl: userPicUrl(USER_PICS.parentDashboard),
    deviceFrame: 'mobile',
  });

  // SCENE 6: Safe, Fast & 100% Offline (Single Hero Mobile Showcase)
  const offlineNarration =
    lang === 'fil'
      ? 'Ang EduPlay Offline ay ginawa para sa pamilya at silid-aralan. Gumagana ito kahit sa biyahe o lugar na walang Wi-Fi, walang kahit anong ads, at ligtas ang lahat ng datos sa mismong telepono.'
      : 'Designed for families and classrooms, EduPlay Offline runs smoothly on flights, road trips, and school tablets with zero Wi-Fi needed. There are zero ads, zero in-app purchases, and zero external trackers — keeping your child’s learning private and focused.';

  pushScene({
    sceneType: 'best_practices',
    moduleKey: 'privacy_compliance',
    title: 'Safe, Fast & 100% Offline',
    narration: offlineNarration,
    visualDescription: 'Hero 3D smartphone displaying the Safe, Fast & Completely Offline feature cards.',
    screenInstructions: 'Showcase mobile offline & privacy feature highlights.',
    cursorWaypoints: [{ t: 0.6, x: 50, y: 90, click: true, label: 'v1.1.0 Installed Offline' }],
    highlightBox: null,
    animationType: 'pan_highlight',
    onScreenTitle: 'Built for Families & Classrooms',
    onScreenBullets: [
      '100% Offline Ready — Works on flights, road trips & classrooms',
      'Kid-Safe & Ad-Free — Zero ads, zero purchases, zero tracking',
      'Parent PIN Lock & Trophy Room rewards stored locally',
    ],
    subtitleText: offlineNarration,
    transitionType: 'fade',
    audioInstructions: 'Confident trustworthy narrator tone.',
    screenshotUrl: userPicUrl(USER_PICS.offlineFeatures),
    deviceFrame: 'mobile',
  });

  // SCENE 7 (FINALE): Frontpage — How to Download & Install!
  const downloadNarration =
    lang === 'fil'
      ? 'Madaling i-download ang EduPlay Offline mula sa aming Frontpage! I-scan lang ang QR code gamit ang camera ng iyong Android phone o pindutin ang Download APK button, i-install ang file, at handa nang maglaro nang walang internet kahit kailan!'
      : 'Ready to get started? Downloading EduPlay Offline from our Frontpage takes just seconds! Simply open the EduPlay Frontpage, point your Android camera at the QR code — or tap the golden Download APK button — install the app, and enjoy all eighteen educational games anywhere, completely offline!';

  pushScene({
    sceneType: 'closing',
    moduleKey: 'home_frontpage',
    title: 'Frontpage — How to Download',
    narration: downloadNarration,
    visualDescription: 'Finale showcase featuring the live EduPlay Offline Frontpage Download APK & Scannable QR Code screen paired with the Mobile Installed confirmation phone.',
    screenInstructions: 'Capture the Frontpage Download APK & QR Code section for the browser showcase and overlap the Mobile Installed screenshot.',
    cursorWaypoints: [{ t: 0.5, x: 50, y: 50, click: true, label: 'Scan QR or Download APK' }],
    highlightBox: null,
    animationType: 'closing_cta',
    onScreenTitle: 'How to Download from the Frontpage',
    onScreenBullets: [
      'Open the EduPlay Offline Frontpage on desktop or mobile',
      'Scan the Android QR Code or tap “Download APK (v1.1.0)”',
      'Tap Install (or “Add to Home Screen” for Mobile PWA)',
      'Launch anytime — all 18 games work 100% offline!',
    ],
    subtitleText: downloadNarration,
    transitionType: 'fade',
    audioInstructions: 'Warm celebratory closing call-to-action with gentle musical resolve.',
    // screenshotUrl stays null so Playwright captures the live Frontpage Download + QR Code section!
    screenshotUrl: null,
    secondaryScreenshotUrl: userPicUrl(USER_PICS.installedFooter),
    deviceFrame: 'download_showcase',
  });

  return scenes;
}

export async function generateWalkthroughScript(
  projectId: number,
  config: VideoProjectConfig,
  allModules: DiscoveredModule[],
  appVersion: string = '1.1.0'
): Promise<{ scenes: VideoSceneData[]; provider: string; modelName: string }> {
  const scenes = buildGroundedScenes(config, allModules, appVersion);
  addLog(
    'scripting',
    `Generated ${scenes.length} Mobile Showcase walkthrough scenes using real src/pic screenshots & Frontpage Download finale.`,
    'info',
    projectId
  );
  return { scenes, provider: 'local', modelName: 'mobile-showcase-v2' };
}

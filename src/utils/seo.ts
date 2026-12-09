import { Platform } from 'react-native';

interface RouteSeoMeta {
  title: string;
  description: string;
  path: string;
}

const DEFAULT_META: RouteSeoMeta = {
  title: 'EduPlay Offline — 18 Safe Educational Games for Kids (Ages 3–12)',
  description:
    '18 fun, ad-free educational games with infinite leveling and kid-friendly Easy Mode covering math, reading, spelling, clock time, memory, geography, science, coding, logic & music. Works 100% offline.',
  path: '/',
};

const ROUTE_META: Record<string, RouteSeoMeta> = {
  Home: DEFAULT_META,
  GameSelect: {
    title: 'Choose a Game (18 Offline Kids Games) | EduPlay Offline',
    description:
      'Explore 18 kid-safe learning games including Math Monsters, Code Blocks, Memory Match, Spelling Bee, Clock Time Master, Science Lab, and World Explorer.',
    path: '/games',
  },
  ParentDashboard: {
    title: 'Parent Dashboard & Learning Analytics | EduPlay Offline',
    description:
      'Track child learning progress, set daily screen time limits, adjust game difficulty, view local analytics, and export reports.',
    path: '/parent-dashboard',
  },
  VideoStudio: {
    title: 'AI Video Studio — Walkthrough Generator | EduPlay Offline',
    description:
      'Automatically analyze EduPlay Offline modules, capture real UI walkthroughs, synthesize AI narration, preview in Remotion Player, and render HD MP4 tutorials.',
    path: '/video-studio',
  },
  PrivacyPolicy: {
    title: 'Privacy Policy | EduPlay Offline',
    description:
      'Learn how EduPlay Offline protects children’s privacy with 100% offline local storage, zero ads, and zero third-party tracking.',
    path: '/privacy',
  },
  Terms: {
    title: 'Terms of Service | EduPlay Offline',
    description:
      'Terms of use for EduPlay Offline educational games for children and parents.',
    path: '/terms',
  },
  NotFound: {
    title: '404 Page Not Found | EduPlay Offline',
    description: 'The requested page could not be found. Return to EduPlay Offline home.',
    path: '/404',
  },
  MathMonsters: {
    title: 'Math Monsters Arena | EduPlay Offline',
    description: 'Practice addition, subtraction, and multiplication while battling friendly monsters.',
    path: '/games/math-monsters',
  },
  StoryBuilder: {
    title: 'Story Builder Kids | EduPlay Offline',
    description: 'Build creative sentences and stories with interactive word choices and read-aloud audio.',
    path: '/games/story-builder',
  },
  WorldExplorer: {
    title: 'World Explorer Geography | EduPlay Offline',
    description: 'Discover countries, capitals, flags, and fun world facts in an offline geography quiz.',
    path: '/games/world-explorer',
  },
  ArtDetective: {
    title: 'Art Detective Shapes | EduPlay Offline',
    description: 'Sharpen visual observation skills by finding matching shapes and patterns.',
    path: '/games/art-detective',
  },
  ScienceLab: {
    title: 'Science Tap Lab | EduPlay Offline',
    description: 'Mix safe ingredients to run exciting kids science experiments offline.',
    path: '/games/science-lab',
  },
  ChefFractions: {
    title: 'Chef Fractions | EduPlay Offline',
    description: 'Learn fractions visually by serving the exact right slices of pizza, cake, and pie.',
    path: '/games/chef-fractions',
  },
  CodeBlocks: {
    title: 'Code Blocks Robot Coding | EduPlay Offline',
    description: 'Learn visual programming logic by guiding a robot to the star with code blocks.',
    path: '/games/code-blocks',
  },
  EcoGuardians: {
    title: 'Eco Guardians | EduPlay Offline',
    description: 'Complete planet-saving missions: clean oceans, plant trees, save animals, and recycle.',
    path: '/games/eco-guardians',
  },
  MusicRhythm: {
    title: 'Music Rhythm Tiles | EduPlay Offline',
    description: 'Listen to musical tones and tap lit rhythm tiles on beat.',
    path: '/games/music-rhythm',
  },
  LogicTown: {
    title: 'Logic Town Builder | EduPlay Offline',
    description: 'Use structural logic and gravity rules to construct a stable town.',
    path: '/games/logic-town',
  },
  FruitFinder: {
    title: 'Fruit Finder Vocabulary | EduPlay Offline',
    description: 'Identify fruits by sight and audio to build spelling and vocabulary.',
    path: '/games/fruit-finder',
  },
  ColorMatchParade: {
    title: 'Color Match Parade | EduPlay Offline',
    description: 'Match target colors in a cheerful animal parade for early learners.',
    path: '/games/color-match-parade',
  },
  LetterPopBalloons: {
    title: 'Letter Pop Balloons | EduPlay Offline',
    description: 'Listen to letter names and pop matching alphabet balloons.',
    path: '/games/letter-pop-balloons',
  },
  NumberHop: {
    title: 'Number Hop Counting | EduPlay Offline',
    description: 'Help the frog hop across lily pads by tapping numbers in order.',
    path: '/games/number-hop',
  },
  AnimalSoundMatch: {
    title: 'Animal Sound Match | EduPlay Offline',
    description: 'Listen to real animal sounds and match them to the right animal.',
    path: '/games/animal-sound-match',
  },
  MemoryMatch: {
    title: 'Memory Match | EduPlay Offline',
    description: 'Flip colorful themed cards to train memory and concentration across infinite levels.',
    path: '/games/memory-match',
  },
  SpellingBee: {
    title: 'Spelling Bee Kids | EduPlay Offline',
    description: 'Listen to spoken words and spell them using interactive letter tiles.',
    path: '/games/spelling-bee',
  },
  ClockTime: {
    title: 'Clock Time Master | EduPlay Offline',
    description: 'Practice telling time on an interactive analog clock across Easy, Normal, and Hard modes.',
    path: '/games/clock-time',
  },
};

function upsertMeta(attr: 'name' | 'property', key: string, content: string): void {
  if (typeof document === 'undefined') return;
  let el = document.querySelector(`meta[${attr}="${key}"]`) as HTMLMetaElement | null;
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute(attr, key);
    document.head.appendChild(el);
  }
  el.setAttribute('content', content);
}

function upsertLink(rel: string, href: string, extra?: Record<string, string>): void {
  if (typeof document === 'undefined') return;
  const selector = extra?.type
    ? `link[rel="${rel}"][type="${extra.type}"]`
    : `link[rel="${rel}"]`;
  let el = document.querySelector(selector) as HTMLLinkElement | null;
  if (!el) {
    el = document.createElement('link');
    el.setAttribute('rel', rel);
    document.head.appendChild(el);
  }
  el.setAttribute('href', href);
  if (extra) {
    for (const [k, v] of Object.entries(extra)) {
      el.setAttribute(k, v);
    }
  }
}

export function applySeoForRoute(routeName?: string): void {
  if (Platform.OS !== 'web' || typeof document === 'undefined') return;

  const meta = (routeName && ROUTE_META[routeName]) || DEFAULT_META;
  document.title = meta.title;

  const origin =
    typeof window !== 'undefined' && window.location?.origin
      ? window.location.origin
      : 'https://eduplay-offline.app';
  const socialImageUrl = `${origin}/social-preview.png`;

  upsertMeta('name', 'description', meta.description);
  upsertMeta('name', 'theme-color', '#1B5E20');
  upsertMeta('name', 'mobile-web-app-capable', 'yes');
  upsertMeta('name', 'apple-mobile-web-app-capable', 'yes');
  upsertMeta('name', 'apple-mobile-web-app-status-bar-style', 'black-translucent');
  upsertMeta('name', 'apple-mobile-web-app-title', 'EduPlay');
  upsertMeta('name', 'robots', routeName === 'NotFound' ? 'noindex, follow' : 'index, follow');

  // Open Graph
  upsertMeta('property', 'og:type', 'website');
  upsertMeta('property', 'og:site_name', 'EduPlay Offline');
  upsertMeta('property', 'og:title', meta.title);
  upsertMeta('property', 'og:description', meta.description);
  upsertMeta('property', 'og:image', socialImageUrl);
  upsertMeta('property', 'og:image:width', '1200');
  upsertMeta('property', 'og:image:height', '630');
  upsertMeta('property', 'og:image:alt', 'EduPlay Offline — 15 Educational Games for Kids');
  upsertMeta('property', 'og:url', `${origin}${meta.path}`);

  // Twitter Card
  upsertMeta('name', 'twitter:card', 'summary_large_image');
  upsertMeta('name', 'twitter:title', meta.title);
  upsertMeta('name', 'twitter:description', meta.description);
  upsertMeta('name', 'twitter:image', socialImageUrl);

  // Favicons, PWA Manifest & Canonical
  upsertLink('manifest', '/manifest.json');
  upsertLink('icon', '/favicon.png', { type: 'image/png' });
  upsertLink('apple-touch-icon', '/apple-touch-icon.png');
  upsertLink('canonical', `${origin}${meta.path}`);
}

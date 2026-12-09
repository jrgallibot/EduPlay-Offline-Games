# 🎮 EduPlay Offline

**18 Infinite Learning Games. One Safe App. No Internet Needed.**

A comprehensive educational mobile & web game app built with React Native and Expo. Eighteen infinite-leveling games (with a dedicated kid-friendly Easy Mode) help children aged 3–12 learn math, reading, spelling, clock time, memory, geography, logic, colors, letters, numbers, and more—all offline.

- **App version:** 1.1.0 · **Expo SDK:** 54

---

## 🌟 Features

### ✅ 100% Offline
- No internet required
- Local data with SQLite (expo-sqlite)
- Works anywhere, anytime

### 🎯 18 Educational Games (Infinite Leveling)
1. **👾 Math Monsters** – Addition, subtraction, multiplication
2. **📚 Story Builder** – Create stories with word choices & read-aloud
3. **🌍 World Explorer** – Geography and country quizzes (8 countries)
4. **🎨 Art Detective** – Find matching shapes and patterns
5. **🧪 Science Lab** – Hands-on experiments (6 experiments)
6. **🍕 Chef Fractions** – Fractions with food slices
7. **🚀 Code Blocks** – Visual robot coding (infinite BFS-verified levels)
8. **🌱 Eco Guardians** – Missions (ocean, trees, animals, recycle)
9. **🎵 Music Rhythm** – Tap tiles in rhythm with musical scale notes
10. **🧩 Logic Town** – Build structures with structural logic rules
11. **🍎 Fruit Finder** – Identify fruits with spoken clues & hints
12. **🌈 Color Match Parade** – Tap the target color
13. **🎈 Letter Pop Balloons** – Pop the spoken target letter
14. **🐸 Number Hop** – Tap numbers in counting order
15. **🐾 Animal Sound Match** – Match real animal sounds (moo, woof, meow, etc.)
16. **🃏 Memory Match** – Flip themed cards (Animals, Space, Ocean, Treats)
17. **🐝 Spelling Bee** – Listen and spell words with letter tiles
18. **⏰ Clock Time Master** – Tell time on an interactive analog clock

### 👨‍👩‍👧 Parent Dashboard & Security
- **Parent Gate & Custom PIN** – Adult multiplication gate or optional hashed 4-digit Parent PIN
- **Enforced Screen Time Limit** – Daily limit (15–180 min) enforced in-game with parent override
- **Local Learning Analytics** – On-device accuracy, session counts, streak days, and favorite games (zero external trackers)
- **Adjust Difficulty & Sounds** – Easy, Normal, or Hard + audio toggle (Web Audio API on browser)
- **Profile Editor & Feedback Notes** – Validated forms with multi-layer spam protection
- **Trophy Room & Progress Reports** – Unlockable rewards, export/copy summary, and reset controls
- **Privacy Policy, Terms of Service & Custom 404** – Built-in legal pages, cookie/storage consent banner, HTTPS enforcement, SEO meta tags, social preview, favicon, `robots.txt`, and `sitemap.xml`

### 🏆 Progress & Rewards
- Level progression and stars per game
- Score and playtime tracking
- Reward modals and in-game guides
- Progress saved locally

---

## 🛠️ Tech Stack

- **Framework:** React Native with **Expo SDK 54**
- **Language:** TypeScript
- **Database:** SQLite (expo-sqlite)
- **State:** Zustand
- **Navigation:** React Navigation (stack)
- **Audio:** expo-av, expo-speech; animal sounds from bundled MP3s or generated WAV tones
- **Graphics:** @shopify/react-native-skia, Lottie

---

## 📂 Project Structure

```
Educative Games/
├── App.tsx                    # Entry point
├── app.json                   # Expo config (icon: logo.png)
├── eas.json                   # EAS Build profiles (apk, aab, production)
├── package.json
├── src/
│   ├── navigation/
│   │   └── RootNavigator.tsx
│   ├── screens/
│   │   ├── HomeScreen.tsx     # Home + welcome setup (name, age)
│   │   ├── GameSelectScreen.tsx
│   │   └── ParentDashboard.tsx
│   ├── games/
│   │   ├── mathMonsters/
│   │   ├── storyBuilder/
│   │   ├── worldExplorer/
│   │   ├── artDetective/
│   │   ├── scienceLab/
│   │   ├── chefFractions/
│   │   ├── codeBlocks/
│   │   ├── ecoGuardians/
│   │   ├── musicRhythm/
│   │   ├── logicTown/
│   │   ├── fruitFinder/
│   │   ├── colorMatchParade/
│   │   ├── letterPopBalloons/
│   │   ├── numberHop/
│   │   └── animalSoundMatch/
│   ├── components/
│   │   ├── GameCard.tsx
│   │   ├── GameGuide.tsx
│   │   ├── ProgressBar.tsx
│   │   └── RewardModal.tsx
│   ├── database/
│   │   ├── db.ts
│   │   └── schema.ts
│   ├── store/
│   │   ├── userStore.ts
│   │   └── progressStore.ts
│   └── utils/
│       ├── sound.ts             # Music, effects, animal sounds
│       ├── math.ts              # Math questions (with difficulty)
│       ├── difficulty.ts        # Easy/Normal/Hard from settings
│       ├── wavTone.ts           # WAV tone generator (fallback)
│       ├── animalSoundAssets.ts  # Bundled animal MP3s
│       ├── tonePlayer.ts         # Tone playback
│       ├── voice.ts              # Speech/voice helpers
│       ├── audioGenerator.ts     # Audio generation
│       └── animations.ts         # Shared animation helpers
├── assets/
│   ├── logo.png               # App icon + in-app logo
│   ├── splash.png
│   ├── icon.png / adaptive-icon.png / favicon.png (optional)
│   ├── sounds/
│   │   └── animals/           # cow.mp3, dog.mp3, … (run download script)
│   └── images/
└── scripts/
    ├── create-icons.js              # Generate app icons from logo
    ├── create-placeholder-icons.js  # Placeholder icon assets
    └── download-animal-sounds.js    # Fetches real animal MP3s
```

---

## 🚀 Getting Started

### Prerequisites
- Node.js (v18+)
- npm
- Expo CLI / EAS CLI for builds

### Install & run

1. **Clone or open the project and install:**
   ```bash
   cd path/to/Educative-Games
   npm install
   ```

2. **Optional – real animal sounds (Animal Sound Match):**
   ```bash
   node scripts/download-animal-sounds.js
   ```
   Downloads MP3s into `assets/sounds/animals/`. If skipped, the game uses tone fallbacks.

3. **Start dev server:**
   ```bash
   npx expo start
   # or with cache clear
   npx expo start --clear
   ```

4. **Run on device or web:**
   - **Web (browser):** Press `w` in the terminal, or run `npm run start:web` / `npm run web` to open directly in the browser. All 15 games, Parent Dashboard, progress, and settings work the same as on mobile (data stored in localStorage).
   - Press `a` for Android emulator
   - Press `i` for iOS simulator (Mac)
   - Or scan QR code with Expo Go (development build recommended for full features)

---

## 🏗️ Building for production

### Android (EAS Build)

- **APK (e.g. sideload / internal) & Frontpage Download:**
  ```bash
  npm run build:apk
  # After downloading the built .apk from EAS, publish it to the Frontpage download button:
  npm run publish-apk -- path/to/your-build.apk
  npm run build:web
  ```

- **AAB (Google Play):**
  ```bash
  npm run build:aab
  # or
  eas build --platform android --profile aab
  ```
  If Play Console says "signed with the wrong key", you must use the same keystore as the first upload. See **[ANDROID_SIGNING.md](ANDROID_SIGNING.md)**.

- **Production (store):**
  ```bash
  npm run build:android
  # or
  eas build --platform android --profile production
  ```

### iOS
```bash
npm run build:ios
# or
eas build --platform ios --profile production
```

Requires an Apple Developer account and EAS configured for iOS.

---

## 🎮 How to play

1. **First launch:** Enter child’s name and age (3–12).
2. **Home:** Tap “Play Games” to see all 15 games, or “Parent Dashboard” for settings.
3. **Difficulty:** In Parent Dashboard, set **Easy**, **Normal**, or **Hard**; all games use this (e.g. fewer/more correct needed, simpler/harder content).
4. **Game sounds:** Toggle in Parent Dashboard; when on, a playful ringtone plays in games. Animal Sound Match always plays its sounds.
5. **Progress:** Levels, scores, and playtime are saved locally and shown in Parent Dashboard; you can export a report or reset progress.

---

## 🔒 Safety & privacy

- ✅ No internet required
- ✅ No ads
- ✅ No tracking or analytics
- ✅ No chat or external links in gameplay
- ✅ Parent controls: difficulty, screen time, sounds, reset
- ✅ All data stays on device (SQLite on mobile; localStorage in browser)

---

## 📱 Supported platforms

- ✅ **Android** (phone & tablet) – APK and AAB
- ✅ **iOS** (iPhone & iPad) – via EAS
- ✅ **Web** – full access: run `npm start` then press `w`, or `npm run start:web`. Same games, Parent Dashboard, progress (localStorage); best experience on native for touch

---

## 🎬 AI Video Studio (Remotion System Walkthrough Generator)

Integrated directly inside EduPlay Offline (`/video-studio`, accessible from **Control Settings → AI Video Studio** or the footer after unlocking the **Parent Gate**):

- **Automatic System Analyzer** (`server/videoStudio/analyzer.ts`): Inspects real source code routes, screens, and all 18 games to build a grounded feature inventory (zero invented features).
- **AI Script Generator** (`server/videoStudio/scriptGenerator.ts`): Supports server-side **OpenAI** or **Gemini** via `.env` plus an offline System-Grounded Trainer Script Engine (`en`, `fil`, `ceb`).
- **Automated Playwright Screen Demonstrations** (`server/videoStudio/screenCapture.ts`): Captures real sandboxed UI screens using sanitized demo data (`Maya`, Age `7`).
- **Multi-Provider AI Voiceover** (`server/videoStudio/ttsService.ts`): Supports **OpenAI TTS**, **ElevenLabs**, and real local **Windows SAPI** voices (Male/Female) with exact WAV duration synchronization + ambient background music.
- **Remotion Motion-Graphics & Background Queue** (`remotion/`, `server/videoStudio/renderQueue.ts`): Renders **1080p / 720p / Vertical 1080×1920 / Square 1080×1080** at **30/60 FPS** with animated cursor, click ripples, focus highlights, workflow diagram, synchronized subtitles, and exports **MP4 + `.SRT` + PNG thumbnail + narration audio**.

### Running AI Video Studio Locally
1. Copy `.env.example` to `.env` (optional: add `OPENAI_API_KEY`, `GEMINI_API_KEY`, or `ELEVENLABS_API_KEY` — works 100% locally with Windows SAPI + System-Grounded Script Engine even without cloud keys!).
2. Start the AI Video Studio backend server:
   ```bash
   npm run video-studio:server
   ```
3. Open EduPlay Offline Web (`npm run start:web` or `npm run serve:pwa`), unlock **Control Settings**, and click **🎬 AI Video Studio — Walkthrough Generator**.
4. Optional: launch the Remotion Studio timeline directly:
   ```bash
   npm run video-studio:preview
   ```

---

## 📄 License & credits

- For educational use.
- **Developed by Russel Gallibot.**

---

**EduPlay Offline** – 18 learning games, no internet, no ads. Have fun learning.

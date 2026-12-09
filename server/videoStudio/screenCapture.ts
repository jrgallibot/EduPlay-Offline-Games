/**
 * Automated Browser Screen Demonstration & Capture Engine (Playwright).
 * Opens the REAL EduPlay Offline application in a sandboxed browser context
 * with sanitized sample data (Maya, Age 7 — zero real personal or production data),
 * navigates to actual modules/games, dismisses overlays cleanly, highlights controls,
 * and captures high-resolution screenshots for Remotion video compositions.
 */
import fs from 'fs';
import http from 'http';
import path from 'path';
import { chromium } from 'playwright-core';
import { DiscoveredModule, VideoSceneData } from '../../src/types/videoStudio';
import { addLog, getStoragePaths, recordAsset } from './db';

const CHROME_CANDIDATES = [
  process.env.CHROME_EXECUTABLE_PATH,
  'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
  'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
  'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
  '/usr/bin/google-chrome',
  '/usr/bin/chromium',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
].filter(Boolean) as string[];

export function findChromeExecutable(): string | null {
  for (const p of CHROME_CANDIDATES) {
    if (fs.existsSync(p)) return p;
  }
  return null;
}

/** Starts an internal static server on dist/ if APP_PREVIEW_URL isn't live. */
async function ensureReachableAppUrl(): Promise<{
  baseUrl: string;
  cleanup: () => Promise<void>;
}> {
  const configured = (process.env.APP_PREVIEW_URL || 'http://localhost:8081').replace(/\/+$/, '');
  try {
    const resp = await fetch(`${configured}/`, { signal: AbortSignal.timeout(2500) });
    if (resp.ok) {
      return { baseUrl: configured, cleanup: async () => {} };
    }
  } catch {
    // Fall back to serving dist/ directly on an ephemeral sandbox port
  }

  const distDir = path.join(process.cwd(), 'dist');
  const mime: Record<string, string> = {
    '.html': 'text/html; charset=utf-8',
    '.js': 'application/javascript; charset=utf-8',
    '.css': 'text/css; charset=utf-8',
    '.json': 'application/json; charset=utf-8',
    '.png': 'image/png',
    '.ico': 'image/x-icon',
    '.mp3': 'audio/mpeg',
    '.svg': 'image/svg+xml',
  };

  const server = http.createServer((req, res) => {
    const reqPath = decodeURIComponent((req.url || '/').split('?')[0]);
    const clean = path.normalize(reqPath).replace(/^(\.\.[/\\])+/, '');
    let file = path.join(distDir, clean === '/' ? 'index.html' : clean);
    if (!fs.existsSync(file) || fs.statSync(file).isDirectory()) {
      file = path.join(distDir, 'index.html');
    }
    const ext = path.extname(file).toLowerCase();
    res.writeHead(200, { 'Content-Type': mime[ext] || 'application/octet-stream' });
    fs.createReadStream(file).pipe(res);
  });

  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', () => resolve()));
  const addr = server.address();
  const port = typeof addr === 'object' && addr ? addr.port : 4099;
  return {
    baseUrl: `http://127.0.0.1:${port}`,
    cleanup: () =>
      new Promise<void>((resolve) => {
        server.close(() => resolve());
      }),
  };
}

/** Sanitized demo state injected into localStorage (never touches real user data). */
const SANDBOX_WEB_DB = {
  user: [{ id: 1, name: 'Maya', age: 7, avatar: '🦊' }],
  game_progress: [
    { id: 1, game_key: 'math', level: 4, score: 320, completed: 1, stars: 3, playtime: 420, last_played: '2026-12-09T10:00:00Z' },
    { id: 2, game_key: 'story', level: 3, score: 250, completed: 1, stars: 3, playtime: 310, last_played: '2026-12-09T10:05:00Z' },
    { id: 3, game_key: 'world', level: 2, score: 160, completed: 1, stars: 3, playtime: 240, last_played: '2026-12-09T10:10:00Z' },
    { id: 4, game_key: 'art', level: 3, score: 210, completed: 1, stars: 2, playtime: 180, last_played: '2026-12-09T10:12:00Z' },
    { id: 5, game_key: 'science', level: 2, score: 150, completed: 1, stars: 3, playtime: 220, last_played: '2026-12-09T10:15:00Z' },
    { id: 6, game_key: 'chef', level: 2, score: 140, completed: 1, stars: 2, playtime: 190, last_played: '2026-12-09T10:18:00Z' },
    { id: 7, game_key: 'code', level: 3, score: 200, completed: 1, stars: 3, playtime: 360, last_played: '2026-12-09T10:22:00Z' },
    { id: 8, game_key: 'eco', level: 2, score: 130, completed: 1, stars: 3, playtime: 170, last_played: '2026-12-09T10:25:00Z' },
    { id: 9, game_key: 'music', level: 2, score: 120, completed: 1, stars: 2, playtime: 160, last_played: '2026-12-09T10:28:00Z' },
    { id: 10, game_key: 'logic', level: 2, score: 180, completed: 1, stars: 3, playtime: 210, last_played: '2026-12-09T10:31:00Z' },
    { id: 11, game_key: 'fruit', level: 2, score: 110, completed: 1, stars: 2, playtime: 150, last_played: '2026-12-09T10:34:00Z' },
    { id: 12, game_key: 'colorMatch', level: 2, score: 100, completed: 1, stars: 3, playtime: 140, last_played: '2026-12-09T10:37:00Z' },
    { id: 13, game_key: 'letterPop', level: 2, score: 120, completed: 1, stars: 3, playtime: 130, last_played: '2026-12-09T10:40:00Z' },
    { id: 14, game_key: 'numberHop', level: 2, score: 110, completed: 1, stars: 2, playtime: 120, last_played: '2026-12-09T10:42:00Z' },
    { id: 15, game_key: 'animalSound', level: 2, score: 140, completed: 1, stars: 3, playtime: 150, last_played: '2026-12-09T10:45:00Z' },
    { id: 16, game_key: 'memoryMatch', level: 3, score: 220, completed: 1, stars: 3, playtime: 200, last_played: '2026-12-09T10:48:00Z' },
    { id: 17, game_key: 'spellingBee', level: 2, score: 175, completed: 1, stars: 3, playtime: 185, last_played: '2026-12-09T10:52:00Z' },
    { id: 18, game_key: 'clockTime', level: 2, score: 160, completed: 1, stars: 3, playtime: 175, last_played: '2026-12-09T10:55:00Z' },
  ],
  rewards: [
    { id: 1, reward_key: 'math_lvl_2', reward_name: 'Math Monster Slayer (Starter)', unlocked: 1, unlocked_at: '2026-12-09T10:00:00Z' },
    { id: 2, reward_key: 'code_lvl_2', reward_name: 'Junior Robot Coder (Starter)', unlocked: 1, unlocked_at: '2026-12-09T10:22:00Z' },
    { id: 3, reward_key: 'memoryMatch_lvl_2', reward_name: 'Memory Match Genius (Starter)', unlocked: 1, unlocked_at: '2026-12-09T10:48:00Z' },
    { id: 4, reward_key: 'clockTime_lvl_2', reward_name: 'Clock Time Master (Starter)', unlocked: 1, unlocked_at: '2026-12-09T10:55:00Z' },
  ],
  settings: [
    { id: 1, key: 'difficulty', value: 'easy' },
    { id: 2, key: 'screen_time_limit', value: '60' },
    { id: 3, key: 'sound_enabled', value: '0' },
    { id: 4, key: 'cookie_consent_v1', value: 'all' },
    {
      id: 5,
      key: 'local_analytics_v1',
      value: JSON.stringify({
        totalSessions: 24,
        totalCorrect: 142,
        totalWrong: 14,
        totalLevelUps: 19,
        gameSessions: { math: 6, code: 5, memoryMatch: 4, clockTime: 4, spellingBee: 5 },
        pageViews: { Home: 12, GameSelect: 14 },
        lastActiveDate: '2026-12-09',
        streakDays: 5,
      }),
    },
  ],
  feedback_submissions: [],
};

export async function captureProjectScreens(
  projectId: number,
  scenes: VideoSceneData[],
  modules: DiscoveredModule[],
  resolution: { width: number; height: number } = { width: 1280, height: 720 }
): Promise<Map<number, string>> {
  const results = new Map<number, string>();
  const chromePath = findChromeExecutable();
  if (!chromePath) {
    addLog('capture', 'Chrome/Edge executable not found; skipping live screenshots.', 'warn', projectId);
    return results;
  }

  const paths = getStoragePaths();
  const { baseUrl, cleanup } = await ensureReachableAppUrl();
  addLog('capture', `Launching Playwright sandbox against ${baseUrl}...`, 'info', projectId);

  const viewportW = resolution.width < resolution.height ? 430 : 1280;
  const viewportH = resolution.width < resolution.height ? 860 : 760;

  let browser;
  try {
    browser = await chromium.launch({
      executablePath: chromePath,
      headless: true,
      args: ['--no-sandbox', '--disable-gpu', '--mute-audio'],
    });

    const context = await browser.newContext({
      viewport: { width: viewportW, height: viewportH },
      deviceScaleFactor: 1.5,
    });

    // Inject sanitized demo state before any page scripts run
    await context.addInitScript((dbPayload) => {
      try {
        localStorage.setItem('eduplay_web_db', JSON.stringify(dbPayload));
      } catch {}
    }, SANDBOX_WEB_DB);

    const page = await context.newPage();

    // Cache captured route URLs so duplicate routes don't capture twice unnecessarily
    const routeToUrl = new Map<string, string>();
    const moduleLookup = new Map(modules.map((m) => [m.moduleKey, m]));

    for (const scene of scenes) {
      // Preserve pre-bound user mobile screenshots (from src/pic)
      if (scene.screenshotUrl) {
        continue;
      }

      const isDownloadShowcase =
        scene.sceneType === 'closing' || scene.deviceFrame === 'download_showcase';

      const mod = scene.moduleKey ? moduleLookup.get(scene.moduleKey) : null;
      const targetPath = isDownloadShowcase ? '/#download' : mod?.webPath || '/';
      const cacheKey = isDownloadShowcase ? '__frontpage_download__' : targetPath;

      if (routeToUrl.has(cacheKey)) {
        if (scene.id) results.set(scene.id, routeToUrl.get(cacheKey)!);
        continue;
      }

      try {
        await page.goto(`${baseUrl}${isDownloadShowcase ? '/' : targetPath}`, {
          waitUntil: 'networkidle',
          timeout: 15_000,
        });
        await page.waitForTimeout(950);

        if (isDownloadShowcase) {
          // Click the Frontpage "Scan / Download APK" CTA to jump straight to the QR & APK Download card
          const navBtn = page.getByText('Scan / Download APK', { exact: false }).first();
          if (await navBtn.isVisible().catch(() => false)) {
            await navBtn.click().catch(() => {});
            await page.waitForTimeout(900);
          }
          // Also scroll any inner React Native Web ScrollView container directly to the QR Code card
          await page
            .evaluate(() => {
              const target = Array.from(document.querySelectorAll('*')).find(
                (el) =>
                  el.childElementCount === 0 &&
                  /Scan QR Code on Android/i.test(el.textContent || '')
              );
              if (target) {
                target.scrollIntoView({ behavior: 'instant', block: 'center' });
              }
            })
            .catch(() => {});
          await page.waitForTimeout(600);
        } else {
          // If a GameGuide modal is open ("🚀 Start Playing!"), click it to show the real gameplay UI
          const startPlayingBtn = page.getByText('Start Playing!', { exact: false }).first();
          if (await startPlayingBtn.isVisible().catch(() => false)) {
            await startPlayingBtn.click().catch(() => {});
            await page.waitForTimeout(450);
          }
        }

        const safeSlug = isDownloadShowcase
          ? 'frontpage_download'
          : (scene.moduleKey || 'home').replace(/[^a-z0-9_-]/gi, '_');
        const fileName = `proj_${projectId}_${safeSlug}_${Date.now()}.png`;
        const filePath = path.join(paths.captures, fileName);
        await page.screenshot({ path: filePath, type: 'png' });

        const stat = fs.statSync(filePath);
        const publicUrl = `/api/video-studio/media/captures/${fileName}`;
        routeToUrl.set(cacheKey, publicUrl);
        if (scene.id) results.set(scene.id, publicUrl);

        recordAsset({
          projectId,
          sceneId: scene.id ?? null,
          moduleKey: scene.moduleKey ?? null,
          assetType: 'screenshot',
          filePath,
          publicUrl,
          mimeType: 'image/png',
          fileSizeBytes: stat.size,
          width: Math.round(viewportW * 1.5),
          height: Math.round(viewportH * 1.5),
          metadata: { route: targetPath, sanitizedDemo: true, downloadShowcase: isDownloadShowcase },
        });

        addLog('capture', `Captured live UI for ${cacheKey} (${Math.round(stat.size / 1024)} KB)`, 'info', projectId);
      } catch (routeErr) {
        addLog('capture', `Could not capture ${targetPath}: ${(routeErr as Error).message}`, 'warn', projectId);
      }
    }
  } finally {
    if (browser) await browser.close().catch(() => {});
    await cleanup();
  }

  return results;
}

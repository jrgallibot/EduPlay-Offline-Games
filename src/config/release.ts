/**
 * Release metadata for EduPlay Offline Android APK downloads.
 * Updated automatically when running: npm run publish-apk -- path/to/app.apk
 */
export interface ApkReleaseInfo {
  appName: string;
  version: string;
  versionCode: number;
  releaseDate: string;
  minAndroid: string;
  targetSdk: number;
  apkFileName: string;
  apkUrl: string;
  localLanIp?: string;
  fileSizeLabel: string;
  sha256: string;
  apkReady: boolean;
  changelog: string[];
}

export const APK_RELEASE: ApkReleaseInfo = {
  appName: 'EduPlay Offline',
  version: '1.1.0',
  versionCode: 5,
  releaseDate: 'December 9, 2026',
  minAndroid: 'Android 8.0+ (API 26+)',
  targetSdk: 35,
  apkFileName: 'eduplay-offline-v1.1.0.apk',
  apkUrl: '/downloads/eduplay-offline-v1.1.0.apk',
  localLanIp: '172.31.246.30',
  fileSizeLabel: '67.9 MB',
  sha256: '3405ac670fc2c3f78adf7ccd445838389334eb433612206e6a6cbd697ad3feb2',
  apkReady: true,
  changelog: [
    'Added 3 brand-new educational games: Memory Match, Spelling Bee & Clock Time Master (18 games total!)',
    'True Infinite Leveling across all 18 games including procedural BFS-verified Code Blocks levels',
    'Upgraded Kid-Friendly Easy Mode (small numbers, fewer choices, auto-hints & gentler pacing)',
    'New Parent PIN lock, enforced Daily Screen Time limits, Trophy Room & on-device Learning Analytics',
    'Upgraded WCAG AA contrast, faster compressed assets & Privacy/Terms/404 pages',
  ],
};

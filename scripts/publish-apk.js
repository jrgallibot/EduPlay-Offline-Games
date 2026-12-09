/**
 * Publishes a built Android APK to the EduPlay Offline frontpage download folder.
 * Usage:
 *   npm run build:apk
 *   npm run publish-apk -- path/to/your-build.apk
 */
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const os = require('os');

function detectLanIp() {
  const nets = os.networkInterfaces();
  for (const name of Object.keys(nets)) {
    for (const net of nets[name] || []) {
      if (net.family === 'IPv4' && !net.internal && !net.address.startsWith('169.254.')) {
        return net.address;
      }
    }
  }
  return '';
}

const apkSource = process.argv[2];
if (!apkSource) {
  console.error('Usage: npm run publish-apk -- <path-to-eduplay.apk>');
  process.exit(1);
}

const resolvedSrc = path.resolve(apkSource);
if (!fs.existsSync(resolvedSrc)) {
  console.error(`APK file not found: ${resolvedSrc}`);
  process.exit(1);
}

const root = path.join(__dirname, '..');
const appJson = JSON.parse(fs.readFileSync(path.join(root, 'app.json'), 'utf8'));
const version = appJson.expo.version || '1.1.0';
const versionCode = appJson.expo.android?.versionCode || 5;
const apkFileName = `eduplay-offline-v${version}.apk`;

const publicDownloads = path.join(root, 'public', 'downloads');
fs.mkdirSync(publicDownloads, { recursive: true });
const destApk = path.join(publicDownloads, apkFileName);
fs.copyFileSync(resolvedSrc, destApk);

const buffer = fs.readFileSync(destApk);
const sizeMb = `${(buffer.length / (1024 * 1024)).toFixed(1)} MB`;
const sha256 = crypto.createHash('sha256').update(buffer).digest('hex');
const releaseDate = new Date().toLocaleDateString('en-US', {
  year: 'numeric',
  month: 'long',
  day: 'numeric',
});

const manifestPath = path.join(publicDownloads, 'latest.json');
const existingManifest = fs.existsSync(manifestPath)
  ? JSON.parse(fs.readFileSync(manifestPath, 'utf8'))
  : {};

const updatedManifest = {
  ...existingManifest,
  appName: appJson.expo.name || 'EduPlay Offline',
  version,
  versionCode,
  releaseDate,
  minAndroid: 'Android 8.0+ (API 26+)',
  targetSdk: 35,
  apkFileName,
  apkUrl: `/downloads/${apkFileName}`,
  localLanIp: detectLanIp(),
  fileSizeLabel: sizeMb,
  sha256,
  apkReady: true,
};

fs.writeFileSync(manifestPath, JSON.stringify(updatedManifest, null, 2) + '\n', 'utf8');

// Also sync release.ts
const releaseTsPath = path.join(root, 'src', 'config', 'release.ts');
if (fs.existsSync(releaseTsPath)) {
  let tsContent = fs.readFileSync(releaseTsPath, 'utf8');
  tsContent = tsContent
    .replace(/version:\s*'[^']*'/, `version: '${version}'`)
    .replace(/versionCode:\s*\d+/, `versionCode: ${versionCode}`)
    .replace(/releaseDate:\s*'[^']*'/, `releaseDate: '${releaseDate}'`)
    .replace(/apkFileName:\s*'[^']*'/, `apkFileName: '${apkFileName}'`)
    .replace(/apkUrl:\s*'[^']*'/, `apkUrl: '/downloads/${apkFileName}'`)
    .replace(/fileSizeLabel:\s*'[^']*'/, `fileSizeLabel: '${sizeMb}'`)
    .replace(/sha256:\s*'[^']*'/, `sha256: '${sha256}'`)
    .replace(/apkReady:\s*(true|false)/, 'apkReady: true');
  fs.writeFileSync(releaseTsPath, tsContent, 'utf8');
}

// Sync to dist/downloads if web build already exists
const distDownloads = path.join(root, 'dist', 'downloads');
if (fs.existsSync(path.join(root, 'dist'))) {
  fs.mkdirSync(distDownloads, { recursive: true });
  fs.copyFileSync(destApk, path.join(distDownloads, apkFileName));
  fs.copyFileSync(manifestPath, path.join(distDownloads, 'latest.json'));
}

console.log(`Published ${apkFileName} (${sizeMb})`);
console.log(`SHA-256: ${sha256}`);
console.log(`Download URL: /downloads/${apkFileName}`);

/**
 * Post-processes Expo web export (dist/index.html) to inject full SEO meta tags,
 * Open Graph / Twitter social preview tags, favicons, security CSP upgrade-insecure-requests,
 * and copies static files from public/ into dist/.
 */
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const root = path.join(__dirname, '..');
const distDir = path.join(root, 'dist');
const publicDir = path.join(root, 'public');
const indexPath = path.join(distDir, 'index.html');

if (!fs.existsSync(distDir)) {
  console.error('dist/ directory not found. Run `npx expo export --platform web` first.');
  process.exit(1);
}

// Recursively copy public/ files & subfolders (including downloads/) into dist/
function copyRecursive(srcDir, dstDir) {
  if (!fs.existsSync(srcDir)) return;
  fs.mkdirSync(dstDir, { recursive: true });
  for (const entry of fs.readdirSync(srcDir, { withFileTypes: true })) {
    const src = path.join(srcDir, entry.name);
    const dst = path.join(dstDir, entry.name);
    if (entry.isDirectory()) {
      copyRecursive(src, dst);
    } else if (entry.isFile()) {
      fs.copyFileSync(src, dst);
    }
  }
}

copyRecursive(publicDir, distDir);

if (fs.existsSync(indexPath)) {
  let html = fs.readFileSync(indexPath, 'utf8');

  const seoHead = `
    <meta http-equiv="Content-Security-Policy" content="upgrade-insecure-requests" />
    <meta name="description" content="EduPlay Offline — 18 fun, safe, ad-free educational games with infinite leveling and kid-friendly Easy Mode for kids aged 3–12. Works 100% offline." />
    <meta name="keywords" content="educational games, kids learning games, offline games for kids, math games, phonics, coding for kids, EduPlay Offline" />
    <meta name="author" content="Russel Gallibot" />
    <meta name="theme-color" content="#1B5E20" />
    <meta name="mobile-web-app-capable" content="yes" />
    <meta name="apple-mobile-web-app-capable" content="yes" />
    <meta name="apple-mobile-web-app-status-bar-style" content="black-translucent" />
    <meta name="apple-mobile-web-app-title" content="EduPlay" />
    <meta name="robots" content="index, follow" />
    <link rel="manifest" href="/manifest.json" />
    <link rel="canonical" href="https://eduplay-offline.app/" />
    <link rel="icon" href="/favicon.ico" sizes="any" />
    <link rel="icon" type="image/png" href="/favicon.png" />
    <link rel="apple-touch-icon" href="/apple-touch-icon.png" />
    <!-- Open Graph / Social Preview -->
    <meta property="og:type" content="website" />
    <meta property="og:site_name" content="EduPlay Offline" />
    <meta property="og:title" content="EduPlay Offline — 18 Learning Games for Kids (Ages 3–12)" />
    <meta property="og:description" content="18 fun, ad-free educational games with infinite levels covering math, spelling, clock time, memory, science, coding & logic. 100% offline and kid-safe." />
    <meta property="og:image" content="/social-preview.png" />
    <meta property="og:image:width" content="1200" />
    <meta property="og:image:height" content="630" />
    <meta property="og:image:alt" content="EduPlay Offline mascot with 18 educational games for kids aged 3 to 12" />
    <meta property="og:url" content="https://eduplay-offline.app/" />
    <!-- Twitter Card -->
    <meta name="twitter:card" content="summary_large_image" />
    <meta name="twitter:title" content="EduPlay Offline — 18 Learning Games for Kids" />
    <meta name="twitter:description" content="18 safe, ad-free educational games with infinite leveling and Easy Mode. Works 100% offline." />
    <meta name="twitter:image" content="/social-preview.png" />
    <meta name="twitter:image:alt" content="EduPlay Offline — 18 Learning Games for Kids" />
  `;

  // Ensure meaningful title
  html = html.replace(
    /<title>.*?<\/title>/i,
    '<title>EduPlay Offline — 18 Safe Educational Games for Kids (Ages 3–12)</title>'
  );

  // Inject SEO tags once (idempotent)
  if (!html.includes('property="og:image"')) {
    html = html.replace(/<meta\s+name="description"[^>]*>\s*/gi, '');
    html = html.replace(/<meta\s+name="theme-color"[^>]*>\s*/gi, '');
    html = html.replace('</head>', `${seoHead}\n  </head>`);
  } else if (!html.includes('name="description"')) {
    html = html.replace(
      '</head>',
      `    <meta name="description" content="EduPlay Offline — 18 fun, safe, ad-free educational games with infinite leveling and kid-friendly Easy Mode for kids aged 3–12. Works 100% offline." />\n    <meta name="theme-color" content="#1B5E20" />\n  </head>`
    );
  }

  fs.writeFileSync(indexPath, html, 'utf8');
  console.log('Injected SEO meta tags, PWA manifest, Open Graph, Twitter Cards, favicon, and CSP into dist/index.html');
}

// Auto-generate full offline precache list inside dist/sw.js (JS bundles, PNGs, animal MP3s)
const swPath = path.join(distDir, 'sw.js');
if (fs.existsSync(swPath)) {
  const precacheSet = new Set([
    '/',
    '/index.html',
    '/manifest.json',
    '/favicon.ico',
    '/favicon.png',
    '/apple-touch-icon.png',
    '/icon-192.png',
    '/icon-512.png',
    '/icon-maskable-512.png',
  ]);

  function walkForPrecache(dir) {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      const rel = '/' + path.relative(distDir, full).replace(/\\/g, '/');
      if (entry.isDirectory()) {
        // Never precache large .apk binaries in downloads/
        if (rel === '/downloads') continue;
        walkForPrecache(full);
      } else if (entry.isFile()) {
        if (
          rel.startsWith('/_expo/') ||
          rel.startsWith('/assets/')
        ) {
          if (!rel.endsWith('.map') && !rel.endsWith('.apk')) {
            precacheSet.add(rel);
          }
        }
      }
    }
  }

  walkForPrecache(distDir);
  const precacheList = Array.from(precacheSet);
  const hash = crypto
    .createHash('md5')
    .update(precacheList.join('|'))
    .digest('hex')
    .slice(0, 8);

  let swCode = fs.readFileSync(swPath, 'utf8');
  swCode = swCode.replace(
    /const CACHE_NAME = '[^']+';/,
    `const CACHE_NAME = 'eduplay-offline-v1.1.0-${hash}';`
  );
  swCode = swCode.replace(
    /const PRECACHE_URLS = \[[\s\S]*?\];/,
    `const PRECACHE_URLS = ${JSON.stringify(precacheList, null, 2)};`
  );
  fs.writeFileSync(swPath, swCode, 'utf8');
  console.log(`Updated dist/sw.js with ${precacheList.length} precached offline assets (cache: eduplay-offline-v1.1.0-${hash})`);
}

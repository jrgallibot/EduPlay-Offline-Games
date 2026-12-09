/**
 * Lightweight local production PWA + Direct APK Download server for dist/.
 * Serves on 0.0.0.0:8081 so both http://localhost:8081 and Wi-Fi phones can
 * scan the QR code and directly download eduplay-offline-v1.1.0.apk.
 */
const http = require('http');
const fs = require('fs');
const path = require('path');
const os = require('os');

const PORT = Number(process.env.PORT) || 8081;
const DIST_DIR = path.join(__dirname, '..', 'dist');

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
  '.mp3': 'audio/mpeg',
  '.svg': 'image/svg+xml',
  '.xml': 'application/xml; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
  '.apk': 'application/vnd.android.package-archive',
};

function getLanIp() {
  const nets = os.networkInterfaces();
  for (const name of Object.keys(nets)) {
    for (const net of nets[name] || []) {
      if (net.family === 'IPv4' && !net.internal && !net.address.startsWith('169.254.')) {
        return net.address;
      }
    }
  }
  return '127.0.0.1';
}

const server = http.createServer((req, res) => {
  const urlPath = decodeURIComponent((req.url || '/').split('?')[0]);
  const safePath = path.normalize(urlPath).replace(/^(\.\.[/\\])+/, '');
  let filePath = path.join(DIST_DIR, safePath === '/' ? 'index.html' : safePath);

  if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
    filePath = path.join(DIST_DIR, 'index.html');
  }

  const ext = path.extname(filePath).toLowerCase();
  const headers = {
    'Content-Type': MIME[ext] || 'application/octet-stream',
    'X-Content-Type-Options': 'nosniff',
  };

  if (ext === '.apk') {
    const fileName = path.basename(filePath);
    headers['Content-Disposition'] = `attachment; filename="${fileName}"`;
    headers['Content-Length'] = fs.statSync(filePath).size;
    headers['Cache-Control'] = 'no-store';
  } else if (urlPath === '/sw.js' || urlPath === '/manifest.json') {
    headers['Cache-Control'] = 'no-cache, no-store, must-revalidate';
    if (urlPath === '/sw.js') headers['Service-Worker-Allowed'] = '/';
    if (urlPath === '/manifest.json') headers['Content-Type'] = 'application/manifest+json; charset=utf-8';
  }

  // Dynamically inject current LAN IP into latest.json so QR always works even if Wi-Fi IP changes
  if (urlPath === '/downloads/latest.json' && fs.existsSync(filePath)) {
    try {
      const data = JSON.parse(fs.readFileSync(filePath, 'utf8'));
      data.localLanIp = getLanIp();
      const body = JSON.stringify(data, null, 2);
      headers['Cache-Control'] = 'no-cache';
      res.writeHead(200, headers);
      res.end(body);
      return;
    } catch {}
  }

  res.writeHead(200, headers);
  if (req.method === 'HEAD') {
    res.end();
    return;
  }
  fs.createReadStream(filePath).pipe(res);
});

server.listen(PORT, '0.0.0.0', () => {
  const lanIp = getLanIp();
  console.log(`EduPlay Offline PWA + Direct APK server running:`);
  console.log(`  Local:   http://localhost:${PORT}/`);
  console.log(`  Wi-Fi:   http://${lanIp}:${PORT}/`);
  console.log(`  Direct APK QR URL: http://${lanIp}:${PORT}/downloads/eduplay-offline-v1.1.0.apk`);
});

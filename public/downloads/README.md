# EduPlay Offline APK Downloads

Place or publish the signed Android APK here so visitors on the Frontpage can download the updated app with 1 click:

```bash
# 1. Build the updated Android APK via EAS
npm run build:apk

# 2. Download the .apk from EAS, then publish it to the frontpage:
npm run publish-apk -- path/to/eduplay.apk

# 3. Rebuild the web bundle
npm run build:web
```

`publish-apk` automatically copies the APK to `public/downloads/eduplay-offline-v<version>.apk`, computes its file size and SHA-256 checksum, and updates `latest.json` and `src/config/release.ts`.

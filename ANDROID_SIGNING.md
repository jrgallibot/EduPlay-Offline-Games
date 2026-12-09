# Android App Signing – Wrong Key Error

If Google Play Console shows:

**"Your Android App Bundle is signed with the wrong key"**

and gives two different SHA1 fingerprints, it means the AAB you uploaded was signed with a **different certificate** than the one Play Console has on file for this app.

---

## Fix in this project (local keystore)

This project is **already configured** to use a **local** keystore for store builds (`production` and `aab` profiles). Do the following:

1. **Get the correct keystore**  
   Use the `.keystore` or `.jks` file that has SHA1 `B7:F1:36:E5:B2:DD:A5:CB:64:91:3B:6A:7C:17:A5:7D:D8:BF:EA:9B` (from the account or machine that did the first Play upload, or from EAS: download from the project that originally built the app).

2. **Put it in the project**  
   Save it as:
   ```
   android/keystores/release.keystore
   ```
   (or any name; then use that path in step 3.)

3. **Create `credentials.json`**  
   - Copy the example:  
     `credentials.json.example` → `credentials.json`  
   - Edit `credentials.json` and set:
     - `keystorePath`: path to your keystore (e.g. `android/keystores/release.keystore`)
     - `keystorePassword`: keystore password  
     - `keyAlias`: key alias  
     - `keyPassword`: key password  

   Do **not** commit `credentials.json` or the keystore (they are in `.gitignore`).

4. **Build the AAB**  
   ```bash
   npm run build:aab
   ```
   The build will use your local keystore. Upload the new AAB to Play Console.

---

## What Google expects

- **Expected (first upload):**  
  `SHA1: B7:F1:36:E5:B2:DD:A5:CB:64:91:3B:6A:7C:17:A5:7D:D8:BF:EA:9B`
- **Current build:**  
  `SHA1: 43:45:7C:12:0C:D5:BF:7B:05:D2:4D:EC:82:CF:07:FF:43:D4:50:65`

All updates for this app **must** be signed with the key that has the **expected** fingerprint.

---

## How to fix it

You must build the AAB with the **same keystore** that was used for the **first** upload to this app in Play Console.

### Option A: First upload was with EAS Build (this or another Expo account)

1. **Check which credentials EAS is using**
   ```bash
   eas credentials -p android
   ```
2. If you have **another Expo account** (or project) that was used for the first upload, log in and run the same command there. The Android keystore stored there should match the expected SHA1.
3. **Use that project’s credentials** for this app:
   - Either build from that Expo project, or  
   - In that project: **Download** the Android credentials (keystore + passwords), then in **this** project run `eas credentials -p android` and choose **“Use existing keystore”** and upload that keystore and enter the same passwords.

### Option B: You have the original `.jks` / `.keystore` file

1. Run:
   ```bash
   eas credentials -p android
   ```
2. Choose **Production** (or the profile you use for store builds).
3. Select **“Use existing keystore”** (or “Set up a new keystore” and then replace with existing).
4. Upload your **.jks** or **.keystore** file and enter:
   - Keystore password  
   - Key alias  
   - Key password  
5. Rebuild the AAB:
   ```bash
   eas build -p android --profile aab
   ```
6. Confirm the new AAB’s signing certificate matches the **expected** SHA1 in Play Console (e.g. with `keytool -list -v -keystore your.keystore` and compare SHA1).

### Option C: First upload was from Android Studio or another tool

- Use the **same keystore file** that was used for that first upload.
- Follow **Option B** but with that keystore (upload it into EAS so EAS builds use it).

### Option D: You no longer have the original key

- You **cannot** change the app signing key for an existing app on Play Console without that original key (or the account that holds it).
- Options:
  - Recover the keystore from backup or from whoever did the first upload.
  - Or create a **new** app in Play Console (new application ID, e.g. new package name) and sign it with your current key. You cannot “switch” this existing app to the new key.

---

## After fixing the key

1. Build again with the correct credentials:
   ```bash
   npm run build:aab
   # or
   eas build -p android --profile aab
   ```
2. Upload the **new** AAB to the same app in Play Console. The “wrong key” error should go away once the fingerprint matches the expected one.

---

## Useful commands

- **View / manage EAS Android credentials:**  
  `eas credentials -p android`
- **Check SHA1 of a keystore (e.g. to verify it matches Play):**  
  `keytool -list -v -keystore path/to/your.keystore`

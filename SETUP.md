# Vowlit: setup guide (stage 1)

A computer is easiest for these steps. Everything used here has a free tier.

## Part A: Firebase
1. Open https://console.firebase.google.com and create a project named **Vowlit**. Stay on the free **Spark** plan.
2. **Authentication > Get started > Sign-in method > Google > Enable**, choose a support email, Save.
3. **Firestore Database > Create database**. Location: `asia-south1 (Mumbai)`. Start in **production mode**.
4. Firestore **Rules** tab: delete what is there, paste everything from `firestore.rules`, **Publish**.
5. **Project settings > Your apps > Android icon**:
   - Package name: `app.vowlit.dvs` (exactly this)
   - SHA-1: `1F:6F:58:94:81:00:17:C0:19:0F:C4:5D:1A:59:82:32:AD:BE:F1:04`
   - Register, then download **google-services.json**.
6. In the same place add a **Web** app (`</>` icon). Copy the `firebaseConfig` values into `src/firebase-config.js`.
7. **Authentication > Settings > Authorized domains > Add domain**: `mirage7991.github.io`

If you downloaded google-services.json before enabling Google sign-in, download it again.

## Part B: GitHub
1. Create a new **public** repository named `vowlit` (free GitHub Pages needs public).
2. Unzip the project. **Add file > Upload files**, drag in everything inside the `vowlit` folder, and also your `google-services.json` (same level as `package.json`). Commit.
3. Check that `.github/workflows/android.yml` and `web.yml` are in the repo. Folders starting with a dot can be hidden on your computer. If missing: **Add file > Create new file**, type `.github/workflows/android.yml` as the name, paste the content. Repeat for `web.yml`.
4. **Settings > Secrets and variables > Actions > New repository secret**
   - Name: `DEBUG_KEYSTORE_BASE64`
   - Value: the whole text of `Vowlit-signing-key-SECRET.txt`
   - **Never upload that text file to the repository.** Keep a private copy; you need the same key for future updates.
5. **Settings > Pages > Source: GitHub Actions**.
6. **Actions** tab: open **Build APK > Run workflow**, then **Publish web page > Run workflow**.
   Runs that failed before steps 4 and 5 were done are expected.

## Part C: Install and test
1. Open the finished **Build APK** run, download **Vowlit-apk**, unzip it.
2. Send `app-debug.apk` to your phone, open it, and allow installing from that source.
3. Open Vowlit, sign in with Google, allow notifications.
4. Webpage: https://mirage7991.github.io/vowlit/
5. Sync test: add a resolution on the phone and check that it appears on the webpage.
6. Reminder test: in **More**, set the night time a few minutes ahead and have at least one resolution due today. Android may deliver it a little late. Allow Vowlit to run without battery restrictions.

## If something goes wrong
| Problem | Fix |
|---|---|
| "google-services.json is missing" | Upload it to the repository root |
| "Add the DEBUG_KEYSTORE_BASE64 secret first" | Part B, step 4 |
| Sign-in fails in the APK (often error 10) | Check package name and SHA-1, enable Google, download google-services.json again and re-upload |
| `auth/unauthorized-domain` on the webpage | Part A, step 7 |
| "permission-denied" | Publish the rules, Part A, step 4 |
| Page says "This device only" | `src/firebase-config.js` still has PASTE values |

## Good to know
- Reminders are planned for the next 30 days each time the app is opened or data changes.
- Only today and yesterday can be edited.
- Stage 2: dashboard, badges and custom trophies, 10-day skip summary, help and feedback, explore other apps.

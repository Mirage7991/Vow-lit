// Runs after "npx cap add android": turns on Google sign-in, sets the icon and version.
import { readFileSync, writeFileSync, appendFileSync, copyFileSync, rmSync, existsSync, readdirSync } from "node:fs";
if (!existsSync("google-services.json")) throw new Error("google-services.json is missing from the repository root.");
copyFileSync("google-services.json", "android/app/google-services.json");
appendFileSync("android/variables.gradle", "\next.rgcfaIncludeGoogle = true\n");
const gradle = "android/app/build.gradle";
const build = process.env.GITHUB_RUN_NUMBER || "1";
writeFileSync(gradle, readFileSync(gradle, "utf8").replace(/versionCode \d+/, `versionCode ${build}`));
const res = "android/app/src/main/res";
rmSync(`${res}/mipmap-anydpi-v26`, { recursive: true, force: true });
for (const d of ["mdpi", "hdpi", "xhdpi", "xxhdpi", "xxxhdpi"])
  for (const name of ["ic_launcher", "ic_launcher_round", "ic_launcher_foreground"])
    copyFileSync(`resources/icon-${d}.png`, `${res}/mipmap-${d}/${name}.png`);

// Replace Capacitor's default splash (blue logo) with a plain background.
for (const dir of readdirSync(res)) rmSync(`${res}/${dir}/splash.png`, { force: true });
writeFileSync(`${res}/drawable/splash.xml`,
  `<shape xmlns:android="http://schemas.android.com/apk/res/android"><solid android:color="#FBF7F2"/></shape>`);
const styles = `${res}/values/styles.xml`;
const launch = `<item name="android:background">@drawable/splash</item>`;
const xml = readFileSync(styles, "utf8");
if (!xml.includes(launch)) throw new Error("Splash style not found in styles.xml");
writeFileSync(styles, xml.replace(launch, `${launch}
        <item name="windowSplashScreenBackground">#FBF7F2</item>
        <item name="windowSplashScreenAnimatedIcon">@android:color/transparent</item>
        <item name="postSplashScreenTheme">@style/AppTheme.NoActionBar</item>`));

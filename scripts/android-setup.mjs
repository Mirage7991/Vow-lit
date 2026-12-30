// Runs after "npx cap add android": turns on Google sign-in, sets the icon and version.
import { readFileSync, writeFileSync, appendFileSync, copyFileSync, rmSync, existsSync } from "node:fs";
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
